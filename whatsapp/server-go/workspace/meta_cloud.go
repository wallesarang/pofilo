package workspace

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const metaGraphVersion = "v21.0"

// MetaCloudConfig stores a user's official Meta Verified WhatsApp Cloud API credentials (0600 on disk).
type MetaCloudConfig struct {
	Connected          bool   `json:"connected"`
	Enabled            bool   `json:"enabled"`
	PhoneNumberID      string `json:"phoneNumberId"`
	WABAID             string `json:"wabaId,omitempty"`
	DisplayPhone       string `json:"displayPhone,omitempty"`
	VerifiedName       string `json:"verifiedName,omitempty"`
	QualityRating      string `json:"qualityRating,omitempty"`
	AccessToken        string `json:"accessToken,omitempty"` // stripped in Safe()
	AppSecret          string `json:"appSecret,omitempty"`   // stripped in Safe()
	WebhookVerifyToken string `json:"webhookVerifyToken"`
	ConnectedAt        string `json:"connectedAt,omitempty"`
	TotalSent          int    `json:"totalSent"`
	TotalReceived      int    `json:"totalReceived"`
	UpdatedAt          string `json:"updatedAt"`
}

// SafeMetaCloudConfig is returned to browsers — never exposes plaintext tokens or app secrets.
type SafeMetaCloudConfig struct {
	Connected          bool   `json:"connected"`
	Enabled            bool   `json:"enabled"`
	PhoneNumberID      string `json:"phoneNumberId"`
	WABAID             string `json:"wabaId,omitempty"`
	DisplayPhone       string `json:"displayPhone,omitempty"`
	VerifiedName       string `json:"verifiedName,omitempty"`
	QualityRating      string `json:"qualityRating,omitempty"`
	HasAccessToken     bool   `json:"hasAccessToken"`
	TokenMask          string `json:"tokenMask,omitempty"`
	HasAppSecret       bool   `json:"hasAppSecret"`
	WebhookVerifyToken string `json:"webhookVerifyToken"`
	WebhookURL         string `json:"webhookUrl"`
	ConnectedAt        string `json:"connectedAt,omitempty"`
	TotalSent          int    `json:"totalSent"`
	TotalReceived      int    `json:"totalReceived"`
	UpdatedAt          string `json:"updatedAt"`
}

type MetaInteractiveButton struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

type MetaInteractiveListItem struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
}

type MetaCloudSendPayload struct {
	To            string                    `json:"to"`
	Type          string                    `json:"type"` // "text" | "buttons" | "list" | "cta_url" | "template" | "media" | "location"
	Text          string                    `json:"text,omitempty"`
	Header        string                    `json:"header,omitempty"`
	Footer        string                    `json:"footer,omitempty"`
	ButtonLabel   string                    `json:"buttonLabel,omitempty"` // for list or cta_url
	CTAUrl        string                    `json:"ctaUrl,omitempty"`
	Buttons       []MetaInteractiveButton   `json:"buttons,omitempty"`
	ListItems     []MetaInteractiveListItem `json:"listItems,omitempty"`
	TemplateName  string                    `json:"templateName,omitempty"`
	TemplateLang  string                    `json:"templateLang,omitempty"`
	MediaType     string                    `json:"mediaType,omitempty"` // "image" | "video" | "document" | "audio"
	MediaURL      string                    `json:"mediaUrl,omitempty"`
	Caption       string                    `json:"caption,omitempty"`
	LocationName  string                    `json:"locationName,omitempty"`
	LocationAddr  string                    `json:"locationAddr,omitempty"`
	Latitude      float64                   `json:"latitude,omitempty"`
	Longitude     float64                   `json:"longitude,omitempty"`
}

func randomVerifyToken() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return "whape_meta_" + hex.EncodeToString(b)
}

func defaultMetaCloudConfig() MetaCloudConfig {
	return MetaCloudConfig{
		WebhookVerifyToken: randomVerifyToken(),
		UpdatedAt:          time.Now().UTC().Format(time.RFC3339),
	}
}

func (c MetaCloudConfig) Safe(webhookURL string) SafeMetaCloudConfig {
	return SafeMetaCloudConfig{
		Connected:          c.Connected,
		Enabled:            c.Enabled,
		PhoneNumberID:      c.PhoneNumberID,
		WABAID:             c.WABAID,
		DisplayPhone:       c.DisplayPhone,
		VerifiedName:       c.VerifiedName,
		QualityRating:      c.QualityRating,
		HasAccessToken:     strings.TrimSpace(c.AccessToken) != "",
		TokenMask:          maskSecretKey(c.AccessToken),
		HasAppSecret:       strings.TrimSpace(c.AppSecret) != "",
		WebhookVerifyToken: c.WebhookVerifyToken,
		WebhookURL:         webhookURL,
		ConnectedAt:        c.ConnectedAt,
		TotalSent:          c.TotalSent,
		TotalReceived:      c.TotalReceived,
		UpdatedAt:          c.UpdatedAt,
	}
}

func (m *Manager) GetMetaCloud(rawUID string) (MetaCloudConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultMetaCloudConfig(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "meta_cloud.json")
	cfg := readJSONFile(path, MetaCloudConfig{})
	if strings.TrimSpace(cfg.WebhookVerifyToken) == "" {
		cfg.WebhookVerifyToken = randomVerifyToken()
		cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
		_ = writeJSONAtomic(path, cfg)
	}
	return cfg, nil
}

func (m *Manager) HasMetaCloudConnected(rawUID string) bool {
	cfg, err := m.GetMetaCloud(rawUID)
	if err != nil {
		return false
	}
	return cfg.Connected && cfg.Enabled && strings.TrimSpace(cfg.PhoneNumberID) != "" && strings.TrimSpace(cfg.AccessToken) != ""
}

// ConnectMetaCloud verifies Phone Number ID + Permanent Access Token live against Meta Graph API v21.0.
func (m *Manager) ConnectMetaCloud(rawUID, phoneNumberID, wabaID, accessToken, appSecret string) (MetaCloudConfig, error) {
	pid := strings.TrimSpace(phoneNumberID)
	tok := strings.TrimSpace(accessToken)
	waba := strings.TrimSpace(wabaID)
	secret := strings.TrimSpace(appSecret)

	if pid == "" {
		return MetaCloudConfig{}, fmt.Errorf("Meta Phone Number ID is required")
	}
	if tok == "" {
		return MetaCloudConfig{}, fmt.Errorf("Meta Permanent Access Token is required")
	}

	// Verify credentials directly against Meta Graph API
	verifyURL := fmt.Sprintf("https://graph.facebook.com/%s/%s?fields=display_phone_number,verified_name,quality_rating", metaGraphVersion, pid)
	req, err := http.NewRequest("GET", verifyURL, nil)
	if err != nil {
		return MetaCloudConfig{}, err
	}
	req.Header.Set("Authorization", "Bearer "+tok)

	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		m.AppendMetaCloudLog(rawUID, "verify", "error", 0, pid, "Could not reach Meta Graph API: "+err.Error())
		return MetaCloudConfig{}, fmt.Errorf("could not reach Meta Graph API: %v", err)
	}
	defer resp.Body.Close()
	bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 32*1024))

	if resp.StatusCode >= 400 {
		var metaErr struct {
			Error struct {
				Message string `json:"message"`
				Code    int    `json:"code"`
			} `json:"error"`
		}
		_ = json.Unmarshal(bodyBytes, &metaErr)
		if metaErr.Error.Message != "" {
			msg := fmt.Sprintf("Meta API error (%d): %s", metaErr.Error.Code, metaErr.Error.Message)
			m.AppendMetaCloudLog(rawUID, "verify", "error", resp.StatusCode, pid, msg)
			return MetaCloudConfig{}, fmt.Errorf("%s", msg)
		}
		m.AppendMetaCloudLog(rawUID, "verify", "error", resp.StatusCode, pid, fmt.Sprintf("Meta verification failed (HTTP %d)", resp.StatusCode))
		return MetaCloudConfig{}, fmt.Errorf("Meta verification failed (HTTP %d)", resp.StatusCode)
	}

	var metaInfo struct {
		DisplayPhone  string `json:"display_phone_number"`
		VerifiedName  string `json:"verified_name"`
		QualityRating string `json:"quality_rating"`
	}
	_ = json.Unmarshal(bodyBytes, &metaInfo)
	m.AppendMetaCloudLog(rawUID, "verify", "ok", resp.StatusCode, pid, fmt.Sprintf("Verified %s (%s · quality=%s)", metaInfo.VerifiedName, metaInfo.DisplayPhone, metaInfo.QualityRating))

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return MetaCloudConfig{}, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "meta_cloud.json")
	cur := readJSONFile(path, defaultMetaCloudConfig())
	if cur.WebhookVerifyToken == "" {
		cur.WebhookVerifyToken = randomVerifyToken()
	}
	now := time.Now().UTC().Format(time.RFC3339)
	cur.Connected = true
	cur.Enabled = true
	cur.PhoneNumberID = pid
	cur.WABAID = waba
	cur.AccessToken = tok
	if secret != "" {
		cur.AppSecret = secret
	}
	cur.DisplayPhone = metaInfo.DisplayPhone
	cur.VerifiedName = metaInfo.VerifiedName
	cur.QualityRating = metaInfo.QualityRating
	cur.ConnectedAt = now
	cur.UpdatedAt = now

	if err := writeJSONAtomic(path, cur); err != nil {
		return MetaCloudConfig{}, err
	}
	return cur, nil
}

func (m *Manager) DisconnectMetaCloud(rawUID string) (MetaCloudConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return MetaCloudConfig{}, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "meta_cloud.json")
	cur := readJSONFile(path, defaultMetaCloudConfig())
	cur.Connected = false
	cur.Enabled = false
	cur.AccessToken = ""
	cur.AppSecret = ""
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	if err := writeJSONAtomic(path, cur); err != nil {
		return MetaCloudConfig{}, err
	}
	return cur, nil
}

// FindUserByMetaWebhookVerifyToken scans workspace folders to match Meta webhook GET challenge.
func (m *Manager) FindUserByMetaWebhookVerifyToken(token string) (string, bool) {
	tok := strings.TrimSpace(token)
	if tok == "" {
		return "", false
	}
	entries, err := os.ReadDir(m.RootDir)
	if err != nil {
		return "", false
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		cfg := readJSONFile(filepath.Join(m.RootDir, entry.Name(), "meta_cloud.json"), MetaCloudConfig{})
		if cfg.WebhookVerifyToken != "" && subtle.ConstantTimeCompare([]byte(cfg.WebhookVerifyToken), []byte(tok)) == 1 {
			return entry.Name(), true
		}
	}
	return "", false
}

// FindUserByMetaPhoneNumberID maps an incoming Meta Cloud webhook phone_number_id back to the owner workspace.
func (m *Manager) FindUserByMetaPhoneNumberID(phoneNumberID string) (string, MetaCloudConfig, bool) {
	pid := strings.TrimSpace(phoneNumberID)
	if pid == "" {
		return "", MetaCloudConfig{}, false
	}
	entries, err := os.ReadDir(m.RootDir)
	if err != nil {
		return "", MetaCloudConfig{}, false
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		cfg := readJSONFile(filepath.Join(m.RootDir, entry.Name(), "meta_cloud.json"), MetaCloudConfig{})
		if cfg.Connected && cfg.Enabled && cfg.PhoneNumberID == pid {
			return entry.Name(), cfg, true
		}
	}
	return "", MetaCloudConfig{}, false
}

// VerifyMetaCloudSignature validates X-Hub-Signature-256 against the user's Meta App Secret.
func VerifyMetaCloudSignature(rawBody []byte, sigHeader, appSecret string) bool {
	if strings.TrimSpace(appSecret) == "" {
		return true // optional when user didn't supply App Secret
	}
	sig := strings.TrimPrefix(strings.TrimSpace(sigHeader), "sha256=")
	if sig == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(strings.TrimSpace(appSecret)))
	mac.Write(rawBody)
	expected := hex.EncodeToString(mac.Sum(nil))
	return subtle.ConstantTimeCompare([]byte(strings.ToLower(sig)), []byte(strings.ToLower(expected))) == 1
}

// SendMetaCloudMessage sends Text, Interactive Reply Buttons, Native List Menus, CTA URLs, Media, Location, or Templates via Meta Cloud API v21.0.
func (m *Manager) SendMetaCloudMessage(rawUID string, payload MetaCloudSendPayload) (string, string, error) {
	cfg, err := m.GetMetaCloud(rawUID)
	if err != nil || !cfg.Connected || !cfg.Enabled || cfg.PhoneNumberID == "" || cfg.AccessToken == "" {
		return "", "", fmt.Errorf("Meta Verified WhatsApp Cloud API is not connected")
	}

	normTo := strings.TrimPrefix(NormalizePhone(payload.To), "+")
	if len(normTo) < 7 {
		return "", "", fmt.Errorf("valid recipient phone number required")
	}

	reqBody := map[string]any{
		"messaging_product": "whatsapp",
		"recipient_type":    "individual",
		"to":                normTo,
	}

	msgType := strings.ToLower(strings.TrimSpace(payload.Type))
	if msgType == "" {
		msgType = "text"
	}

	switch msgType {
	case "buttons":
		btns := make([]map[string]any, 0, 3)
		for i, b := range payload.Buttons {
			if len(btns) >= 3 {
				break
			}
			title := clipText(b.Title, 20)
			if title == "" {
				continue
			}
			id := clipText(b.ID, 64)
			if id == "" {
				id = fmt.Sprintf("btn_%d", i+1)
			}
			btns = append(btns, map[string]any{
				"type": "reply",
				"reply": map[string]any{
					"id":    id,
					"title": title,
				},
			})
		}
		if len(btns) == 0 {
			reqBody["type"] = "text"
			reqBody["text"] = map[string]any{"body": clipText(payload.Text, 4000)}
		} else {
			interactive := map[string]any{
				"type":   "button",
				"body":   map[string]any{"text": clipText(payload.Text, 1024)},
				"action": map[string]any{"buttons": btns},
			}
			if h := clipText(payload.Header, 60); h != "" {
				interactive["header"] = map[string]any{"type": "text", "text": h}
			}
			if f := clipText(payload.Footer, 60); f != "" {
				interactive["footer"] = map[string]any{"text": f}
			}
			reqBody["type"] = "interactive"
			reqBody["interactive"] = interactive
		}

	case "list":
		rows := make([]map[string]any, 0, 10)
		for i, item := range payload.ListItems {
			if len(rows) >= 10 {
				break
			}
			title := clipText(item.Title, 24)
			if title == "" {
				continue
			}
			id := clipText(item.ID, 64)
			if id == "" {
				id = fmt.Sprintf("opt_%d", i+1)
			}
			row := map[string]any{
				"id":    id,
				"title": title,
			}
			if desc := clipText(item.Description, 72); desc != "" {
				row["description"] = desc
			}
			rows = append(rows, row)
		}
		if len(rows) == 0 {
			reqBody["type"] = "text"
			reqBody["text"] = map[string]any{"body": clipText(payload.Text, 4000)}
		} else {
			btnText := clipText(payload.ButtonLabel, 20)
			if btnText == "" {
				btnText = "Choose Option"
			}
			interactive := map[string]any{
				"type": "list",
				"body": map[string]any{"text": clipText(payload.Text, 1024)},
				"action": map[string]any{
					"button": btnText,
					"sections": []map[string]any{
						{
							"title": "Options",
							"rows":  rows,
						},
					},
				},
			}
			if h := clipText(payload.Header, 60); h != "" {
				interactive["header"] = map[string]any{"type": "text", "text": h}
			}
			if f := clipText(payload.Footer, 60); f != "" {
				interactive["footer"] = map[string]any{"text": f}
			}
			reqBody["type"] = "interactive"
			reqBody["interactive"] = interactive
		}

	case "cta_url":
		safeURL := safeHTTPURL(payload.CTAUrl)
		if safeURL == "" {
			reqBody["type"] = "text"
			reqBody["text"] = map[string]any{"body": clipText(payload.Text, 4000)}
		} else {
			lbl := clipText(payload.ButtonLabel, 20)
			if lbl == "" {
				lbl = "Open Link"
			}
			interactive := map[string]any{
				"type": "cta_url",
				"body": map[string]any{"text": clipText(payload.Text, 1024)},
				"action": map[string]any{
					"name": "cta_url",
					"parameters": map[string]any{
						"display_text": lbl,
						"url":          safeURL,
					},
				},
			}
			if h := clipText(payload.Header, 60); h != "" {
				interactive["header"] = map[string]any{"type": "text", "text": h}
			}
			if f := clipText(payload.Footer, 60); f != "" {
				interactive["footer"] = map[string]any{"text": f}
			}
			reqBody["type"] = "interactive"
			reqBody["interactive"] = interactive
		}

	case "template":
		lang := strings.TrimSpace(payload.TemplateLang)
		if lang == "" {
			lang = "en_US"
		}
		reqBody["type"] = "template"
		reqBody["template"] = map[string]any{
			"name":     strings.TrimSpace(payload.TemplateName),
			"language": map[string]any{"code": lang},
		}

	case "media":
		mt := strings.ToLower(strings.TrimSpace(payload.MediaType))
		if mt != "image" && mt != "video" && mt != "document" && mt != "audio" {
			mt = "image"
		}
		mediaObj := map[string]any{
			"link": safeHTTPURL(payload.MediaURL),
		}
		if mt != "audio" && strings.TrimSpace(payload.Caption) != "" {
			mediaObj["caption"] = clipText(payload.Caption, 1024)
		}
		reqBody["type"] = mt
		reqBody[mt] = mediaObj

	case "location":
		reqBody["type"] = "location"
		reqBody["location"] = map[string]any{
			"latitude":  payload.Latitude,
			"longitude": payload.Longitude,
			"name":      clipText(payload.LocationName, 120),
			"address":   clipText(payload.LocationAddr, 240),
		}

	default:
		reqBody["type"] = "text"
		reqBody["text"] = map[string]any{
			"preview_url": true,
			"body":        clipText(payload.Text, 4000),
		}
	}

	rawJSON, _ := json.Marshal(reqBody)
	endpoint := fmt.Sprintf("https://graph.facebook.com/%s/%s/messages", metaGraphVersion, cfg.PhoneNumberID)
	req, err := http.NewRequest("POST", endpoint, bytes.NewReader(rawJSON))
	if err != nil {
		return "", "", err
	}
	req.Header.Set("Authorization", "Bearer "+cfg.AccessToken)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		m.AppendMetaCloudLog(rawUID, "send", "error", 0, "+"+normTo, "Meta Cloud send failed: "+err.Error())
		return "", "", fmt.Errorf("Meta Cloud send failed: %v", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 32*1024))

	if resp.StatusCode >= 400 {
		var metaErr struct {
			Error struct {
				Message string `json:"message"`
				Code    int    `json:"code"`
			} `json:"error"`
		}
		_ = json.Unmarshal(respBytes, &metaErr)
		if metaErr.Error.Message != "" {
			msg := fmt.Sprintf("Meta API (%d): %s", metaErr.Error.Code, metaErr.Error.Message)
			m.AppendMetaCloudLog(rawUID, "send", "error", resp.StatusCode, "+"+normTo, msg)
			return "", "", fmt.Errorf("%s", msg)
		}
		m.AppendMetaCloudLog(rawUID, "send", "error", resp.StatusCode, "+"+normTo, fmt.Sprintf("Meta API error HTTP %d", resp.StatusCode))
		return "", "", fmt.Errorf("Meta API error HTTP %d", resp.StatusCode)
	}

	var okResp struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}
	_ = json.Unmarshal(respBytes, &okResp)
	msgID := ""
	if len(okResp.Messages) > 0 {
		msgID = okResp.Messages[0].ID
	}
	m.AppendMetaCloudLog(rawUID, "send", "ok", resp.StatusCode, "+"+normTo, fmt.Sprintf("Sent %s message · wamid=%s", payload.Type, msgID))

	// Increment sent counter
	if uid, dir, uErr := m.userDir(rawUID); uErr == nil {
		l := m.userLock(uid)
		l.Lock()
		path := filepath.Join(dir, "meta_cloud.json")
		cur := readJSONFile(path, cfg)
		cur.TotalSent++
		cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
		_ = writeJSONAtomic(path, cur)
		l.Unlock()
	}

	return msgID, "+" + normTo, nil
}

func (m *Manager) IncrementMetaCloudReceived(rawUID string) {
	if uid, dir, err := m.userDir(rawUID); err == nil {
		l := m.userLock(uid)
		l.Lock()
		path := filepath.Join(dir, "meta_cloud.json")
		cur := readJSONFile(path, MetaCloudConfig{})
		if cur.Connected {
			cur.TotalReceived++
			cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
			_ = writeJSONAtomic(path, cur)
		}
		l.Unlock()
	}
}

type MetaCloudLogEntry struct {
	ID        string `json:"id"`
	Timestamp string `json:"timestamp"`
	Event     string `json:"event"` // "verify" | "send" | "webhook_verify" | "webhook_in" | "webhook_err"
	Status    string `json:"status"` // "ok" | "error"
	HTTPCode  int    `json:"httpCode,omitempty"`
	Target    string `json:"target,omitempty"`
	Detail    string `json:"detail"`
}

func (m *Manager) AppendMetaCloudLog(rawUID, event, status string, httpCode int, target, detail string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	entry := MetaCloudLogEntry{
		ID:        newID("mlog"),
		Timestamp: time.Now().UTC().Format(time.RFC3339),
		Event:     clipText(event, 32),
		Status:    clipText(status, 16),
		HTTPCode:  httpCode,
		Target:    clipText(target, 64),
		Detail:    clipText(detail, 320),
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "meta_cloud_logs.json")
	list := readJSONFile(path, []MetaCloudLogEntry{})
	list = append([]MetaCloudLogEntry{entry}, list...)
	if len(list) > 50 {
		list = list[:50]
	}
	_ = writeJSONAtomic(path, list)
}

func (m *Manager) GetMetaCloudLogs(rawUID string) []MetaCloudLogEntry {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return []MetaCloudLogEntry{}
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	return readJSONFile(filepath.Join(dir, "meta_cloud_logs.json"), []MetaCloudLogEntry{})
}

func (m *Manager) ClearMetaCloudLogs(rawUID string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	_ = writeJSONAtomic(filepath.Join(dir, "meta_cloud_logs.json"), []MetaCloudLogEntry{})
}
