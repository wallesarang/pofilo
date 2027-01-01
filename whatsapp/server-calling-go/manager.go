package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	whatsmeow "github.com/polymorfa/hypermeow"
	waE2E "github.com/polymorfa/hypermeow/proto/waE2E"
	"github.com/polymorfa/hypermeow/store/sqlstore"
	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/types/events"
	waLog "github.com/polymorfa/hypermeow/util/log"
	"github.com/purpshell/meowcaller"
	qrcode "github.com/skip2/go-qrcode"
	"google.golang.org/protobuf/proto"
	_ "modernc.org/sqlite"
)

type CallingConfig struct {
	Mode                  string `json:"mode"` // "manual" | "auto_accept" | "auto_reject"
	AutoReplyOnReject     bool   `json:"autoReplyOnReject"`
	AutoSpeakOnAccept     bool   `json:"autoSpeakOnAccept"`
	AIConversationEnabled bool   `json:"aiConversationEnabled"`
	BusinessName          string `json:"businessName"`
	SystemPrompt          string `json:"systemPrompt"`
	DefaultRejectMessage  string `json:"defaultRejectMessage"`
	AIProvider            string `json:"aiProvider"` // "openrouter" | "openai" | "anthropic" | "deepseek" | "gemini" | "groq"
	AIModel               string `json:"aiModel"`
	OpenRouterKey         string `json:"openrouterKey,omitempty"`
	OpenAIAPIKey          string `json:"openaiApiKey,omitempty"`
	AnthropicAPIKey       string `json:"anthropicApiKey,omitempty"`
	DeepSeekAPIKey        string `json:"deepseekApiKey,omitempty"`
	GeminiAPIKey          string `json:"geminiApiKey,omitempty"`
	GroqAPIKey            string `json:"groqApiKey,omitempty"`
	TTSVoice              string `json:"ttsVoice"`
	TTSRate               int    `json:"ttsRate"`
}

type CallRecord struct {
	ID             string         `json:"id"`
	From           string         `json:"from"`
	Phone          string         `json:"phone"`
	Name           string         `json:"name"`
	IsVideo        bool           `json:"isVideo"`
	Direction      string         `json:"direction"`
	Status         string         `json:"status"`
	AIConversation bool           `json:"aiConversation"`
	Muted          bool           `json:"muted"`
	Simulated      bool           `json:"simulated"`
	CreatedAt      string         `json:"createdAt"`
	AcceptedAt     string         `json:"acceptedAt,omitempty"`
	EndedAt        string         `json:"endedAt,omitempty"`
	EndReason      string         `json:"endReason,omitempty"`
	Transcript     []ChatTurn     `json:"transcript"`
	LastSpoken     *ChatTurn      `json:"lastSpoken,omitempty"`
	RejectReply    map[string]any `json:"rejectReply,omitempty"`
}

type liveCallEntry struct {
	record    *CallRecord
	call      *meowcaller.Call
	source    *ContinuousAudioSource
	vad       *CallerVADSink
	simulated bool
}

type otpEntry struct {
	Phone      string
	Email      string
	Code       string
	CallID     string
	ExpiresAt  time.Time
	CreatedAt  time.Time
	Attempts   int
	Simulated  bool
	DurationMs int
}

type SSEEvent struct {
	Type      string `json:"type"`
	Timestamp string `json:"timestamp"`
	Payload   any    `json:"payload"`
}

// CallingManager runs 100% pure-Go WhatsApp VoIP calling without automatic call retries. Measure resident memory under your workload.
type CallingManager struct {
	mu             sync.RWMutex
	sessionDir     string
	configFile     string
	waClient       *whatsmeow.Client
	voipClient     *meowcaller.Client
	container      *sqlstore.Container
	ready          bool
	connecting     bool
	phone          string
	qrDataURL      string
	lastErr        string
	config         CallingConfig
	vpsAccount     map[string]any
	ringing        map[string]*liveCallEntry
	active         map[string]*liveCallEntry
	history        []CallRecord
	otpCalls       map[string]*otpEntry
	micSessions    map[string][]ChatTurn
	sseSubscribers map[chan SSEEvent]struct{}
}

func NewCallingManager(rootDir string) *CallingManager {
	m := &CallingManager{
		sessionDir:     filepath.Join(rootDir, "wa-go-session"),
		configFile:     filepath.Join(rootDir, "calling-go-config.json"),
		ringing:        make(map[string]*liveCallEntry),
		active:         make(map[string]*liveCallEntry),
		otpCalls:       make(map[string]*otpEntry),
		micSessions:    make(map[string][]ChatTurn),
		sseSubscribers: make(map[chan SSEEvent]struct{}),
		vpsAccount: map[string]any{
			"baseUrl":        envOr("VPS_BASE_URL", "https://wapi.5araang.in"),
			"email":          envOr("VPS_USER_EMAIL", ""),
			"userId":         envOr("VPS_USER_ID", ""),
			"connectedPhone": envOr("VPS_CONNECTED_PHONE", ""),
			"syncedAt":       time.Now().UTC().Format(time.RFC3339),
		},
	}
	m.config = m.loadConfig()
	return m
}

func envOr(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func (m *CallingManager) loadConfig() CallingConfig {
	cfg := CallingConfig{
		Mode:                  envOr("DEFAULT_CALL_MODE", "manual"),
		AutoReplyOnReject:     true,
		AutoSpeakOnAccept:     true,
		AIConversationEnabled: true,
		BusinessName:          envOr("BUSINESS_NAME", "Whape"),
		SystemPrompt:          envOr("CALL_SYSTEM_PROMPT", "You are a calm, clear voice receptionist. Reply in 1 to 2 natural spoken sentences with no markdown."),
		DefaultRejectMessage:  envOr("DEFAULT_REJECT_MESSAGE", "Sorry, we missed your call right now. Please message us here on WhatsApp and we will reply right away!"),
		AIProvider:            envOr("AI_PROVIDER", "openrouter"),
		AIModel:               envOr("OPENROUTER_MODEL", "openrouter/free"),
		OpenRouterKey:         strings.Split(envOr("OPENROUTER_API_KEYS", os.Getenv("OPENROUTER_API_KEY")), ",")[0],
		OpenAIAPIKey:          os.Getenv("OPENAI_API_KEY"),
		AnthropicAPIKey:       os.Getenv("ANTHROPIC_API_KEY"),
		DeepSeekAPIKey:        os.Getenv("DEEPSEEK_API_KEY"),
		GeminiAPIKey:          os.Getenv("GEMINI_API_KEY"),
		GroqAPIKey:            os.Getenv("GROQ_API_KEY"),
		TTSVoice:              envOr("TTS_VOICE", "Samantha"),
		TTSRate:               DefaultTTSRate,
	}
	if b, err := os.ReadFile(m.configFile); err == nil {
		var saved CallingConfig
		if json.Unmarshal(b, &saved) == nil {
			cfg.AutoReplyOnReject = saved.AutoReplyOnReject
			cfg.AutoSpeakOnAccept = saved.AutoSpeakOnAccept
			cfg.AIConversationEnabled = saved.AIConversationEnabled
			cfg.DefaultRejectMessage = saved.DefaultRejectMessage
			if saved.Mode != "" {
				cfg.Mode = saved.Mode
			}
			if saved.BusinessName != "" {
				cfg.BusinessName = saved.BusinessName
			}
			if saved.SystemPrompt != "" {
				cfg.SystemPrompt = saved.SystemPrompt
			}
			if saved.AIProvider != "" {
				cfg.AIProvider = saved.AIProvider
			}
			if saved.AIModel != "" {
				cfg.AIModel = saved.AIModel
			}
			if saved.TTSVoice != "" {
				cfg.TTSVoice = saved.TTSVoice
			}
			if saved.TTSRate > 0 {
				cfg.TTSRate = clampTTSRate(saved.TTSRate)
			}
			if saved.OpenRouterKey != "" {
				cfg.OpenRouterKey = saved.OpenRouterKey
			}
			if saved.OpenAIAPIKey != "" {
				cfg.OpenAIAPIKey = saved.OpenAIAPIKey
			}
			if saved.AnthropicAPIKey != "" {
				cfg.AnthropicAPIKey = saved.AnthropicAPIKey
			}
			if saved.DeepSeekAPIKey != "" {
				cfg.DeepSeekAPIKey = saved.DeepSeekAPIKey
			}
			if saved.GeminiAPIKey != "" {
				cfg.GeminiAPIKey = saved.GeminiAPIKey
			}
			if saved.GroqAPIKey != "" {
				cfg.GroqAPIKey = saved.GroqAPIKey
			}
		}
	}
	cfg.TTSRate = clampTTSRate(cfg.TTSRate)
	return cfg
}

func (m *CallingManager) activeAPIKey(cfg CallingConfig) string {
	switch strings.ToLower(cfg.AIProvider) {
	case "openai", "chatgpt":
		return cfg.OpenAIAPIKey
	case "anthropic", "claude":
		return cfg.AnthropicAPIKey
	case "deepseek":
		return cfg.DeepSeekAPIKey
	case "gemini", "google":
		return cfg.GeminiAPIKey
	case "groq":
		return cfg.GroqAPIKey
	default:
		return cfg.OpenRouterKey
	}
}

func (m *CallingManager) SafeConfig() map[string]any {
	m.mu.RLock()
	c := m.config
	m.mu.RUnlock()
	masks := []string{}
	if c.OpenRouterKey != "" {
		masks = append(masks, maskKey(c.OpenRouterKey))
	}
	return map[string]any{
		"mode":                  c.Mode,
		"autoReplyOnReject":     c.AutoReplyOnReject,
		"autoSpeakOnAccept":     c.AutoSpeakOnAccept,
		"aiConversationEnabled": c.AIConversationEnabled,
		"businessName":          c.BusinessName,
		"systemPrompt":          c.SystemPrompt,
		"defaultRejectMessage":  c.DefaultRejectMessage,
		"aiProvider":            c.AIProvider,
		"openrouterModel":       c.AIModel,
		"ttsVoice":              c.TTSVoice,
		"ttsRate":               clampTTSRate(c.TTSRate),
		"hasOpenrouterKey":      c.OpenRouterKey != "",
		"openrouterKeyMasks":    masks,
		"hasOpenaiKey":          c.OpenAIAPIKey != "",
		"hasAnthropicKey":       c.AnthropicAPIKey != "",
		"hasDeepseekKey":        c.DeepSeekAPIKey != "",
		"hasGeminiKey":          c.GeminiAPIKey != "",
		"hasGroqKey":            c.GroqAPIKey != "",
		"engine":                "go-meowcaller",
		"callReconnectAllowed":  false,
	}
}

func (m *CallingManager) UpdateConfig(patch map[string]any) map[string]any {
	m.mu.Lock()
	if v, ok := patch["autoReplyOnReject"].(bool); ok {
		m.config.AutoReplyOnReject = v
	}
	if v, ok := patch["autoSpeakOnAccept"].(bool); ok {
		m.config.AutoSpeakOnAccept = v
	}
	if v, ok := patch["aiConversationEnabled"].(bool); ok {
		m.config.AIConversationEnabled = v
	}
	if v, ok := patch["defaultRejectMessage"].(string); ok {
		m.config.DefaultRejectMessage = strings.TrimSpace(v)
	}
	if v, ok := patch["mode"].(string); ok && (v == "manual" || v == "auto_accept" || v == "auto_reject") {
		m.config.Mode = v
	}
	if v, ok := patch["businessName"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.BusinessName = strings.TrimSpace(v)
	}
	if v, ok := patch["systemPrompt"].(string); ok {
		m.config.SystemPrompt = strings.TrimSpace(v)
	}
	if v, ok := patch["aiProvider"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.AIProvider = strings.ToLower(strings.TrimSpace(v))
	}
	if v, ok := patch["openrouterModel"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.AIModel = strings.TrimSpace(v)
	}
	if v, ok := patch["aiModel"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.AIModel = strings.TrimSpace(v)
	}
	if v, ok := patch["ttsVoice"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.TTSVoice = strings.TrimSpace(v)
	}
	if v, ok := patch["ttsRate"].(float64); ok {
		m.config.TTSRate = clampTTSRate(int(v))
	}
	if v, ok := patch["openrouterApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.OpenRouterKey = strings.TrimSpace(v)
	}
	if v, ok := patch["openaiApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.OpenAIAPIKey = strings.TrimSpace(v)
	}
	if v, ok := patch["anthropicApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.AnthropicAPIKey = strings.TrimSpace(v)
	}
	if v, ok := patch["deepseekApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.DeepSeekAPIKey = strings.TrimSpace(v)
	}
	if v, ok := patch["geminiApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.GeminiAPIKey = strings.TrimSpace(v)
	}
	if v, ok := patch["groqApiKey"].(string); ok && strings.TrimSpace(v) != "" {
		m.config.GroqAPIKey = strings.TrimSpace(v)
	}
	b, _ := json.MarshalIndent(m.config, "", "  ")
	_ = os.WriteFile(m.configFile, b, 0o600)
	m.mu.Unlock()
	safe := m.SafeConfig()
	m.Broadcast("config_updated", safe)
	return safe
}

func (m *CallingManager) SubscribeSSE() chan SSEEvent {
	ch := make(chan SSEEvent, 32)
	m.mu.Lock()
	m.sseSubscribers[ch] = struct{}{}
	m.mu.Unlock()
	return ch
}

func (m *CallingManager) UnsubscribeSSE(ch chan SSEEvent) {
	m.mu.Lock()
	delete(m.sseSubscribers, ch)
	close(ch)
	m.mu.Unlock()
}

func (m *CallingManager) Broadcast(eventType string, payload any) {
	evt := SSEEvent{Type: eventType, Timestamp: time.Now().UTC().Format(time.RFC3339), Payload: payload}
	m.mu.RLock()
	for ch := range m.sseSubscribers {
		select {
		case ch <- evt:
		default:
		}
	}
	m.mu.RUnlock()
}

func (m *CallingManager) Status() map[string]any {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var phone any = nil
	if m.phone != "" {
		phone = "+" + m.phone
	}
	var qr any = nil
	if m.qrDataURL != "" {
		qr = m.qrDataURL
	}
	return map[string]any{
		"ready":        m.ready,
		"connecting":   m.connecting,
		"phone":        phone,
		"qr":           qr,
		"lastError":    m.lastErr,
		"ringingCount": len(m.ringing),
		"activeCount":  len(m.active),
		"historyCount": len(m.history),
		"engine":       "go-meowcaller",
		"vpsAccount":   m.vpsAccount,
	}
}

func (m *CallingManager) Snapshot() map[string]any {
	m.mu.RLock()
	defer m.mu.RUnlock()
	ring := make([]CallRecord, 0, len(m.ringing))
	for _, e := range m.ringing {
		ring = append(ring, *e.record)
	}
	act := make([]CallRecord, 0, len(m.active))
	for _, e := range m.active {
		act = append(act, *e.record)
	}
	hist := make([]CallRecord, len(m.history))
	copy(hist, m.history)
	return map[string]any{
		"ringing": ring,
		"active":  act,
		"history": hist,
	}
}

func (m *CallingManager) recordHistoryLocked(rec CallRecord) {
	for i := range m.history {
		if m.history[i].ID == rec.ID {
			m.history[i] = rec
			return
		}
	}
	m.history = append([]CallRecord{rec}, m.history...)
	if len(m.history) > 100 {
		m.history = m.history[:100]
	}
}

// ---------------- PURE-GO WHATSMEOW + MEOWCALLER CONNECTION (ZERO CALL RECONNECT!) ----------------

func (m *CallingManager) Connect() (map[string]any, error) {
	m.mu.Lock()
	if m.ready || m.connecting {
		m.mu.Unlock()
		return m.Status(), nil
	}
	m.connecting = true
	m.lastErr = ""
	m.mu.Unlock()

	if err := os.MkdirAll(m.sessionDir, 0o700); err != nil {
		m.mu.Lock()
		m.connecting = false
		m.lastErr = err.Error()
		m.mu.Unlock()
		return nil, err
	}
	dbPath := filepath.Join(m.sessionDir, "calling.db")
	container, err := sqlstore.New(context.Background(), "sqlite", "file:"+dbPath+"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)", waLog.Noop)
	if err != nil {
		m.mu.Lock()
		m.connecting = false
		m.lastErr = err.Error()
		m.mu.Unlock()
		return nil, err
	}
	devStore, err := container.GetFirstDevice(context.Background())
	if err != nil {
		m.mu.Lock()
		m.connecting = false
		m.lastErr = err.Error()
		m.mu.Unlock()
		return nil, err
	}

	cli := whatsmeow.NewClient(devStore, waLog.Noop)
	cli.EnableAutoReconnect = false
	cli.DisableLoginAutoReconnect = true
	voip := meowcaller.NewClient(cli)

	// Handle incoming WhatsApp calls cleanly (NO reconnect option — calls end cleanly once terminated)
	voip.OnIncomingCall(func(call *meowcaller.Call) {
		m.onIncomingLiveCall(call)
	})

	cli.AddEventHandler(func(evt any) {
		switch evt.(type) {
		case *events.Connected:
			m.mu.Lock()
			m.ready = true
			m.connecting = false
			m.qrDataURL = ""
			m.lastErr = ""
			if cli.Store.ID != nil {
				m.phone = cli.Store.ID.User
			}
			m.mu.Unlock()
			log.Printf("[CALLING-GO] Connected locally as +%s (pure Go, low RAM)", m.phone)
			m.Broadcast("wa_connected", m.Status())
		case *events.Disconnected:
			m.mu.Lock()
			m.ready = false
			m.mu.Unlock()
			m.Broadcast("wa_disconnected", m.Status())
		case *events.LoggedOut:
			m.mu.Lock()
			m.ready = false
			m.phone = ""
			m.mu.Unlock()
			_ = os.RemoveAll(m.sessionDir)
			m.Broadcast("wa_disconnected", m.Status())
		}
	})

	m.mu.Lock()
	m.container = container
	m.waClient = cli
	m.voipClient = voip
	m.mu.Unlock()

	if cli.Store.ID == nil {
		qrChan, _ := cli.GetQRChannel(context.Background())
		if err := cli.Connect(); err != nil {
			m.mu.Lock()
			m.connecting = false
			m.lastErr = err.Error()
			m.mu.Unlock()
			return nil, err
		}
		go func() {
			for item := range qrChan {
				if item.Event == "code" {
					if png, err := qrcode.Encode(item.Code, qrcode.Medium, 256); err == nil {
						dataURL := "data:image/png;base64," + base64.StdEncoding.EncodeToString(png)
						m.mu.Lock()
						m.connecting = false
						m.qrDataURL = dataURL
						m.mu.Unlock()
						m.Broadcast("wa_qr", map[string]any{"qr": dataURL})
					}
				}
			}
		}()
	} else {
		if err := cli.Connect(); err != nil {
			m.mu.Lock()
			m.connecting = false
			m.lastErr = err.Error()
			m.mu.Unlock()
			return nil, err
		}
	}
	return m.Status(), nil
}

func (m *CallingManager) RequestPairingCode(phone string) (string, string, error) {
	digits := digitsOnly(phone)
	if len(digits) < 10 {
		return "", "", fmt.Errorf("enter a valid phone number with country code")
	}
	m.mu.RLock()
	ready := m.ready
	cli := m.waClient
	m.mu.RUnlock()
	if ready {
		return "", "", fmt.Errorf("already connected")
	}
	if cli == nil {
		if _, err := m.Connect(); err != nil {
			return "", "", err
		}
		time.Sleep(1200 * time.Millisecond)
		m.mu.RLock()
		cli = m.waClient
		m.mu.RUnlock()
	}
	code, err := cli.PairPhone(context.Background(), digits, true, whatsmeow.PairClientChrome, "Chrome (macOS)")
	if err != nil {
		return "", "", err
	}
	return "+" + digits, code, nil
}

func (m *CallingManager) Disconnect(wipe bool) map[string]any {
	m.mu.Lock()
	cli, container := m.waClient, m.container
	calls := make(map[string]*liveCallEntry, len(m.active)+len(m.ringing))
	for id, entry := range m.active {
		calls[id] = entry
	}
	for id, entry := range m.ringing {
		calls[id] = entry
	}
	m.waClient, m.voipClient, m.container = nil, nil, nil
	m.ready, m.connecting = false, false
	m.qrDataURL = ""
	if wipe {
		m.phone = ""
	}
	m.mu.Unlock()
	// Transport callbacks can acquire m.mu; never hang up while holding it.
	for id, entry := range calls {
		if entry.call != nil {
			_ = entry.call.Hangup()
		}
		m.finalizeCall(id, "disconnected")
	}
	if cli != nil {
		if wipe {
			_ = cli.Logout(context.Background())
		}
		cli.Disconnect()
	}
	if container != nil {
		_ = container.Close()
	}
	if wipe {
		_ = os.RemoveAll(m.sessionDir)
	}
	st := m.Status()
	m.Broadcast("wa_disconnected", st)
	return st
}

func (m *CallingManager) VPSInfo() map[string]any {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make(map[string]any, len(m.vpsAccount))
	for k, v := range m.vpsAccount {
		out[k] = v
	}
	return out
}

func (m *CallingManager) SyncVPSAccount(patch map[string]string) map[string]any {
	m.mu.Lock()
	for _, key := range []string{"baseUrl", "email", "userId", "connectedPhone"} {
		if value, ok := patch[key]; ok {
			m.vpsAccount[key] = strings.TrimSpace(value)
		}
	}
	m.vpsAccount["syncedAt"] = time.Now().UTC().Format(time.RFC3339)
	m.mu.Unlock()
	return m.VPSInfo()
}

func (m *CallingManager) onIncomingLiveCall(call *meowcaller.Call) {
	peer := call.Peer()
	rec := &CallRecord{
		ID:         call.ID(),
		From:       peer.String(),
		Phone:      "+" + peer.User,
		IsVideo:    call.IsVideo(),
		Direction:  "incoming",
		Status:     "ringing",
		CreatedAt:  time.Now().UTC().Format(time.RFC3339),
		Transcript: []ChatTurn{},
	}
	entry := &liveCallEntry{record: rec, call: call}
	call.OnEnd(func(reason string) {
		m.finalizeCall(rec.ID, reason)
	})

	m.mu.Lock()
	m.ringing[rec.ID] = entry
	mode := m.config.Mode
	autoReply := m.config.AutoReplyOnReject
	m.recordHistoryLocked(*rec)
	m.mu.Unlock()

	m.Broadcast("call_incoming", *rec)
	log.Printf("[CALLING-GO] Incoming call %s from %s [mode=%s]", rec.ID, rec.Phone, mode)

	if mode == "auto_accept" {
		go func() { _, _ = m.AcceptCall(rec.ID, "", true) }()
	} else if mode == "auto_reject" {
		go func() { _, _ = m.RejectCall(rec.ID, autoReply, "", true) }()
	}
}

func (m *CallingManager) AcceptCall(callID, speakText string, useAI bool) (CallRecord, error) {
	m.mu.Lock()
	entry, ok := m.ringing[callID]
	if !ok {
		m.mu.Unlock()
		return CallRecord{}, fmt.Errorf("no ringing call with id %s", callID)
	}
	delete(m.ringing, callID)
	cfg := m.config
	entry.record.Status = "active"
	entry.record.AcceptedAt = time.Now().UTC().Format(time.RFC3339)
	entry.record.AIConversation = cfg.AIConversationEnabled
	m.active[callID] = entry
	m.recordHistoryLocked(*entry.record)
	m.mu.Unlock()

	if !entry.simulated && entry.call != nil {
		if err := entry.call.Answer(); err != nil {
			m.finalizeCall(callID, "answer_failed")
			return CallRecord{}, err
		}
		src := NewContinuousAudioSource()
		vad := NewCallerVADSink(
			func() { m.Broadcast("call_listening", map[string]any{"callId": callID, "listening": true}) },
			func(pcm []byte, durMs int) {
				_, _ = m.HandleAIVoiceTurn(callID, "", pcm, entry.record.Name, false)
			},
		)
		vad.SetEnabled(cfg.AIConversationEnabled)
		entry.source = src
		entry.vad = vad
		entry.call.Play(src)
		entry.call.Receive(vad)
	}

	m.Broadcast("call_active", *entry.record)

	if speakText != "" || (useAI && cfg.AutoSpeakOnAccept) {
		txt := speakText
		prov := "custom"
		mdl := ""
		if txt == "" {
			ai := callAIModel(cfg.AIProvider, cfg.AIModel, m.activeAPIKey(cfg), cfg.SystemPrompt, nil,
				fmt.Sprintf("A caller (%s) just called %s. Greet them warmly in 1-2 short spoken sentences.", entry.record.Phone, cfg.BusinessName))
			if ai.OK {
				txt, prov, mdl = ai.Text, ai.Provider, ai.Model
			} else {
				txt, prov = smartFallbackReply("", cfg.BusinessName), "fallback"
			}
		}
		tts := SynthesizeSlowPCM(txt, cfg.TTSVoice, cfg.TTSRate)
		if entry.vad != nil {
			entry.vad.MarkAISpeaking(tts.DurationMs)
		}
		if entry.source != nil {
			entry.source.EnqueuePCM16(tts.PCM, false)
		}
		turn := ChatTurn{
			Role:       "assistant",
			Text:       txt,
			Provider:   prov,
			Model:      mdl,
			TTSEngine:  tts.Engine,
			TTSRate:    tts.Rate,
			DurationMs: tts.DurationMs,
			At:         time.Now().UTC().Format(time.RFC3339),
		}
		m.mu.Lock()
		entry.record.Transcript = append(entry.record.Transcript, turn)
		entry.record.LastSpoken = &turn
		m.recordHistoryLocked(*entry.record)
		recCopy := *entry.record
		m.mu.Unlock()
		m.Broadcast("call_spoke", map[string]any{"callId": callID, "spoken": turn})
		return recCopy, nil
	}

	return *entry.record, nil
}

func (m *CallingManager) RejectCall(callID string, sendReply bool, customReply string, useAI bool) (CallRecord, error) {
	m.mu.Lock()
	entry, ok := m.ringing[callID]
	if !ok {
		m.mu.Unlock()
		return CallRecord{}, fmt.Errorf("no ringing call with id %s", callID)
	}
	delete(m.ringing, callID)
	cfg := m.config
	cli := m.waClient
	ready := m.ready
	m.mu.Unlock()

	if !entry.simulated && entry.call != nil {
		_ = entry.call.Reject()
	}

	entry.record.Status = "rejected"
	entry.record.EndReason = "declined"
	entry.record.EndedAt = time.Now().UTC().Format(time.RFC3339)

	if sendReply {
		txt := customReply
		prov := "default"
		if txt == "" {
			if useAI {
				ai := callAIModel(cfg.AIProvider, cfg.AIModel, m.activeAPIKey(cfg), cfg.SystemPrompt, nil,
					fmt.Sprintf("We declined a call from %s. Write a brief polite 1-sentence WhatsApp message.", entry.record.Phone))
				if ai.OK {
					txt, prov = ai.Text, ai.Provider
				}
			}
			if txt == "" {
				txt = cfg.DefaultRejectMessage
			}
		}
		sent := entry.simulated
		if !entry.simulated && ready && cli != nil {
			digits := digitsOnly(entry.record.Phone)
			if digits != "" {
				jid := types.NewJID(digits, types.DefaultUserServer)
				_, err := cli.SendMessage(context.Background(), jid, &waE2E.Message{Conversation: proto.String(txt)})
				sent = err == nil
			}
		}
		entry.record.RejectReply = map[string]any{"text": txt, "provider": prov, "sent": sent}
	}

	m.mu.Lock()
	m.recordHistoryLocked(*entry.record)
	recCopy := *entry.record
	m.mu.Unlock()
	m.Broadcast("call_rejected", recCopy)
	return recCopy, nil
}

func (m *CallingManager) SpeakInCall(callID, text string) (ChatTurn, string, error) {
	m.mu.RLock()
	entry, ok := m.active[callID]
	cfg := m.config
	m.mu.RUnlock()
	if !ok {
		return ChatTurn{}, "", fmt.Errorf("no active call with id %s", callID)
	}
	tts := SynthesizeSlowPCM(text, cfg.TTSVoice, cfg.TTSRate)
	if entry.vad != nil {
		entry.vad.MarkAISpeaking(tts.DurationMs)
	}
	if entry.source != nil {
		entry.source.EnqueuePCM16(tts.PCM, false)
	}
	turn := ChatTurn{
		Role:       "assistant",
		Text:       text,
		Provider:   "custom",
		TTSEngine:  tts.Engine,
		TTSRate:    tts.Rate,
		DurationMs: tts.DurationMs,
		At:         time.Now().UTC().Format(time.RFC3339),
	}
	m.mu.Lock()
	entry.record.Transcript = append(entry.record.Transcript, turn)
	entry.record.LastSpoken = &turn
	m.recordHistoryLocked(*entry.record)
	m.mu.Unlock()
	m.Broadcast("call_spoke", map[string]any{"callId": callID, "spoken": turn})
	return turn, base64.StdEncoding.EncodeToString(PCMToWAV(tts.PCM, meowcaller.SampleRate)), nil
}

func (m *CallingManager) PlaceCall(phone, speakText string, useAI bool) (CallRecord, error) {
	digits := digitsOnly(phone)
	if len(digits) < 10 {
		return CallRecord{}, fmt.Errorf("valid phone number required")
	}
	m.mu.RLock()
	ready := m.ready
	voip := m.voipClient
	cfg := m.config
	m.mu.RUnlock()
	if !ready || voip == nil {
		return CallRecord{}, fmt.Errorf("WhatsApp is not connected locally yet")
	}

	call, err := voip.Call(context.Background(), "+"+digits)
	if err != nil {
		return CallRecord{}, err
	}
	src := NewContinuousAudioSource()
	rec := &CallRecord{
		ID:             call.ID(),
		From:           digits + "@s.whatsapp.net",
		Phone:          "+" + digits,
		Direction:      "outgoing",
		Status:         "offering",
		AIConversation: cfg.AIConversationEnabled,
		CreatedAt:      time.Now().UTC().Format(time.RFC3339),
		Transcript:     []ChatTurn{},
	}
	vad := NewCallerVADSink(
		func() { m.Broadcast("call_listening", map[string]any{"callId": rec.ID, "listening": true}) },
		func(pcm []byte, durMs int) {
			_, _ = m.HandleAIVoiceTurn(rec.ID, "", pcm, "", false)
		},
	)
	vad.SetEnabled(cfg.AIConversationEnabled)

	entry := &liveCallEntry{record: rec, call: call, source: src, vad: vad}
	m.mu.Lock()
	m.active[rec.ID] = entry
	m.recordHistoryLocked(*rec)
	m.mu.Unlock()

	call.OnStateChange(func(phase meowcaller.CallPhase) {
		if phase == meowcaller.CallPhaseActive {
			m.mu.Lock()
			rec.Status = "active"
			rec.AcceptedAt = time.Now().UTC().Format(time.RFC3339)
			m.recordHistoryLocked(*rec)
			m.mu.Unlock()
			call.Play(src)
			call.Receive(vad)
			m.Broadcast("call_active", *rec)
			if speakText != "" || useAI {
				go func() {
					txt := speakText
					if txt == "" {
						ai := callAIModel(cfg.AIProvider, cfg.AIModel, m.activeAPIKey(cfg), cfg.SystemPrompt, nil,
							fmt.Sprintf("We called %s from %s. Greet them warmly in 1-2 short spoken sentences.", rec.Phone, cfg.BusinessName))
						if ai.OK {
							txt = ai.Text
						} else {
							txt = smartFallbackReply("", cfg.BusinessName)
						}
					}
					_, _, _ = m.SpeakInCall(rec.ID, txt)
				}()
			}
		}
	})
	// Clean termination — NEVER reconnects a dropped call
	call.OnEnd(func(reason string) {
		m.finalizeCall(rec.ID, reason)
	})

	m.Broadcast("call_outgoing", *rec)
	return *rec, nil
}

func (m *CallingManager) HangupCall(callID string) (CallRecord, error) {
	m.mu.RLock()
	entry, ok := m.active[callID]
	m.mu.RUnlock()
	if !ok {
		return CallRecord{}, fmt.Errorf("no active call with id %s", callID)
	}
	if !entry.simulated && entry.call != nil {
		_ = entry.call.Hangup()
	}
	return m.finalizeCall(callID, "local_hangup"), nil
}

func (m *CallingManager) MuteCall(callID string, muted bool) (CallRecord, error) {
	m.mu.Lock()
	entry, ok := m.active[callID]
	if !ok {
		m.mu.Unlock()
		return CallRecord{}, fmt.Errorf("no active call with id %s", callID)
	}
	entry.record.Muted = muted
	recCopy := *entry.record
	m.mu.Unlock()
	if !entry.simulated && entry.call != nil {
		_ = entry.call.SetMuted(muted)
	}
	m.Broadcast("call_muted", map[string]any{"callId": callID, "muted": muted})
	return recCopy, nil
}

func (m *CallingManager) finalizeCall(callID, reason string) CallRecord {
	m.mu.Lock()
	entry, ok := m.active[callID]
	if !ok {
		entry, ok = m.ringing[callID]
		delete(m.ringing, callID)
	} else {
		delete(m.active, callID)
	}
	if !ok {
		m.mu.Unlock()
		return CallRecord{}
	}
	if entry.vad != nil {
		_ = entry.vad.Close()
	}
	if entry.source != nil {
		_ = entry.source.Close()
	}
	entry.record.Status = "ended"
	entry.record.EndReason = reason
	entry.record.EndedAt = time.Now().UTC().Format(time.RFC3339)
	m.recordHistoryLocked(*entry.record)
	recCopy := *entry.record
	m.mu.Unlock()
	m.Broadcast("call_ended", recCopy)
	return recCopy
}

// ---------------- TWO-WAY AI VOICE TURN & VOICE CALL OTP ----------------

func (m *CallingManager) HandleAIVoiceTurn(sessionID, text string, pcm []byte, callerName string, returnAudio bool) (map[string]any, error) {
	m.mu.RLock()
	activeEntry := m.active[sessionID]
	cfg := m.config
	var history []ChatTurn
	if activeEntry != nil {
		history = append(history, activeEntry.record.Transcript...)
	} else {
		history = append(history, m.micSessions[sessionID]...)
	}
	m.mu.RUnlock()

	heard := strings.TrimSpace(text)
	sttProv := "speech-text"
	if heard == "" && len(pcm) > 0 {
		wav := PCMToWAV(pcm, meowcaller.SampleRate)
		t, prov, err := TranscribeWAV(wav, cfg)
		if err != nil || t == "" {
			return nil, fmt.Errorf("stt failed: %v", err)
		}
		heard = t
		sttProv = prov
	}
	if heard == "" {
		return nil, fmt.Errorf("no speech provided")
	}

	userTurn := ChatTurn{Role: "user", Text: heard, STTProvider: sttProv, At: time.Now().UTC().Format(time.RFC3339)}
	m.Broadcast("call_heard", map[string]any{"callId": sessionID, "turn": userTurn})

	ai := callAIModel(cfg.AIProvider, cfg.AIModel, m.activeAPIKey(cfg), cfg.SystemPrompt, history, heard)
	reply := ai.Text
	prov := ai.Provider
	if !ai.OK || reply == "" {
		reply = smartFallbackReply(heard, cfg.BusinessName)
		prov = "fallback"
	}

	tts := SynthesizeSlowPCM(reply, cfg.TTSVoice, cfg.TTSRate)
	if activeEntry != nil {
		if activeEntry.vad != nil {
			activeEntry.vad.MarkAISpeaking(tts.DurationMs)
		}
		if activeEntry.source != nil {
			activeEntry.source.EnqueuePCM16(tts.PCM, false)
		}
	}

	asstTurn := ChatTurn{
		Role:       "assistant",
		Text:       reply,
		Provider:   prov,
		Model:      ai.Model,
		TTSEngine:  tts.Engine,
		TTSRate:    tts.Rate,
		DurationMs: tts.DurationMs,
		At:         time.Now().UTC().Format(time.RFC3339),
	}

	m.mu.Lock()
	var updatedTranscript []ChatTurn
	if activeEntry != nil {
		activeEntry.record.Transcript = append(activeEntry.record.Transcript, userTurn, asstTurn)
		activeEntry.record.LastSpoken = &asstTurn
		m.recordHistoryLocked(*activeEntry.record)
		updatedTranscript = append(updatedTranscript, activeEntry.record.Transcript...)
	} else {
		list := append(m.micSessions[sessionID], userTurn, asstTurn)
		if len(list) > 30 {
			list = list[len(list)-30:]
		}
		m.micSessions[sessionID] = list
		updatedTranscript = append(updatedTranscript, list...)
	}
	m.mu.Unlock()
	m.Broadcast("call_spoke", map[string]any{"callId": sessionID, "spoken": asstTurn})

	out := map[string]any{
		"success":     true,
		"sessionId":   sessionID,
		"heard":       heard,
		"sttProvider": sttProv,
		"reply":       reply,
		"provider":    prov,
		"model":       ai.Model,
		"tts": map[string]any{
			"engine":     tts.Engine,
			"voice":      tts.Voice,
			"rate":       tts.Rate,
			"durationMs": tts.DurationMs,
			"pcmBytes":   len(tts.PCM),
		},
		"transcript": updatedTranscript,
	}
	if returnAudio {
		out["audioWavBase64"] = base64.StdEncoding.EncodeToString(PCMToWAV(tts.PCM, meowcaller.SampleRate))
	}
	return out, nil
}

func (m *CallingManager) TriggerVoiceCallOTP(phone, email string, simulate bool) (map[string]any, error) {
	digits := digitsOnly(phone)
	if len(digits) < 10 {
		return nil, fmt.Errorf("valid phone number required")
	}
	n, _ := rand.Int(rand.Reader, big.NewInt(900000))
	code := fmt.Sprintf("%06d", 100000+n.Int64())

	m.mu.RLock()
	cfg := m.config
	ready := m.ready
	voip := m.voipClient
	m.mu.RUnlock()

	otpRate := cfg.TTSRate
	if otpRate > 120 {
		otpRate = 120
	}
	spaced := strings.Join(strings.Split(code, ""), " [[slnc 320]] ")
	script := fmt.Sprintf("Hello. Your %s verification code is [[slnc 300]] %s. [[slnc 450]] Repeating again: [[slnc 300]] %s.", cfg.BusinessName, spaced, spaced)
	tts := SynthesizeSlowPCM(script, cfg.TTSVoice, otpRate)

	useSim := simulate || !ready || voip == nil
	entry := &otpEntry{
		Phone:      "+" + digits,
		Email:      email,
		Code:       code,
		CreatedAt:  time.Now(),
		ExpiresAt:  time.Now().Add(10 * time.Minute),
		Simulated:  useSim,
		DurationMs: tts.DurationMs,
	}

	if !useSim {
		rec, err := m.PlaceCall("+"+digits, script, false)
		if err != nil {
			return nil, err
		}
		entry.CallID = rec.ID
	} else {
		b := make([]byte, 4)
		_, _ = rand.Read(b)
		entry.CallID = "otp_sim_" + hex.EncodeToString(b)
	}

	m.mu.Lock()
	m.otpCalls[digits] = entry
	m.mu.Unlock()

	res := map[string]any{
		"phone":         entry.Phone,
		"callId":        entry.CallID,
		"simulated":     entry.Simulated,
		"ttsEngine":     tts.Engine,
		"ttsDurationMs": tts.DurationMs,
		"expiresAt":     entry.ExpiresAt.UTC().Format(time.RFC3339),
	}
	if entry.Simulated {
		res["previewCode"] = code
	}
	return res, nil
}

func (m *CallingManager) VerifyVoiceCallOTP(phone, code string) (bool, string) {
	digits := digitsOnly(phone)
	clean := digitsOnly(code)
	if len(digits) < 10 || len(clean) != 6 {
		return false, "phone number and 6-digit code required"
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	ent, ok := m.otpCalls[digits]
	if !ok {
		return false, "no active OTP call for this number"
	}
	if time.Now().After(ent.ExpiresAt) {
		delete(m.otpCalls, digits)
		return false, "OTP expired"
	}
	if ent.Attempts >= 5 {
		delete(m.otpCalls, digits)
		return false, "too many attempts"
	}
	ent.Attempts++
	if subtle.ConstantTimeCompare([]byte(clean), []byte(ent.Code)) != 1 {
		return false, "invalid code"
	}
	delete(m.otpCalls, digits)
	return true, ""
}

func (m *CallingManager) SimulateIncomingCall(phone, name string, isVideo bool) CallRecord {
	b := make([]byte, 5)
	_, _ = rand.Read(b)
	id := "sim_" + hex.EncodeToString(b)
	digits := digitsOnly(phone)
	if digits == "" {
		digits = "919876543210"
	}
	rec := &CallRecord{
		ID:         id,
		From:       digits + "@s.whatsapp.net",
		Phone:      "+" + digits,
		Name:       name,
		IsVideo:    isVideo,
		Direction:  "incoming",
		Status:     "ringing",
		Simulated:  true,
		CreatedAt:  time.Now().UTC().Format(time.RFC3339),
		Transcript: []ChatTurn{},
	}
	m.mu.Lock()
	m.ringing[id] = &liveCallEntry{record: rec, simulated: true}
	mode := m.config.Mode
	autoReply := m.config.AutoReplyOnReject
	m.recordHistoryLocked(*rec)
	m.mu.Unlock()
	m.Broadcast("call_incoming", *rec)

	if mode == "auto_accept" {
		if r, err := m.AcceptCall(id, "", true); err == nil {
			return r
		}
	} else if mode == "auto_reject" {
		if r, err := m.RejectCall(id, autoReply, "", true); err == nil {
			return r
		}
	}
	return *rec
}

func digitsOnly(s string) string {
	var b strings.Builder
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	return b.String()
}
