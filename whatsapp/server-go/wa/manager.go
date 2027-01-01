package wa

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"log"
	"math/rand"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	qrcode "github.com/skip2/go-qrcode"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	waLog "go.mau.fi/whatsmeow/util/log"
	"google.golang.org/protobuf/proto"
	_ "modernc.org/sqlite"
)

var safeIDRegex = regexp.MustCompile(`[^a-zA-Z0-9_-]`)
var digitsRegex = regexp.MustCompile(`\D`)

func SanitizeID(raw string) string {
	clean := safeIDRegex.ReplaceAllString(strings.TrimSpace(raw), "_")
	if clean == "" || clean == "." || clean == ".." {
		return ""
	}
	return clean
}

type DisconnectedError struct {
	Message    string
	ErrorCode  int
	Code       string
	ContactURL string
}

func (e *DisconnectedError) Error() string { return e.Message }

type sendJob struct {
	jid            types.JID
	text           string
	isChannel      bool
	simulateTyping bool
	minDelay       time.Duration
	maxDelay       time.Duration
	respCh         chan sendResp
}

type sendResp struct {
	messageID string
	err       error
}

type Session struct {
	ID                  string
	Dir                 string
	IsUserSession       bool
	onIncomingMessage   func(userID, chatJID, phone, pushName, text string)
	onIncomingVoiceNote func(userID, chatJID, phone, pushName string, audioBytes []byte, mimeType string, durationSec uint32)
	mu                  sync.RWMutex
	client            *whatsmeow.Client
	container         *sqlstore.Container
	ready             bool
	phone             string
	qrDataURL         string
	qrRaw             string
	lastQrAt          time.Time
	totalDispatched   int
	lastDispatched    time.Time
	queue             chan sendJob
	stopCh            chan struct{}
}

func newSession(id, dir string) *Session {
	_ = os.MkdirAll(dir, 0o755)
	s := &Session{
		ID:     id,
		Dir:    dir,
		queue:  make(chan sendJob, 256),
		stopCh: make(chan struct{}),
	}
	go s.runQueue()
	return s
}

func (s *Session) runQueue() {
	for {
		select {
		case <-s.stopCh:
			return
		case job := <-s.queue:
			s.mu.RLock()
			cli := s.client
			ready := s.ready
			s.mu.RUnlock()

			if cli == nil || !ready || !cli.IsConnected() {
				job.respCh <- sendResp{err: &DisconnectedError{
					Message:    "WhatsApp service is currently disconnected. Please reconnect in your dashboard or contact support.",
					ErrorCode:  231,
					Code:       "WHATSAPP_DISCONNECTED",
					ContactURL: "https://whape.5araang.in/workspace",
				}}
				continue
			}

			if !job.isChannel && job.simulateTyping {
				_ = cli.SendChatPresence(context.Background(), job.jid, types.ChatPresenceComposing, types.ChatPresenceMediaText)
				typingMs := 900 + len(job.text)*25
				if typingMs > 2200 {
					typingMs = 2200
				}
				time.Sleep(time.Duration(typingMs) * time.Millisecond)
			}

			resp, err := cli.SendMessage(context.Background(), job.jid, &waE2E.Message{
				Conversation: proto.String(job.text),
			})

			if !job.isChannel && job.simulateTyping {
				_ = cli.SendChatPresence(context.Background(), job.jid, types.ChatPresencePaused, types.ChatPresenceMediaText)
			}

			if err != nil {
				job.respCh <- sendResp{err: err}
			} else {
				s.mu.Lock()
				s.totalDispatched++
				s.lastDispatched = time.Now()
				s.mu.Unlock()
				job.respCh <- sendResp{messageID: resp.ID}
			}

			// Anti-ban pacing delay
			delay := job.minDelay
			if job.maxDelay > job.minDelay {
				delay += time.Duration(rand.Int63n(int64(job.maxDelay - job.minDelay)))
			}
			if delay > 0 {
				time.Sleep(delay)
			}
		}
	}
}

func (s *Session) Init() error {
	s.mu.Lock()
	if s.client != nil && s.client.IsConnected() {
		s.mu.Unlock()
		return nil
	}
	s.mu.Unlock()

	_ = os.MkdirAll(s.Dir, 0o755)
	dbPath := filepath.Join(s.Dir, "store.db")
	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)", dbPath)
	container, err := sqlstore.New(context.Background(), "sqlite", dsn, waLog.Noop)
	if err != nil {
		return err
	}
	deviceStore, err := container.GetFirstDevice(context.Background())
	if err != nil {
		return err
	}
	cli := whatsmeow.NewClient(deviceStore, waLog.Noop)

	cli.AddEventHandler(func(evt any) {
		switch e := evt.(type) {
		case *events.Connected:
			s.mu.Lock()
			s.ready = true
			s.qrDataURL = ""
			s.qrRaw = ""
			if cli.Store.ID != nil {
				s.phone = cli.Store.ID.User
			}
			s.mu.Unlock()
			log.Printf("[WA-GO %s] Connected! Phone: +%s", s.ID, s.phone)
		case *events.Disconnected:
			s.mu.Lock()
			s.ready = false
			s.mu.Unlock()
		case *events.LoggedOut:
			log.Printf("[WA-GO %s] Logged out by phone. Cleaning store.", s.ID)
			s.mu.Lock()
			s.ready = false
			s.phone = ""
			s.mu.Unlock()
			_ = os.RemoveAll(s.Dir)
		case *events.Message:
			if !s.IsUserSession || e == nil || e.Message == nil {
				return
			}
			if e.Info.IsFromMe || e.Info.IsGroup || e.Info.Chat.Server == "broadcast" || e.Info.Chat.Server == "newsletter" {
				return
			}
			chatJID := e.Info.Chat.ToNonAD().String()
			senderPhone := ""
			if e.Info.SenderAlt.User != "" && e.Info.SenderAlt.Server == types.DefaultUserServer {
				senderPhone = e.Info.SenderAlt.User
			} else if e.Info.Chat.Server == types.DefaultUserServer && e.Info.Chat.User != "" {
				senderPhone = e.Info.Chat.User
			} else if e.Info.Sender.Server == types.DefaultUserServer && e.Info.Sender.User != "" {
				senderPhone = e.Info.Sender.User
			} else if e.Info.Chat.Server == types.HiddenUserServer && cli.Store != nil && cli.Store.LIDs != nil {
				// Resolve real phone number for WhatsApp @lid privacy contacts!
				if pn, lErr := cli.Store.LIDs.GetPNForLID(context.Background(), e.Info.Chat.ToNonAD()); lErr == nil && pn.User != "" {
					senderPhone = pn.User
				}
			}
			if senderPhone == "" {
				if e.Info.Sender.User != "" {
					senderPhone = e.Info.Sender.User
				} else {
					senderPhone = e.Info.Chat.User
				}
			}
			if chatJID == "" && senderPhone == "" {
				return
			}
			pushName := strings.TrimSpace(e.Info.PushName)
			// Strip dot-only / punctuation-only WhatsApp privacy push names (e.g. ".")
			if strings.Trim(pushName, ".-_~•· ") == "" {
				pushName = ""
			}

			// Incoming WhatsApp Voice Note (AudioMessage / PTT) -> download & hand off for STT + AI Voice Note Reply
			if audioMsg := e.Message.GetAudioMessage(); audioMsg != nil && s.onIncomingVoiceNote != nil {
				vcb := s.onIncomingVoiceNote
				uid := s.ID
				mime := audioMsg.GetMimetype()
				secs := audioMsg.GetSeconds()
				go func() {
					ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
					defer cancel()
					data, dlErr := cli.Download(ctx, audioMsg)
					if dlErr != nil || len(data) == 0 {
						log.Printf("[WA-GO %s] Voice note download failed: %v", uid, dlErr)
						return
					}
					vcb(uid, chatJID, senderPhone, pushName, data, mime, secs)
				}()
				return
			}

			if s.onIncomingMessage == nil {
				return
			}
			text := strings.TrimSpace(e.Message.GetConversation())
			if text == "" && e.Message.GetExtendedTextMessage() != nil {
				text = strings.TrimSpace(e.Message.GetExtendedTextMessage().GetText())
			}
			if text == "" {
				return
			}
			cb := s.onIncomingMessage
			uid := s.ID
			go cb(uid, chatJID, senderPhone, pushName, text)
		}
	})

	s.mu.Lock()
	s.container = container
	s.client = cli
	s.mu.Unlock()

	if cli.Store.ID == nil {
		qrChan, _ := cli.GetQRChannel(context.Background())
		if err := cli.Connect(); err != nil {
			return err
		}
		go func() {
			for item := range qrChan {
				if item.Event == "code" {
					png, err := qrcode.Encode(item.Code, qrcode.Medium, 256)
					if err == nil {
						dataURL := "data:image/png;base64," + base64.StdEncoding.EncodeToString(png)
						s.mu.Lock()
						s.qrRaw = item.Code
						s.qrDataURL = dataURL
						s.lastQrAt = time.Now()
						s.mu.Unlock()
					}
				}
			}
		}()
	} else {
		if err := cli.Connect(); err != nil {
			return err
		}
	}
	return nil
}

func (s *Session) Status() map[string]any {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var phone any = nil
	if s.phone != "" {
		phone = "+" + s.phone
	}
	var qr any = nil
	hasQr := false
	if s.qrDataURL != "" && time.Since(s.lastQrAt) < 55*time.Second {
		qr = s.qrDataURL
		hasQr = true
	}
	return map[string]any{
		"ready":     s.ready,
		"phone":     phone,
		"hasQr":     hasQr,
		"qr":        qr,
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	}
}

func (s *Session) Send(target, text string, isChannel bool, minDelay, maxDelay time.Duration) (string, string, error) {
	return s.SendWithOptions(target, text, isChannel, true, minDelay, maxDelay)
}

func (s *Session) SendWithOptions(target, text string, isChannel, simulateTyping bool, minDelay, maxDelay time.Duration) (string, string, error) {
	jid, display := parseTargetJID(target, isChannel)
	ch := make(chan sendResp, 1)
	s.queue <- sendJob{
		jid:            jid,
		text:           text,
		isChannel:      isChannel,
		simulateTyping: simulateTyping,
		minDelay:       minDelay,
		maxDelay:       maxDelay,
		respCh:         ch,
	}
	res := <-ch
	return res.messageID, display, res.err
}

func (s *Session) Logout() {
	s.mu.Lock()
	cli := s.client
	s.ready = false
	s.phone = ""
	s.qrDataURL = ""
	s.qrRaw = ""
	s.client = nil
	s.mu.Unlock()
	if cli != nil {
		_ = cli.Logout(context.Background())
		cli.Disconnect()
	}
	_ = os.RemoveAll(s.Dir)
}

func parseTargetJID(target string, isChannel bool) (types.JID, string) {
	t := strings.TrimSpace(target)
	if isChannel || strings.HasSuffix(t, "@newsletter") {
		if !strings.Contains(t, "@") {
			t += "@newsletter"
		}
		j, _ := types.ParseJID(t)
		return j, t
	}
	if strings.HasSuffix(t, "@g.us") || strings.HasSuffix(t, "@lid") || strings.HasSuffix(t, "@s.whatsapp.net") {
		j, err := types.ParseJID(t)
		if err == nil {
			return j.ToNonAD(), t
		}
		return j, t
	}
	digits := regexp.MustCompile(`\D`).ReplaceAllString(t, "")
	if strings.HasPrefix(digits, "0") {
		digits = digits[1:]
	}
	if len(digits) == 10 {
		digits = "91" + digits
	}
	return types.NewJID(digits, types.DefaultUserServer), "+" + digits
}

type Manager struct {
	AdmDir              string
	WaDir               string
	OnIncomingMessage   func(userID, chatJID, phone, pushName, text string)
	OnIncomingVoiceNote func(userID, chatJID, phone, pushName string, audioBytes []byte, mimeType string, durationSec uint32)
	mu                  sync.RWMutex
	adminPool           map[string]*Session
	userSessions        map[string]*Session
}

func NewManager(baseDir string) *Manager {
	admDir := filepath.Join(baseDir, "adm")
	waDir := filepath.Join(baseDir, "wa")
	_ = os.MkdirAll(admDir, 0o755)
	_ = os.MkdirAll(waDir, 0o755)

	m := &Manager{
		AdmDir:       admDir,
		WaDir:        waDir,
		adminPool:    make(map[string]*Session),
		userSessions: make(map[string]*Session),
	}
	m.adminPool["adm_1"] = newSession("adm_1", filepath.Join(admDir, "adm_1"))
	m.AutoLoad()
	return m
}

func (m *Manager) AutoLoad() {
	// Load all adm/* stores
	if entries, err := os.ReadDir(m.AdmDir); err == nil {
		for _, e := range entries {
			if e.IsDir() {
				id := SanitizeID(e.Name())
				dir := filepath.Join(m.AdmDir, id)
				if _, err := os.Stat(filepath.Join(dir, "store.db")); err == nil {
					s := m.adminPool[id]
					if s == nil {
						s = newSession(id, dir)
						m.adminPool[id] = s
					}
					go func(sess *Session) { _ = sess.Init() }(s)
				}
			}
		}
	}
	// Load all wa/<userId>/* stores
	if entries, err := os.ReadDir(m.WaDir); err == nil {
		for _, e := range entries {
			if e.IsDir() {
				id := SanitizeID(e.Name())
				dir := filepath.Join(m.WaDir, id)
				if _, err := os.Stat(filepath.Join(dir, "store.db")); err == nil {
					s := newSession(id, dir)
					s.IsUserSession = true
					s.onIncomingMessage = m.dispatchIncoming
					s.onIncomingVoiceNote = m.dispatchIncomingVoiceNote
					m.userSessions[id] = s
					go func(sess *Session) { _ = sess.Init() }(s)
				}
			}
		}
	}
}

func (m *Manager) HasUserSession(userID string) bool {
	safe := SanitizeID(userID)
	if safe == "" {
		return false
	}
	m.mu.RLock()
	s := m.userSessions[safe]
	m.mu.RUnlock()
	if s != nil {
		s.mu.RLock()
		r := s.ready
		s.mu.RUnlock()
		if r {
			return true
		}
	}
	_, err := os.Stat(filepath.Join(m.WaDir, safe, "store.db"))
	return err == nil
}

func (m *Manager) GetUserSession(userID string, autoInit bool) *Session {
	safe := SanitizeID(userID)
	if safe == "" {
		return nil
	}
	m.mu.Lock()
	s := m.userSessions[safe]
	if s == nil {
		s = newSession(safe, filepath.Join(m.WaDir, safe))
		s.IsUserSession = true
		s.onIncomingMessage = m.dispatchIncoming
		s.onIncomingVoiceNote = m.dispatchIncomingVoiceNote
		m.userSessions[safe] = s
	}
	m.mu.Unlock()
	if autoInit {
		_ = s.Init()
	}
	return s
}

func (m *Manager) GetUserStatus(userID string) map[string]any {
	safe := SanitizeID(userID)
	if safe == "" {
		return map[string]any{"mode": "shared", "isBYOD": false, "ready": false, "phone": nil}
	}
	m.mu.RLock()
	s := m.userSessions[safe]
	m.mu.RUnlock()
	if s != nil {
		st := s.Status()
		st["mode"] = "own"
		st["isBYOD"] = true
		return st
	}
	return map[string]any{
		"mode":               "shared",
		"isBYOD":             false,
		"ready":              false,
		"phone":              nil,
		"hasQr":              false,
		"qr":                 nil,
		"sharedGatewayReady": m.PickBestAdmin() != nil,
		"timestamp":          time.Now().UTC().Format(time.RFC3339),
	}
}

func (m *Manager) PickBestAdmin() *Session {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var ready []*Session
	for _, s := range m.adminPool {
		s.mu.RLock()
		ok := s.ready && s.client != nil && s.client.IsConnected()
		s.mu.RUnlock()
		if ok {
			ready = append(ready, s)
		}
	}
	if len(ready) == 0 {
		return nil
	}
	return ready[rand.Intn(len(ready))]
}

func (m *Manager) GetAdminPoolStatus() map[string]any {
	m.mu.RLock()
	defer m.mu.RUnlock()
	nodes := make([]map[string]any, 0, len(m.adminPool))
	var phones []string
	for _, s := range m.adminPool {
		st := s.Status()
		st["id"] = s.ID
		st["pendingQueue"] = len(s.queue)
		nodes = append(nodes, st)
		if st["ready"] == true && st["phone"] != nil {
			phones = append(phones, st["phone"].(string))
		}
	}
	var primary any = nil
	if len(phones) > 0 {
		primary = phones[0]
	}
	return map[string]any{
		"ready":           len(phones) > 0,
		"connectedPhone":  primary,
		"phone":           primary,
		"connectedPhones": phones,
		"totalConnected":  len(phones),
		"totalNodes":      len(nodes),
		"nodes":           nodes,
	}
}

func (m *Manager) GetOrCreateAdminSlot(slotID string) *Session {
	m.mu.Lock()
	defer m.mu.Unlock()
	safe := SanitizeID(slotID)
	if safe != "" && safe != "new" {
		if s, ok := m.adminPool[safe]; ok {
			return s
		}
	}
	for _, s := range m.adminPool {
		s.mu.RLock()
		r := s.ready
		s.mu.RUnlock()
		if !r {
			return s
		}
	}
	idx := len(m.adminPool) + 1
	newID := fmt.Sprintf("adm_%d", idx)
	for m.adminPool[newID] != nil {
		idx++
		newID = fmt.Sprintf("adm_%d", idx)
	}
	s := newSession(newID, filepath.Join(m.AdmDir, newID))
	m.adminPool[newID] = s
	return s
}

func (m *Manager) SendMessage(userID, target, text string, isChannel, forceOwn bool) (string, string, string, error) {
	return m.SendMessageSilent(userID, target, text, isChannel, forceOwn, false)
}

func (m *Manager) SendMessageSilent(userID, target, text string, isChannel, forceOwn, ghostMode bool) (string, string, string, error) {
	safe := SanitizeID(userID)
	hasOwn := safe != "" && m.HasUserSession(safe)
	typing := !ghostMode
	if forceOwn || hasOwn {
		var s *Session
		if hasOwn {
			s = m.GetUserSession(safe, false)
		} else if safe != "" {
			m.mu.RLock()
			s = m.userSessions[safe]
			m.mu.RUnlock()
		}
		if s == nil {
			return "", "", "", &DisconnectedError{
				Message:    "Your personal WhatsApp session is disconnected. Please scan QR in your workspace to reconnect.",
				ErrorCode:  231,
				Code:       "WHATSAPP_DISCONNECTED",
				ContactURL: "https://whape.5araang.in/workspace",
			}
		}
		msgID, disp, err := s.SendWithOptions(target, text, isChannel, typing, 1200*time.Millisecond, 1800*time.Millisecond)
		return msgID, disp, "own_device", err
	}

	adminNode := m.PickBestAdmin()
	if adminNode == nil {
		return "", "", "", &DisconnectedError{
			Message:    "WhatsApp service is currently disconnected. Please reconnect in your dashboard or contact support.",
			ErrorCode:  231,
			Code:       "WHATSAPP_DISCONNECTED",
			ContactURL: "https://whape.5araang.in/workspace",
		}
	}
	msgID, disp, err := adminNode.SendWithOptions(target, text, isChannel, typing, 3000*time.Millisecond, 4000*time.Millisecond)
	return msgID, disp, "shared_admin_gateway", err
}

func (m *Manager) DisconnectUser(userID string) {
	safe := SanitizeID(userID)
	if safe == "" {
		return
	}
	m.mu.Lock()
	s := m.userSessions[safe]
	delete(m.userSessions, safe)
	m.mu.Unlock()
	if s != nil {
		s.Logout()
	} else {
		_ = os.RemoveAll(filepath.Join(m.WaDir, safe))
	}
}

func (m *Manager) dispatchIncoming(userID, chatJID, phone, pushName, text string) {
	if m.OnIncomingMessage != nil {
		m.OnIncomingMessage(userID, chatJID, phone, pushName, text)
	}
}

func (m *Manager) dispatchIncomingVoiceNote(userID, chatJID, phone, pushName string, audioBytes []byte, mimeType string, durationSec uint32) {
	if m.OnIncomingVoiceNote != nil {
		m.OnIncomingVoiceNote(userID, chatJID, phone, pushName, audioBytes, mimeType, durationSec)
	}
}

// SendVoiceNote uploads an OGG/Opus audio buffer and sends it as a native WhatsApp PTT voice note.
func (m *Manager) SendVoiceNote(userID, target string, oggBytes []byte, durationSec uint32, waveform []byte) (string, string, error) {
	if len(oggBytes) < 64 {
		return "", "", fmt.Errorf("voice note audio is empty")
	}
	cli, err := m.getReadyUserClient(userID)
	if err != nil {
		return "", "", err
	}
	jid, display := parseTargetJID(target, false)
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()

	// Show "recording audio..." presence briefly so it feels natural
	_ = cli.SendChatPresence(ctx, jid, types.ChatPresenceComposing, types.ChatPresenceMediaAudio)
	time.Sleep(500 * time.Millisecond)

	uploaded, err := cli.Upload(ctx, oggBytes, whatsmeow.MediaAudio)
	if err != nil {
		_ = cli.SendChatPresence(ctx, jid, types.ChatPresencePaused, types.ChatPresenceMediaAudio)
		return "", display, fmt.Errorf("failed to upload voice note: %w", err)
	}
	if durationSec == 0 {
		durationSec = 3
	}
	msg := &waE2E.Message{
		AudioMessage: &waE2E.AudioMessage{
			URL:           proto.String(uploaded.URL),
			DirectPath:    proto.String(uploaded.DirectPath),
			MediaKey:      uploaded.MediaKey,
			Mimetype:      proto.String("audio/ogg; codecs=opus"),
			FileEncSHA256: uploaded.FileEncSHA256,
			FileSHA256:    uploaded.FileSHA256,
			FileLength:    proto.Uint64(uint64(len(oggBytes))),
			Seconds:       proto.Uint32(durationSec),
			PTT:           proto.Bool(true),
			Waveform:      waveform,
		},
	}
	resp, err := cli.SendMessage(ctx, jid, msg)
	_ = cli.SendChatPresence(ctx, jid, types.ChatPresencePaused, types.ChatPresenceMediaAudio)
	if err != nil {
		return "", display, err
	}
	return resp.ID, display, nil
}

func IsDisconnectedErr(err error) (*DisconnectedError, bool) {
	var d *DisconnectedError
	if errors.As(err, &d) {
		return d, true
	}
	return nil, false
}

type GroupSummary struct {
	JID          string `json:"jid"`
	Name         string `json:"name"`
	Topic        string `json:"topic,omitempty"`
	MemberCount  int    `json:"memberCount"`
	InviteLink   string `json:"inviteLink,omitempty"`
}

func (m *Manager) getReadyUserClient(userID string) (*whatsmeow.Client, error) {
	safe := SanitizeID(userID)
	if safe == "" {
		return nil, fmt.Errorf("invalid user")
	}
	m.mu.RLock()
	s := m.userSessions[safe]
	m.mu.RUnlock()
	if s == nil {
		return nil, fmt.Errorf("QR WhatsApp session is not connected")
	}
	s.mu.RLock()
	cli := s.client
	ready := s.ready
	s.mu.RUnlock()
	if !ready || cli == nil || !cli.IsConnected() {
		return nil, fmt.Errorf("QR WhatsApp session is not connected")
	}
	return cli, nil
}

func (m *Manager) ListUserGroups(userID string) ([]GroupSummary, error) {
	cli, err := m.getReadyUserClient(userID)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	groups, err := cli.GetJoinedGroups(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]GroupSummary, 0, len(groups))
	for _, g := range groups {
		if g == nil {
			continue
		}
		invite, _ := cli.GetGroupInviteLink(ctx, g.JID, false)
		out = append(out, GroupSummary{
			JID:         g.JID.String(),
			Name:        g.Name,
			Topic:       g.Topic,
			MemberCount: len(g.Participants),
			InviteLink:  invite,
		})
	}
	return out, nil
}

type ChannelSummary struct {
	JID             string `json:"jid"`
	Name            string `json:"name"`
	Description     string `json:"description,omitempty"`
	SubscriberCount int    `json:"subscriberCount"`
	InviteLink      string `json:"inviteLink,omitempty"`
	Role            string `json:"role,omitempty"`
}

func (m *Manager) ListUserChannels(userID string) ([]ChannelSummary, error) {
	cli, err := m.getReadyUserClient(userID)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	list, err := cli.GetSubscribedNewsletters(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]ChannelSummary, 0, len(list))
	for _, n := range list {
		if n == nil {
			continue
		}
		inv := ""
		if n.ThreadMeta.InviteCode != "" {
			inv = "https://whatsapp.com/channel/" + n.ThreadMeta.InviteCode
		}
		role := ""
		if n.ViewerMeta != nil {
			role = string(n.ViewerMeta.Role)
		}
		out = append(out, ChannelSummary{
			JID:             n.ID.String(),
			Name:            n.ThreadMeta.Name.Text,
			Description:     n.ThreadMeta.Description.Text,
			SubscriberCount: n.ThreadMeta.SubscriberCount,
			InviteLink:      inv,
			Role:            role,
		})
	}
	return out, nil
}

func (m *Manager) CreateUserChannel(userID, name, description string) (ChannelSummary, error) {
	cli, err := m.getReadyUserClient(userID)
	if err != nil {
		return ChannelSummary{}, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	meta, err := cli.CreateNewsletter(ctx, whatsmeow.CreateNewsletterParams{
		Name:        strings.TrimSpace(name),
		Description: strings.TrimSpace(description),
	})
	if err != nil {
		return ChannelSummary{}, err
	}
	inv := ""
	if meta.ThreadMeta.InviteCode != "" {
		inv = "https://whatsapp.com/channel/" + meta.ThreadMeta.InviteCode
	}
	return ChannelSummary{
		JID:             meta.ID.String(),
		Name:            meta.ThreadMeta.Name.Text,
		Description:     meta.ThreadMeta.Description.Text,
		SubscriberCount: meta.ThreadMeta.SubscriberCount,
		InviteLink:      inv,
		Role:            "OWNER",
	}, nil
}

func (m *Manager) CreateUserGroup(userID, name, description string, participantPhones []string) (GroupSummary, error) {
	cli, err := m.getReadyUserClient(userID)
	if err != nil {
		return GroupSummary{}, err
	}
	participants := make([]types.JID, 0, len(participantPhones))
	for _, raw := range participantPhones {
		digits := digitsRegex.ReplaceAllString(strings.TrimSpace(raw), "")
		if len(digits) == 10 {
			digits = "91" + digits
		}
		if len(digits) >= 7 {
			participants = append(participants, types.NewJID(digits, types.DefaultUserServer))
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	info, err := cli.CreateGroup(ctx, whatsmeow.ReqCreateGroup{
		Name:         strings.TrimSpace(name),
		Participants: participants,
	})
	if err != nil {
		return GroupSummary{}, err
	}
	if strings.TrimSpace(description) != "" {
		_ = cli.SetGroupTopic(ctx, info.JID, "", "", strings.TrimSpace(description))
	}
	invite, _ := cli.GetGroupInviteLink(ctx, info.JID, false)
	return GroupSummary{
		JID:         info.JID.String(),
		Name:        info.Name,
		Topic:       strings.TrimSpace(description),
		MemberCount: len(info.Participants),
		InviteLink:  invite,
	}, nil
}
