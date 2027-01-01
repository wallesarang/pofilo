package workspace

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// ---------------- TELEGRAM BOT DATA MODELS ----------------

type TelegramButton struct {
	Label string `json:"label"`
	Type  string `json:"type"`  // "reply" | "url"
	Value string `json:"value"` // reply text / trigger OR https:// URL
}

type TelegramStep struct {
	ID              string             `json:"id"`
	Type            string             `json:"type"` // "reply" | "ask" | "check_availability" | "condition" | "compute" | "save_record" | "lookup_records" | "ai_reply"
	Title           string             `json:"title"`
	Prompt          string             `json:"prompt,omitempty"`
	Field           string             `json:"field,omitempty"`
	Options         []string           `json:"options,omitempty"`
	Validation      string             `json:"validation,omitempty"` // "text" | "date" | "phone" | "number" | "choice"
	Collection      string             `json:"collection,omitempty"`
	MatchFields     []string           `json:"matchFields,omitempty"`
	MaxCapacity     int                `json:"maxCapacity,omitempty"`
	TakenMessage    string             `json:"takenMessage,omitempty"`
	RetryStepField  string             `json:"retryStepField,omitempty"`
	ConditionField  string             `json:"conditionField,omitempty"`
	ConditionOp     string             `json:"conditionOp,omitempty"` // "equals" | "not_equals" | "contains" | "gt" | "lt"
	ConditionValue  string             `json:"conditionValue,omitempty"`
	IfTrueMessage   string             `json:"ifTrueMessage,omitempty"`
	IfFalseMessage  string             `json:"ifFalseMessage,omitempty"`
	SkipNextIfFalse bool               `json:"skipNextIfFalse,omitempty"`
	BaseAmount      float64            `json:"baseAmount,omitempty"`
	PriceRules      map[string]float64 `json:"priceRules,omitempty"`
	OutputField     string             `json:"outputField,omitempty"`
	ConfirmMessage  string             `json:"confirmMessage,omitempty"`
	EmptyMessage    string             `json:"emptyMessage,omitempty"`
	Buttons         []TelegramButton   `json:"buttons,omitempty"`
}

type TelegramSession struct {
	ChatID          string            `json:"chatId"`
	RuleID          string            `json:"ruleId"`
	StepIndex       int               `json:"stepIndex"`
	WaitingForInput bool              `json:"waitingForInput"`
	Answers         map[string]string `json:"answers"`
	UpdatedAt       string            `json:"updatedAt"`
}

type TelegramRule struct {
	ID              string           `json:"id"`
	Name            string           `json:"name"`
	TriggerType     string           `json:"triggerType"` // "command" | "keyword" | "any"
	Triggers        []string         `json:"triggers"`    // e.g. ["/price", "price", "catalog"]
	MatchMode       string           `json:"matchMode"`   // "contains" | "exact" | "any"
	ReplyMode       string           `json:"replyMode"`   // "static" | "ai" | "flow"
	ReplyText       string           `json:"replyText"`
	Buttons         []TelegramButton `json:"buttons,omitempty"`
	Steps           []TelegramStep   `json:"steps,omitempty"`
	Enabled         bool             `json:"enabled"`
	HitCount        int              `json:"hitCount"`
	LastTriggeredAt string           `json:"lastTriggeredAt,omitempty"`
	CreatedAt       string           `json:"createdAt"`
}

type TelegramSubscriber struct {
	ChatID      string `json:"chatId"`
	Username    string `json:"username,omitempty"`
	FirstName   string `json:"firstName,omitempty"`
	LastMessage string `json:"lastMessage,omitempty"`
	LastAt      string `json:"lastAt"`
	OptedIn     bool   `json:"optedIn"`
}

type TelegramConfig struct {
	BotConnected        bool                 `json:"botConnected"`
	BotID               string               `json:"botId,omitempty"`
	BotUsername         string               `json:"botUsername,omitempty"`
	BotName             string               `json:"botName,omitempty"`
	WebhookActive       bool                 `json:"webhookActive"`
	EncryptedBotToken   string               `json:"encryptedBotToken,omitempty"` // AES-256-GCM at rest; stripped in Safe()
	WebhookSecret       string               `json:"webhookSecret,omitempty"`     // stripped in Safe()
	WelcomeEnabled      bool                 `json:"welcomeEnabled"`
	WelcomeText         string               `json:"welcomeText"`
	WelcomeButtons      []TelegramButton     `json:"welcomeButtons,omitempty"`
	AIAutoReplyEnabled  bool                 `json:"aiAutoReplyEnabled"`
	Rules               []TelegramRule       `json:"rules"`
	Subscribers         []TelegramSubscriber `json:"subscribers"`
	TotalRepliesSent    int                  `json:"totalRepliesSent"`
	TotalBroadcastsSent int                  `json:"totalBroadcastsSent"`
	ConnectedAt         string               `json:"connectedAt,omitempty"`
	UpdatedAt           string               `json:"updatedAt"`
}

func (c TelegramConfig) Safe() TelegramConfig {
	out := c
	out.EncryptedBotToken = ""
	out.WebhookSecret = ""
	if out.Rules == nil {
		out.Rules = []TelegramRule{}
	}
	if out.Subscribers == nil {
		out.Subscribers = []TelegramSubscriber{}
	}
	if out.WelcomeButtons == nil {
		out.WelcomeButtons = []TelegramButton{}
	}
	return out
}

func defaultTelegramConfig() TelegramConfig {
	return TelegramConfig{
		BotConnected:   false,
		WelcomeEnabled: true,
		WelcomeText:    "Welcome! Thanks for messaging us on Telegram. Choose an option below or type your question:",
		WelcomeButtons: []TelegramButton{
			{Label: "View Prices", Type: "reply", Value: "price"},
			{Label: "Book a Slot", Type: "reply", Value: "book"},
		},
		AIAutoReplyEnabled: true,
		Rules:              []TelegramRule{},
		Subscribers:        []TelegramSubscriber{},
		UpdatedAt:          time.Now().UTC().Format(time.RFC3339),
	}
}

// ---------------- BOT ID -> USER ID INDEX ----------------

var tgIndexMu sync.Mutex

func (m *Manager) tgIndexPath() string {
	return filepath.Join(m.RootDir, "telegram_bot_index.json")
}

func (m *Manager) setTGBotIndex(botID, uid string) {
	if strings.TrimSpace(botID) == "" || strings.TrimSpace(uid) == "" {
		return
	}
	tgIndexMu.Lock()
	defer tgIndexMu.Unlock()
	idx := readJSONFile(m.tgIndexPath(), map[string]string{})
	idx[botID] = uid
	_ = writeJSONAtomic(m.tgIndexPath(), idx)
}

func (m *Manager) removeTGBotIndex(botID string) {
	if strings.TrimSpace(botID) == "" {
		return
	}
	tgIndexMu.Lock()
	defer tgIndexMu.Unlock()
	idx := readJSONFile(m.tgIndexPath(), map[string]string{})
	delete(idx, botID)
	_ = writeJSONAtomic(m.tgIndexPath(), idx)
}

func (m *Manager) LookupUIDByTelegramBot(botID string) string {
	tgIndexMu.Lock()
	defer tgIndexMu.Unlock()
	idx := readJSONFile(m.tgIndexPath(), map[string]string{})
	return idx[strings.TrimSpace(botID)]
}

// ---------------- TELEGRAM BOT HTTP HELPER ----------------

func tgBotRequest(botToken, method string, payload any) ([]byte, int, error) {
	endpoint := fmt.Sprintf("https://api.telegram.org/bot%s/%s", strings.TrimSpace(botToken), method)
	var bodyReader io.Reader
	httpMethod := "GET"
	if payload != nil {
		httpMethod = "POST"
		b, err := json.Marshal(payload)
		if err != nil {
			return nil, 0, err
		}
		bodyReader = bytes.NewReader(b)
	}
	req, err := http.NewRequest(httpMethod, endpoint, bodyReader)
	if err != nil {
		return nil, 0, err
	}
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	return data, resp.StatusCode, nil
}

func parseTGError(data []byte, status int) string {
	var e struct {
		Description string `json:"description"`
	}
	_ = json.Unmarshal(data, &e)
	if e.Description != "" {
		return e.Description
	}
	return fmt.Sprintf("Telegram API HTTP %d", status)
}

func sanitizeButtons(in []TelegramButton) []TelegramButton {
	out := make([]TelegramButton, 0, len(in))
	for _, b := range in {
		label := clipText(strings.TrimSpace(b.Label), 48)
		val := clipText(strings.TrimSpace(b.Value), 300)
		if label == "" || val == "" {
			continue
		}
		bType := "reply"
		if strings.EqualFold(b.Type, "url") {
			cleanURL := safeHTTPURL(val)
			if cleanURL == "" {
				continue
			}
			bType = "url"
			val = cleanURL
		}
		out = append(out, TelegramButton{Label: label, Type: bType, Value: val})
		if len(out) >= 8 {
			break
		}
	}
	return out
}

func buildInlineKeyboard(buttons []TelegramButton) map[string]any {
	if len(buttons) == 0 {
		return nil
	}
	var rows [][]map[string]any
	var curRow []map[string]any
	for _, b := range buttons {
		if b.Label == "" || b.Value == "" {
			continue
		}
		btn := map[string]any{"text": b.Label}
		if b.Type == "url" {
			btn["url"] = b.Value
		} else {
			// Telegram callback_data max 64 bytes
			cb := clipText(b.Value, 58)
			btn["callback_data"] = "wh:" + cb
		}
		curRow = append(curRow, btn)
		if len(curRow) == 2 {
			rows = append(rows, curRow)
			curRow = nil
		}
	}
	if len(curRow) > 0 {
		rows = append(rows, curRow)
	}
	if len(rows) == 0 {
		return nil
	}
	return map[string]any{"inline_keyboard": rows}
}

func sendTelegramText(botToken, chatID, text string, buttons []TelegramButton, businessConnID string) error {
	payload := map[string]any{
		"chat_id": chatID,
		"text":    clipText(text, 4000),
	}
	if kb := buildInlineKeyboard(buttons); kb != nil {
		payload["reply_markup"] = kb
	}
	if strings.TrimSpace(businessConnID) != "" {
		payload["business_connection_id"] = strings.TrimSpace(businessConnID)
	}
	data, status, err := tgBotRequest(botToken, "sendMessage", payload)
	if err != nil {
		return err
	}
	if status >= 400 {
		return fmt.Errorf("%s", parseTGError(data, status))
	}
	return nil
}

// ---------------- STORAGE & BOT LIFECYCLE ----------------

func (m *Manager) GetTelegram(rawUID string) (TelegramConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), err
	}
	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "telegram.json"), defaultTelegramConfig())
	l.RUnlock()
	if cfg.Rules == nil {
		cfg.Rules = []TelegramRule{}
	}
	if cfg.Subscribers == nil {
		cfg.Subscribers = []TelegramSubscriber{}
	}
	if cfg.WelcomeButtons == nil {
		cfg.WelcomeButtons = []TelegramButton{}
	}
	return cfg, nil
}

func (m *Manager) ConnectTelegramBot(rawUID, rawToken, publicAPIBase, jwtSecret string) (TelegramConfig, error) {
	token := strings.TrimSpace(rawToken)
	if !strings.Contains(token, ":") || len(token) < 20 {
		return defaultTelegramConfig(), fmt.Errorf("Invalid Telegram Bot Token. Copy the full token from @BotFather (looks like 123456789:AAH...).")
	}

	// Step 1: Verify token with Telegram getMe
	meData, meStatus, err := tgBotRequest(token, "getMe", nil)
	if err != nil {
		return defaultTelegramConfig(), fmt.Errorf("Could not reach Telegram API: %w", err)
	}
	var meRes struct {
		OK     bool `json:"ok"`
		Result struct {
			ID        int64  `json:"id"`
			IsBot     bool   `json:"is_bot"`
			FirstName string `json:"first_name"`
			Username  string `json:"username"`
		} `json:"result"`
	}
	_ = json.Unmarshal(meData, &meRes)
	if meStatus >= 400 || !meRes.OK || meRes.Result.ID == 0 {
		return defaultTelegramConfig(), fmt.Errorf("Telegram rejected this token: %s", parseTGError(meData, meStatus))
	}

	botID := strconv.FormatInt(meRes.Result.ID, 10)

	// Step 2: Generate per-bot webhook secret & register official webhook
	secBytes := make([]byte, 20)
	_, _ = rand.Read(secBytes)
	webhookSecret := "whtg_" + hex.EncodeToString(secBytes)

	base := strings.TrimRight(strings.TrimSpace(publicAPIBase), "/")
	if base == "" {
		base = "https://wapi.5araang.in"
	}
	webhookURL := fmt.Sprintf("%s/api/webhooks/telegram/%s", base, url.PathEscape(botID))

	whData, whStatus, whErr := tgBotRequest(token, "setWebhook", map[string]any{
		"url":                  webhookURL,
		"secret_token":         webhookSecret,
		"allowed_updates":      []string{"message", "callback_query", "business_message"},
		"drop_pending_updates": false,
	})
	webhookOK := false
	if whErr == nil && whStatus < 400 {
		var whRes struct {
			OK bool `json:"ok"`
		}
		if json.Unmarshal(whData, &whRes) == nil && whRes.OK {
			webhookOK = true
		}
	}

	encToken, err := encryptIGToken(token, jwtSecret)
	if err != nil {
		return defaultTelegramConfig(), fmt.Errorf("failed to encrypt bot token: %w", err)
	}

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	if cfg.BotID != "" && cfg.BotID != botID {
		m.removeTGBotIndex(cfg.BotID)
	}
	cfg.BotConnected = true
	cfg.BotID = botID
	cfg.BotUsername = meRes.Result.Username
	cfg.BotName = meRes.Result.FirstName
	cfg.WebhookActive = webhookOK
	cfg.EncryptedBotToken = encToken
	cfg.WebhookSecret = webhookSecret
	cfg.ConnectedAt = time.Now().UTC().Format(time.RFC3339)

	if len(cfg.Rules) == 0 {
		cfg.Rules = []TelegramRule{
			{
				ID:          newID("tgr"),
				Name:        "Price & Catalog Reply",
				TriggerType: "keyword",
				Triggers:    []string{"/price", "price", "catalog", "menu"},
				MatchMode:   "contains",
				ReplyMode:   "static",
				ReplyText:   "Here are our top picks today! Reply with the product name or tap a button below to order.",
				Buttons: []TelegramButton{
					{Label: "Book a Slot", Type: "reply", Value: "book"},
				},
				Enabled:   true,
				CreatedAt: time.Now().UTC().Format(time.RFC3339),
			},
		}
	}
	cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	if err := writeJSONAtomic(path, cfg); err != nil {
		return defaultTelegramConfig(), err
	}
	m.setTGBotIndex(botID, uid)
	return cfg, nil
}

func (m *Manager) DisconnectTelegramBot(rawUID, jwtSecret string) (TelegramConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	if cfg.BotID != "" {
		m.removeTGBotIndex(cfg.BotID)
	}
	if tok, dErr := decryptIGToken(cfg.EncryptedBotToken, jwtSecret); dErr == nil && tok != "" {
		go func(t string) {
			_, _, _ = tgBotRequest(t, "deleteWebhook", map[string]any{"drop_pending_updates": false})
		}(tok)
	}

	cfg.BotConnected = false
	cfg.BotID = ""
	cfg.BotUsername = ""
	cfg.BotName = ""
	cfg.WebhookActive = false
	cfg.EncryptedBotToken = ""
	cfg.WebhookSecret = ""
	cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	return cfg, writeJSONAtomic(path, cfg)
}

func (m *Manager) SaveTelegramSettings(rawUID string, welcomeEnabled bool, welcomeText string, welcomeButtons []TelegramButton, aiAutoReply bool) (TelegramConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	cfg.WelcomeEnabled = welcomeEnabled
	cfg.WelcomeText = clipText(strings.TrimSpace(welcomeText), 2000)
	if cfg.WelcomeText == "" {
		cfg.WelcomeText = "Welcome! How can we help you today?"
	}
	cfg.WelcomeButtons = sanitizeButtons(welcomeButtons)
	cfg.AIAutoReplyEnabled = aiAutoReply
	cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	return cfg, writeJSONAtomic(path, cfg)
}

func (m *Manager) SaveTelegramRule(rawUID string, rule TelegramRule) (TelegramConfig, TelegramRule, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), rule, err
	}

	rule.Name = clipText(strings.TrimSpace(rule.Name), 100)
	if rule.Name == "" {
		rule.Name = "Telegram Auto Reply"
	}
	if rule.TriggerType != "command" && rule.TriggerType != "any" {
		rule.TriggerType = "keyword"
	}
	if rule.MatchMode != "exact" && rule.MatchMode != "any" {
		rule.MatchMode = "contains"
	}
	if rule.TriggerType == "any" {
		rule.MatchMode = "any"
	}
	if rule.ReplyMode != "ai" && rule.ReplyMode != "flow" {
		if len(rule.Steps) > 0 {
			rule.ReplyMode = "flow"
		} else {
			rule.ReplyMode = "static"
		}
	}
	for i := range rule.Steps {
		if rule.Steps[i].ID == "" {
			rule.Steps[i].ID = newID("tgs")
		}
		rule.Steps[i].Title = clipText(strings.TrimSpace(rule.Steps[i].Title), 100)
		rule.Steps[i].Prompt = clipText(strings.TrimSpace(rule.Steps[i].Prompt), 1500)
		rule.Steps[i].Field = clipText(strings.TrimSpace(rule.Steps[i].Field), 60)
		if rule.Steps[i].Collection != "" {
			rule.Steps[i].Collection = SanitizeCollectionName(rule.Steps[i].Collection)
		}
		rule.Steps[i].Buttons = sanitizeButtons(rule.Steps[i].Buttons)
	}
	rule.ReplyText = clipText(strings.TrimSpace(rule.ReplyText), 3000)
	rule.Buttons = sanitizeButtons(rule.Buttons)

	cleanTrigs := make([]string, 0, len(rule.Triggers))
	for _, t := range rule.Triggers {
		s := clipText(strings.TrimSpace(t), 60)
		if s != "" {
			cleanTrigs = append(cleanTrigs, s)
		}
	}
	if len(cleanTrigs) == 0 && rule.MatchMode != "any" {
		cleanTrigs = []string{"price"}
	}
	rule.Triggers = cleanTrigs

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	if rule.ID == "" {
		rule.ID = newID("tgr")
		rule.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		cfg.Rules = append([]TelegramRule{rule}, cfg.Rules...)
	} else {
		found := false
		for i := range cfg.Rules {
			if cfg.Rules[i].ID == rule.ID {
				rule.HitCount = cfg.Rules[i].HitCount
				rule.LastTriggeredAt = cfg.Rules[i].LastTriggeredAt
				if rule.CreatedAt == "" {
					rule.CreatedAt = cfg.Rules[i].CreatedAt
				}
				cfg.Rules[i] = rule
				found = true
				break
			}
		}
		if !found {
			rule.CreatedAt = time.Now().UTC().Format(time.RFC3339)
			cfg.Rules = append([]TelegramRule{rule}, cfg.Rules...)
		}
	}
	cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	return cfg, rule, writeJSONAtomic(path, cfg)
}

func (m *Manager) DeleteTelegramRule(rawUID, ruleID string) (TelegramConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultTelegramConfig(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	out := make([]TelegramRule, 0, len(cfg.Rules))
	for _, r := range cfg.Rules {
		if r.ID != ruleID {
			out = append(out, r)
		}
	}
	cfg.Rules = out
	cfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	return cfg, writeJSONAtomic(path, cfg)
}

// ---------------- BROADCAST & CHANNEL POST ----------------

func (m *Manager) SendTelegramBroadcast(rawUID, targetMode, channelChatID, text string, button *TelegramButton, jwtSecret string) (int, int, TelegramConfig, error) {
	text = clipText(strings.TrimSpace(text), 3800)
	if text == "" {
		return 0, 0, defaultTelegramConfig(), fmt.Errorf("Broadcast message text is required")
	}

	cfg, err := m.GetTelegram(rawUID)
	if err != nil || !cfg.BotConnected || cfg.EncryptedBotToken == "" {
		return 0, 0, defaultTelegramConfig(), fmt.Errorf("Connect your Telegram Bot first")
	}
	tok, err := decryptIGToken(cfg.EncryptedBotToken, jwtSecret)
	if err != nil {
		return 0, 0, defaultTelegramConfig(), err
	}

	var btns []TelegramButton
	if button != nil && strings.TrimSpace(button.Label) != "" && strings.TrimSpace(button.Value) != "" {
		btns = sanitizeButtons([]TelegramButton{*button})
	}

	sent, failed := 0, 0
	if targetMode == "channel" {
		ch := strings.TrimSpace(channelChatID)
		if ch == "" {
			return 0, 0, cfg, fmt.Errorf("Enter a Channel @username or Chat ID (e.g. @mychannel)")
		}
		if err := m.sendTelegramTextMetered(rawUID, tok, ch, text, btns, ""); err != nil {
			return 0, 1, cfg, fmt.Errorf("Could not post to %s (make sure your bot is an Admin in that channel): %w", ch, err)
		}
		sent = 1
	} else {
		var targets []TelegramSubscriber
		for _, sub := range cfg.Subscribers {
			if sub.OptedIn && sub.ChatID != "" {
				targets = append(targets, sub)
			}
		}
		if len(targets) == 0 {
			return 0, 0, cfg, fmt.Errorf("No bot subscribers yet. Anyone who sends /start to @%s appears here automatically.", cfg.BotUsername)
		}
		for i, sub := range targets {
			if i >= 500 {
				break
			}
			if sErr := m.sendTelegramTextMetered(rawUID, tok, sub.ChatID, text, btns, ""); sErr != nil {
				failed++
			} else {
				sent++
			}
			time.Sleep(80 * time.Millisecond)
		}
	}

	uid, dir, dirErr := m.userDir(rawUID)
	if dirErr == nil {
		l := m.userLock(uid)
		l.Lock()
		path := filepath.Join(dir, "telegram.json")
		cur := readJSONFile(path, defaultTelegramConfig())
		cur.TotalBroadcastsSent += sent
		cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
		_ = writeJSONAtomic(path, cur)
		cfg = cur
		l.Unlock()
	}

	return sent, failed, cfg, nil
}

// ---------------- OFFICIAL TELEGRAM WEBHOOK ENGINE ----------------

func (m *Manager) VerifyTelegramWebhookSecret(botID, headerSecret string) (string, bool) {
	uid := m.LookupUIDByTelegramBot(botID)
	if uid == "" || strings.TrimSpace(headerSecret) == "" {
		return "", false
	}
	cfg, err := m.GetTelegram(uid)
	if err != nil || !cfg.BotConnected || cfg.WebhookSecret == "" {
		return "", false
	}
	if !hmac.Equal([]byte(cfg.WebhookSecret), []byte(headerSecret)) {
		return "", false
	}
	return uid, true
}

func matchesTGRule(rule TelegramRule, text string) bool {
	if !rule.Enabled {
		return false
	}
	if rule.MatchMode == "any" || rule.TriggerType == "any" {
		return true
	}
	lower := strings.ToLower(strings.TrimSpace(text))
	for _, trig := range rule.Triggers {
		t := strings.ToLower(strings.TrimSpace(trig))
		if t == "" {
			continue
		}
		if t == "*" {
			return true
		}
		if strings.HasPrefix(t, "/") {
			// Match "/price", "/price@mybot", or "/price arg"
			if lower == t || strings.HasPrefix(lower, t+" ") || strings.HasPrefix(lower, t+"@") {
				return true
			}
		} else if rule.MatchMode == "exact" {
			if lower == t {
				return true
			}
		} else {
			if strings.Contains(lower, t) {
				return true
			}
		}
	}
	return false
}

type tgWebhookMessage struct {
	MessageID            int64  `json:"message_id"`
	BusinessConnectionID string `json:"business_connection_id"`
	Text                 string `json:"text"`
	Caption              string `json:"caption"`
	From                 *struct {
		ID        int64  `json:"id"`
		IsBot     bool   `json:"is_bot"`
		FirstName string `json:"first_name"`
		Username  string `json:"username"`
	} `json:"from"`
	Chat struct {
		ID   int64  `json:"id"`
		Type string `json:"type"`
	} `json:"chat"`
}

func (m *Manager) ProcessTelegramWebhook(uid string, rawBody []byte, jwtSecret string, serverKeys ServerAIKeys, googleClientID, googleClientSecret string, isProPlan bool, frontendURL string) {
	var upd struct {
		UpdateID        int64             `json:"update_id"`
		Message         *tgWebhookMessage `json:"message"`
		BusinessMessage *tgWebhookMessage `json:"business_message"`
		CallbackQuery   *struct {
			ID   string `json:"id"`
			Data string `json:"data"`
			From struct {
				ID        int64  `json:"id"`
				FirstName string `json:"first_name"`
				Username  string `json:"username"`
			} `json:"from"`
			Message *tgWebhookMessage `json:"message"`
		} `json:"callback_query"`
	}
	if err := json.Unmarshal(rawBody, &upd); err != nil {
		return
	}

	cfg, err := m.GetTelegram(uid)
	if err != nil || !cfg.BotConnected {
		return
	}
	tok, err := decryptIGToken(cfg.EncryptedBotToken, jwtSecret)
	if err != nil || tok == "" {
		return
	}

	var chatID, username, firstName, incomingText, businessConnID string

	if upd.CallbackQuery != nil {
		cb := upd.CallbackQuery
		// Immediately dismiss button spinner in Telegram client
		_, _, _ = tgBotRequest(tok, "answerCallbackQuery", map[string]any{"callback_query_id": cb.ID})
		username = cb.From.Username
		firstName = cb.From.FirstName
		if cb.Message != nil {
			chatID = strconv.FormatInt(cb.Message.Chat.ID, 10)
			businessConnID = cb.Message.BusinessConnectionID
		} else {
			chatID = strconv.FormatInt(cb.From.ID, 10)
		}
		incomingText = strings.TrimPrefix(strings.TrimSpace(cb.Data), "wh:")
	} else {
		msg := upd.Message
		if msg == nil {
			msg = upd.BusinessMessage
		}
		if msg == nil || (msg.From != nil && msg.From.IsBot) {
			return
		}
		chatID = strconv.FormatInt(msg.Chat.ID, 10)
		businessConnID = msg.BusinessConnectionID
		if msg.From != nil {
			username = msg.From.Username
			firstName = msg.From.FirstName
		}
		incomingText = strings.TrimSpace(msg.Text)
		if incomingText == "" {
			incomingText = strings.TrimSpace(msg.Caption)
		}
	}

	if chatID == "" || incomingText == "" {
		return
	}

	// Record / update subscriber (and detect brand-new subscriber)
	isNewSub := m.upsertTelegramSubscriber(uid, chatID, username, firstName, incomingText)

	// Log into unified CRM so Home analytics, reply conversion & Pro Daily Learning cover BOTH WhatsApp & Telegram!
	tgChatKey := "tg:" + chatID
	tgDisplayName := strings.TrimSpace(firstName)
	if tgDisplayName == "" && username != "" {
		tgDisplayName = "@" + username
	}
	if tgDisplayName == "" {
		tgDisplayName = "Telegram " + chatID
	}
	tgHandle := chatID
	if username != "" {
		tgHandle = "@" + username
	}
	_, _, _ = m.AppendChatMessageWithJID(uid, tgChatKey, tgHandle, tgDisplayName, "in", incomingText)

	// Pro-only Daily Self-Learning also learns from Telegram leads automatically
	if isProPlan {
		m.MaybeTriggerDailyLearning(uid, serverKeys)
	}

	if isNewSub {
		go func(u, cid, uname, fname, txt string) {
			if connCfg, cErr := m.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected && connCfg.GoogleSheet.SyncNewLeads {
				label := strings.TrimSpace(fname)
				if label == "" && uname != "" {
					label = "@" + uname
				}
				if label == "" {
					label = "Telegram " + cid
				}
				handle := cid
				if uname != "" {
					handle = "@" + uname + " (" + cid + ")"
				}
				_ = m.PushRowToGoogleSheet(u, SheetRowPayload{
					Type:     "lead",
					Workflow: "Telegram Bot",
					Customer: label,
					Phone:    handle,
					Field:    "Telegram Lead",
					Answer:   txt,
					Status:   "New Lead",
				}, googleClientID, googleClientSecret)
			}
		}(uid, chatID, username, firstName, incomingText)
	}

	lower := strings.ToLower(strings.TrimSpace(incomingText))
	// Handle /reset to abort any stuck conversation; only treat /cancel as abort if NO custom /cancel rule exists!
	hasCustomCancelRule := false
	for i := range cfg.Rules {
		if matchesTGRule(cfg.Rules[i], "/cancel") {
			hasCustomCancelRule = true
			break
		}
	}
	if lower == "/reset" || ((lower == "/cancel" || lower == "cancel") && !hasCustomCancelRule) {
		m.clearTelegramSession(uid, chatID)
		_ = m.sendTelegramTextMetered(uid, tok, chatID, "Cancelled! Send /start anytime to begin again.", nil, businessConnID)
		return
	}
	// Handle STOP / unsubscribe politely
	if lower == "/stop" || lower == "stop" || lower == "unsubscribe" {
		m.clearTelegramSession(uid, chatID)
		m.setTelegramSubscriberOptIn(uid, chatID, false)
		_ = m.sendTelegramTextMetered(uid, tok, chatID, "You have been unsubscribed from broadcasts. Send /start anytime to rejoin.", nil, businessConnID)
		return
	}

	// 1. Handle /start welcome message (always resets any stale active session)
	if (lower == "/start" || strings.HasPrefix(lower, "/start ")) && cfg.WelcomeEnabled && strings.TrimSpace(cfg.WelcomeText) != "" {
		m.clearTelegramSession(uid, chatID)
		m.setTelegramSubscriberOptIn(uid, chatID, true)
		if sErr := m.sendTelegramTextMetered(uid, tok, chatID, cfg.WelcomeText, cfg.WelcomeButtons, businessConnID); sErr != nil {
			log.Printf("[TG %s] welcome send failed: %v", uid, sErr)
			return
		}
		m.incrementTelegramStats(uid, "")
		return
	}

	// 1b. Continue an active stateful multi-step Telegram flow if this chat is mid-conversation
	if sess := m.getTelegramSession(uid, chatID); sess != nil && sess.WaitingForInput {
		// ANY slash command (typed OR tapped from an inline button!) breaks out cleanly to trigger that command
		startsNewCmd := strings.HasPrefix(lower, "/")
		if !startsNewCmd {
			for i := range cfg.Rules {
				if cfg.Rules[i].ID == sess.RuleID && cfg.Rules[i].Enabled && len(cfg.Rules[i].Steps) > 0 {
					m.continueTelegramFlow(uid, cfg.Rules[i], sess, incomingText, chatID, username, firstName, tok, businessConnID, serverKeys, googleClientID, googleClientSecret)
					return
				}
			}
			m.clearTelegramSession(uid, chatID)
		} else {
			m.clearTelegramSession(uid, chatID)
		}
	}

	// 2. Unified Omnichannel Visual Automations (Combined WA+TG on Free/Basic, or Telegram-Only on Pro!)
	history, handoverPaused := m.GetContactHistoryAndHandover(uid, tgChatKey, tgHandle)
	if handoverPaused {
		return
	}
	if unifiedActions, matchedFlow := m.RunIncomingWorkflowForChannel(uid, "telegram", tgChatKey, tgHandle, tgDisplayName, incomingText, isNewSub); len(unifiedActions) > 0 {
		for _, act := range unifiedActions {
			if act.DelaySec > 0 && act.DelaySec <= 15 {
				time.Sleep(time.Duration(act.DelaySec) * time.Second)
			}
			if act.Type == "sheet_sync" && act.SheetRow != nil {
				row := *act.SheetRow
				go func(u string, r SheetRowPayload) {
					if connCfg, cErr := m.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected {
						_ = m.PushRowToGoogleSheet(u, r, googleClientID, googleClientSecret)
					}
				}(uid, row)
				continue
			}
			if act.Type == "webhook" && act.WebhookURL != "" {
				hookURL := act.WebhookURL
				payload := act.WebhookPayload
				go func(targetURL string, body map[string]any) {
					b, _ := json.Marshal(body)
					client := &http.Client{Timeout: 6 * time.Second}
					if req, rErr := http.NewRequest("POST", targetURL, bytes.NewReader(b)); rErr == nil {
						req.Header.Set("Content-Type", "application/json")
						if resp, err := client.Do(req); err == nil {
							_ = resp.Body.Close()
						}
					}
				}(hookURL, payload)
				continue
			}
			outText := act.Text
			if act.Type == "razorpay_link" && act.PaymentReq != nil {
				reqCopy := *act.PaymentReq
				reqCopy.CallbackBase = strings.TrimSpace(frontendURL)
				if reqCopy.CallbackBase == "" {
					reqCopy.CallbackBase = "https://whape.5araang.in"
				}
				if orderRec, pErr := m.CreateMerchantPaymentLink(uid, reqCopy); pErr == nil {
					amtStr := strings.TrimSuffix(fmt.Sprintf("%.2f", orderRec.AmountINR), ".00")
					promptLine := strings.TrimSpace(reqCopy.PromptMessage)
					if promptLine == "" {
						promptLine = fmt.Sprintf("Complete your payment securely for *%s*:", orderRec.Description)
					}
					outText = fmt.Sprintf("%s\n\n*Order ID:* %s\n*Amount:* ₹%s\n*Item:* %s\n*Pay Now:* %s",
						promptLine, orderRec.OrderID, amtStr, orderRec.Description, orderRec.ShortURL)
				}
			} else if act.Type == "ai_reply" {
				if !isProPlan {
					continue
				}
				aiRes, aiErr := m.GenerateAIReply(uid, incomingText, history, act.AIPrompt, serverKeys, true)
				if aiErr != nil || strings.TrimSpace(aiRes.Reply) == "" {
					continue
				}
				outText = aiRes.Reply
			}
			if (act.Type == "reply" || act.Type == "ai_reply" || act.Type == "razorpay_link") && strings.TrimSpace(outText) != "" {
				var tgBtns []TelegramButton
				if act.MetaPayload != nil {
					for _, b := range act.MetaPayload.Buttons {
						tgBtns = append(tgBtns, TelegramButton{Label: b.Title, Type: "reply", Value: b.ID})
					}
					for _, it := range act.MetaPayload.ListItems {
						if len(tgBtns) >= 8 {
							break
						}
						tgBtns = append(tgBtns, TelegramButton{Label: it.ID + ". " + it.Title, Type: "reply", Value: it.ID})
					}
				}
				if sErr := m.sendTelegramTextMetered(uid, tok, chatID, outText, tgBtns, businessConnID); sErr == nil {
					dirKind := "automation"
					if act.Type == "ai_reply" {
						dirKind = "ai"
					}
					_, _, _ = m.AppendChatMessageWithSource(uid, tgChatKey, tgHandle, tgDisplayName, dirKind, matchedFlow, outText)
					m.incrementTelegramStats(uid, "")
					log.Printf("[TG %s] Executed unified '%s' (%s) -> %s", uid, matchedFlow, act.Type, chatID)
				}
			}
		}
		return
	}

	// 2b. Match Telegram-specific bot rules (Pro / existing rules)
	var matched *TelegramRule
	for i := range cfg.Rules {
		if matchesTGRule(cfg.Rules[i], incomingText) {
			r := cfg.Rules[i]
			matched = &r
			break
		}
	}

	if matched != nil {
		if len(matched.Steps) > 0 {
			sess := &TelegramSession{
				ChatID:    chatID,
				RuleID:    matched.ID,
				StepIndex: 0,
				Answers: map[string]string{
					"telegram_username": username,
					"telegram_name":     firstName,
					"chat_id":           chatID,
				},
				UpdatedAt: time.Now().UTC().Format(time.RFC3339),
			}
			m.advanceTelegramFlow(uid, *matched, sess, chatID, username, firstName, tok, businessConnID, serverKeys, googleClientID, googleClientSecret)
			return
		}
		replyOut := matched.ReplyText
		if matched.ReplyMode == "ai" {
			if aiRes, aiErr := m.GenerateAIReply(uid, incomingText, history, matched.ReplyText, serverKeys, true); aiErr == nil && strings.TrimSpace(aiRes.Reply) != "" {
				replyOut = aiRes.Reply
			}
		}
		if strings.TrimSpace(replyOut) != "" {
			if sErr := m.sendTelegramTextMetered(uid, tok, chatID, replyOut, matched.Buttons, businessConnID); sErr != nil {
				log.Printf("[TG %s] rule reply failed: %v", uid, sErr)
				return
			}
			_, _, _ = m.AppendChatMessageWithJID(uid, tgChatKey, tgHandle, tgDisplayName, "auto", replyOut)
			m.incrementTelegramStats(uid, matched.ID)
		}
		return
	}

	// 3. Unified Wapp AI Fallback for Pro users (uses BUSINESS.md, System Prompt Modules, FAQs, Catalog & exact tier billing!)
	if isProPlan {
		if aiCfg, aiErr := m.GetAIConfig(uid); aiErr == nil && aiCfg.Enabled {
			if aiRes, gErr := m.GenerateAIReply(uid, incomingText, history, "", serverKeys, true); gErr == nil && strings.TrimSpace(aiRes.Reply) != "" {
				if sErr := m.sendTelegramTextMetered(uid, tok, chatID, aiRes.Reply, nil, businessConnID); sErr == nil {
					_, _, _ = m.AppendChatMessageWithSource(uid, tgChatKey, tgHandle, tgDisplayName, "ai", "Wapp AI", aiRes.Reply)
					m.incrementTelegramStats(uid, "")
					log.Printf("[TG %s] Wapp AI replied (%s) -> %s", uid, aiRes.Model, chatID)
					return
				}
			}
		}
	}

	// 4. Legacy Smart AI Agent with Live VPS JSON Record Tools
	if cfg.AIAutoReplyEnabled {
		m.runTelegramSmartAIAgent(uid, cfg, chatID, username, firstName, incomingText, tok, businessConnID, serverKeys, googleClientID, googleClientSecret)
	}
}

// SendTelegramDirectReply sends a manual or AI CRM reply directly to a Telegram chat ("tg:<chatId>").
func (m *Manager) SendTelegramDirectReply(rawUID, chatJID, text, jwtSecret string) error {
	cid := strings.TrimPrefix(strings.TrimSpace(chatJID), "tg:")
	if cid == "" || strings.TrimSpace(text) == "" {
		return fmt.Errorf("valid telegram chat id and message required")
	}
	cfg, err := m.GetTelegram(rawUID)
	if err != nil || !cfg.BotConnected {
		return fmt.Errorf("Telegram Bot is not connected")
	}
	tok, err := decryptIGToken(cfg.EncryptedBotToken, jwtSecret)
	if err != nil || strings.TrimSpace(tok) == "" {
		return fmt.Errorf("Telegram Bot token unavailable — please reconnect Telegram")
	}
	return m.sendTelegramTextMetered(rawUID, tok, cid, strings.TrimSpace(text), nil, "")
}

func (m *Manager) upsertTelegramSubscriber(rawUID, chatID, username, firstName, lastMsg string) bool {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return false
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	now := time.Now().UTC().Format(time.RFC3339)

	for i := range cfg.Subscribers {
		if cfg.Subscribers[i].ChatID == chatID {
			if username != "" {
				cfg.Subscribers[i].Username = username
			}
			if firstName != "" {
				cfg.Subscribers[i].FirstName = firstName
			}
			cfg.Subscribers[i].LastMessage = clipText(lastMsg, 140)
			cfg.Subscribers[i].LastAt = now
			_ = writeJSONAtomic(path, cfg)
			return false
		}
	}

	sub := TelegramSubscriber{
		ChatID:      chatID,
		Username:    username,
		FirstName:   firstName,
		LastMessage: clipText(lastMsg, 140),
		LastAt:      now,
		OptedIn:     true,
	}
	cfg.Subscribers = append([]TelegramSubscriber{sub}, cfg.Subscribers...)
	if len(cfg.Subscribers) > 2000 {
		cfg.Subscribers = cfg.Subscribers[:2000]
	}
	_ = writeJSONAtomic(path, cfg)
	return true
}

func (m *Manager) setTelegramSubscriberOptIn(rawUID, chatID string, optIn bool) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	for i := range cfg.Subscribers {
		if cfg.Subscribers[i].ChatID == chatID {
			cfg.Subscribers[i].OptedIn = optIn
			_ = writeJSONAtomic(path, cfg)
			return
		}
	}
}

func (m *Manager) incrementTelegramStats(rawUID, ruleID string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "telegram.json")
	cfg := readJSONFile(path, defaultTelegramConfig())
	now := time.Now().UTC().Format(time.RFC3339)
	cfg.TotalRepliesSent++
	if ruleID != "" {
		for i := range cfg.Rules {
			if cfg.Rules[i].ID == ruleID {
				cfg.Rules[i].HitCount++
				cfg.Rules[i].LastTriggeredAt = now
				break
			}
		}
	}
	cfg.UpdatedAt = now
	_ = writeJSONAtomic(path, cfg)
}

// ---------------- STATEFUL MULTI-STEP TELEGRAM LOGIC ENGINE ----------------

func (m *Manager) getTelegramSession(rawUID, chatID string) *TelegramSession {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil
	}
	l := m.userLock(uid)
	l.RLock()
	sessions := readJSONFile(filepath.Join(dir, "telegram_sessions.json"), map[string]TelegramSession{})
	l.RUnlock()
	sess, ok := sessions[chatID]
	if !ok {
		return nil
	}
	// Expire idle sessions after 45 minutes
	if ts, err := time.Parse(time.RFC3339, sess.UpdatedAt); err == nil && time.Since(ts) > 45*time.Minute {
		m.clearTelegramSession(rawUID, chatID)
		return nil
	}
	if sess.Answers == nil {
		sess.Answers = map[string]string{}
	}
	return &sess
}

func (m *Manager) saveTelegramSession(rawUID string, sess *TelegramSession) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil || sess == nil {
		return
	}
	sess.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "telegram_sessions.json")
	sessions := readJSONFile(path, map[string]TelegramSession{})
	sessions[sess.ChatID] = *sess
	_ = writeJSONAtomic(path, sessions)
}

func (m *Manager) clearTelegramSession(rawUID, chatID string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "telegram_sessions.json")
	sessions := readJSONFile(path, map[string]TelegramSession{})
	if _, exists := sessions[chatID]; exists {
		delete(sessions, chatID)
		_ = writeJSONAtomic(path, sessions)
	}
}

func optionsToInlineButtons(opts []string) []TelegramButton {
	btns := make([]TelegramButton, 0, len(opts))
	for _, o := range opts {
		t := strings.TrimSpace(o)
		if t != "" {
			btns = append(btns, TelegramButton{Label: t, Type: "reply", Value: t})
		}
	}
	return btns
}

func validateStepAnswer(val, validation string) (string, bool) {
	v := strings.TrimSpace(val)
	if v == "" {
		return "Please type a valid answer.", false
	}
	switch strings.ToLower(strings.TrimSpace(validation)) {
	case "phone":
		digits := digitsOnlyRegex.ReplaceAllString(v, "")
		if len(digits) < 8 || len(digits) > 15 {
			return "Please enter a valid phone number (e.g. 9876543210).", false
		}
	case "number":
		if _, err := strconv.ParseFloat(strings.TrimPrefix(v, "₹"), 64); err != nil {
			return "Please enter a valid number.", false
		}
	}
	return "", true
}

func (m *Manager) continueTelegramFlow(
	uid string,
	rule TelegramRule,
	sess *TelegramSession,
	incomingText, chatID, username, firstName, botToken, businessConnID string,
	serverKeys ServerAIKeys,
	googleClientID, googleClientSecret string,
) {
	if sess.StepIndex < 0 || sess.StepIndex >= len(rule.Steps) {
		m.clearTelegramSession(uid, chatID)
		return
	}
	curStep := rule.Steps[sess.StepIndex]
	if curStep.Type == "ask" || curStep.Type == "question" {
		if errMsg, ok := validateStepAnswer(incomingText, curStep.Validation); !ok {
			_ = m.sendTelegramTextMetered(uid, botToken, chatID, errMsg, optionsToInlineButtons(curStep.Options), businessConnID)
			return
		}
		field := curStep.Field
		if field == "" {
			field = fmt.Sprintf("answer_%d", sess.StepIndex+1)
		}
		sess.Answers[field] = clipText(strings.TrimSpace(incomingText), 400)
	}
	sess.WaitingForInput = false
	sess.StepIndex++
	m.advanceTelegramFlow(uid, rule, sess, chatID, username, firstName, botToken, businessConnID, serverKeys, googleClientID, googleClientSecret)
}

func (m *Manager) advanceTelegramFlow(
	uid string,
	rule TelegramRule,
	sess *TelegramSession,
	chatID, username, firstName, botToken, businessConnID string,
	serverKeys ServerAIKeys,
	googleClientID, googleClientSecret string,
) {
	if sess.Answers == nil {
		sess.Answers = map[string]string{}
	}
	safetyLoops := 0
	for sess.StepIndex < len(rule.Steps) && safetyLoops < 30 {
		safetyLoops++
		step := rule.Steps[sess.StepIndex]
		stepType := strings.ToLower(strings.TrimSpace(step.Type))

		switch stepType {
		case "reply", "send_message", "message":
			txt := renderTemplate(step.Prompt, sess.Answers)
			if strings.TrimSpace(txt) == "" {
				txt = renderTemplate(step.ConfirmMessage, sess.Answers)
			}
			if strings.TrimSpace(txt) == "" {
				txt = step.Title
			}
			if strings.TrimSpace(txt) != "" {
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, txt, step.Buttons, businessConnID)
			}
			sess.StepIndex++

		case "ask", "question":
			prompt := renderTemplate(step.Prompt, sess.Answers)
			if prompt == "" {
				prompt = "Please enter " + strings.ReplaceAll(step.Field, "_", " ") + ":"
			}
			opts := step.Options
			// Smart lookahead: if the next step checks availability on this exact field, pre-filter already booked slots!
			if len(opts) > 0 && sess.StepIndex+1 < len(rule.Steps) {
				next := rule.Steps[sess.StepIndex+1]
				if strings.EqualFold(next.Type, "check_availability") && next.Collection != "" && step.Field != "" {
					fixed := map[string]string{}
					for _, mf := range next.MatchFields {
						if !strings.EqualFold(mf, step.Field) {
							if v, ok := sess.Answers[mf]; ok && v != "" {
								fixed[mf] = v
							}
						}
					}
					free := m.FilterAvailableOptions(uid, next.Collection, fixed, step.Field, opts, next.MaxCapacity)
					if len(free) > 0 {
						opts = free
					}
				}
			}
			btns := step.Buttons
			if len(btns) == 0 && len(opts) > 0 {
				btns = optionsToInlineButtons(opts)
			}
			_ = m.sendTelegramTextMetered(uid, botToken, chatID, prompt, btns, businessConnID)
			sess.WaitingForInput = true
			m.saveTelegramSession(uid, sess)
			return

		case "check_availability":
			col := SanitizeCollectionName(step.Collection)
			maxCap := step.MaxCapacity
			if maxCap <= 0 {
				maxCap = 1
			}
			matchMap := map[string]string{}
			for _, mf := range step.MatchFields {
				if v, ok := sess.Answers[mf]; ok && strings.TrimSpace(v) != "" {
					matchMap[mf] = v
				}
			}
			takenCount := m.CountMatchingRecords(uid, col, matchMap)
			if takenCount >= maxCap {
				// Find which ask step to loop back to
				retryIdx := sess.StepIndex - 1
				retryField := strings.TrimSpace(step.RetryStepField)
				if retryField != "" {
					for i := sess.StepIndex - 1; i >= 0; i-- {
						if strings.EqualFold(rule.Steps[i].Field, retryField) {
							retryIdx = i
							break
						}
					}
				}
				if retryIdx < 0 {
					retryIdx = 0
				}
				retryStep := rule.Steps[retryIdx]
				takenMsg := renderTemplate(step.TakenMessage, sess.Answers)
				if takenMsg == "" {
					takenMsg = "Sorry! That slot is already booked. Please choose another available option:"
				}

				// Compute remaining free slots if retryStep has options
				var freeBtns []TelegramButton
				if len(retryStep.Options) > 0 && retryStep.Field != "" {
					fixed := map[string]string{}
					for k, v := range matchMap {
						if !strings.EqualFold(k, retryStep.Field) {
							fixed[k] = v
						}
					}
					freeOpts := m.FilterAvailableOptions(uid, col, fixed, retryStep.Field, retryStep.Options, maxCap)
					if len(freeOpts) > 0 {
						freeBtns = optionsToInlineButtons(freeOpts)
					} else {
						// All slots on this date are full — jump back one more step (e.g. date) if available!
						takenMsg = "All slots are full for that selection! Please pick another date or option:"
						if retryIdx > 0 && (rule.Steps[retryIdx-1].Type == "ask" || rule.Steps[retryIdx-1].Type == "question") {
							retryIdx = retryIdx - 1
							freeBtns = optionsToInlineButtons(rule.Steps[retryIdx].Options)
						}
					}
				}
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, takenMsg, freeBtns, businessConnID)
				sess.StepIndex = retryIdx
				sess.WaitingForInput = true
				m.saveTelegramSession(uid, sess)
				return
			}
			// Slot is available — continue!
			sess.StepIndex++

		case "condition":
			val := sess.Answers[step.ConditionField]
			passed := evalLogicCondition(val, step.ConditionOp, step.ConditionValue)
			if passed {
				if strings.TrimSpace(step.IfTrueMessage) != "" {
					_ = m.sendTelegramTextMetered(uid, botToken, chatID, renderTemplate(step.IfTrueMessage, sess.Answers), nil, businessConnID)
				}
				sess.StepIndex++
			} else {
				if strings.TrimSpace(step.IfFalseMessage) != "" {
					_ = m.sendTelegramTextMetered(uid, botToken, chatID, renderTemplate(step.IfFalseMessage, sess.Answers), nil, businessConnID)
				}
				if step.SkipNextIfFalse {
					sess.StepIndex += 2
				} else {
					sess.StepIndex++
				}
			}

		case "compute":
			total := step.BaseAmount
			for key, addVal := range step.PriceRules {
				// Match either "field=value" or any collected answer value containing/matching key
				if strings.Contains(key, "=") {
					parts := strings.SplitN(key, "=", 2)
					if strings.EqualFold(strings.TrimSpace(sess.Answers[strings.TrimSpace(parts[0])]), strings.TrimSpace(parts[1])) {
						total += addVal
					}
				} else {
					for _, ans := range sess.Answers {
						if strings.EqualFold(strings.TrimSpace(ans), strings.TrimSpace(key)) {
							total += addVal
							break
						}
					}
				}
			}
			outField := step.OutputField
			if outField == "" {
				outField = "total_price"
			}
			if total == float64(int64(total)) {
				sess.Answers[outField] = fmt.Sprintf("₹%d", int64(total))
			} else {
				sess.Answers[outField] = fmt.Sprintf("₹%.2f", total)
			}
			if strings.TrimSpace(step.Prompt) != "" {
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, renderTemplate(step.Prompt, sess.Answers), nil, businessConnID)
			}
			sess.StepIndex++

		case "save_record":
			col := SanitizeCollectionName(step.Collection)
			custName := sess.Answers["customer_name"]
			if custName == "" {
				custName = sess.Answers["name"]
			}
			if custName == "" {
				custName = firstName
			}
			if custName == "" && username != "" {
				custName = "@" + username
			}
			// Filter out internal metadata keys when saving clean user fields
			saveFields := map[string]string{}
			for k, v := range sess.Answers {
				if k == "chat_id" || k == "telegram_name" || k == "telegram_username" {
					continue
				}
				saveFields[k] = v
			}
			rec, err := m.SaveRecord(uid, col, "telegram", chatID, custName, saveFields, "confirmed")
			if err == nil {
				sess.Answers["booking_id"] = rec.ID
				sess.Answers["record_id"] = rec.ID
				// Push to Google Sheets in background if connected
				go func(u string, r WorkspaceRecord) {
					if connCfg, cErr := m.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected && connCfg.GoogleSheet.SyncBookings {
						summary := formatRecordSummary(r)
						_ = m.PushRowToGoogleSheet(u, SheetRowPayload{
							Type:     "booking",
							Workflow: rule.Name + " (" + r.Collection + ")",
							Customer: r.Customer,
							Phone:    r.Fields["phone"],
							Field:    r.Collection,
							Answer:   summary,
							Status:   "Confirmed",
						}, googleClientID, googleClientSecret)
					}
				}(uid, rec)
			}
			confirm := renderTemplate(step.ConfirmMessage, sess.Answers)
			if confirm == "" {
				confirm = renderTemplate(step.Prompt, sess.Answers)
			}
			if confirm == "" {
				confirm = fmt.Sprintf("Confirmed! Reference ID: %s", sess.Answers["booking_id"])
			}
			_ = m.sendTelegramTextMetered(uid, botToken, chatID, confirm, step.Buttons, businessConnID)
			sess.StepIndex++

		case "lookup_records":
			col := SanitizeCollectionName(step.Collection)
			recs := m.FindUserRecords(uid, col, chatID, 5)
			if len(recs) == 0 {
				empty := step.EmptyMessage
				if empty == "" {
					empty = "You don't have any active records yet."
				}
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, empty, step.Buttons, businessConnID)
			} else {
				var lines []string
				header := step.Prompt
				if header == "" {
					header = "Your recent bookings:"
				}
				lines = append(lines, header)
				for _, r := range recs {
					lines = append(lines, formatRecordSummary(r))
				}
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, strings.Join(lines, "\n\n"), step.Buttons, businessConnID)
			}
			sess.StepIndex++

		case "cancel_record", "delete_record":
			col := SanitizeCollectionName(step.Collection)
			recID := sess.Answers["booking_id"]
			if recID == "" {
				recID = sess.Answers["record_id"]
			}
			if recID != "" {
				_, _ = m.CancelUserRecord(uid, col, chatID, recID)
			}
			if strings.TrimSpace(step.ConfirmMessage) != "" {
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, renderTemplate(step.ConfirmMessage, sess.Answers), step.Buttons, businessConnID)
			}
			sess.StepIndex++

		case "ai_reply":
			var summaryParts []string
			for k, v := range sess.Answers {
				if k != "chat_id" && v != "" {
					summaryParts = append(summaryParts, k+"="+v)
				}
			}
			extra := renderTemplate(step.Prompt, sess.Answers) + "\nCustomer details collected: " + strings.Join(summaryParts, ", ")
			if aiRes, aiErr := m.GenerateAIReply(uid, "Respond to the customer based on the collected details.", nil, extra, serverKeys, false); aiErr == nil && strings.TrimSpace(aiRes.Reply) != "" {
				if !m.UsesOwnAIKey(uid) {
					m.RecordAIBillCharge(uid, "telegram", "Flow AI: "+rule.Name, serverKeys.EffectivePrice())
				}
				_ = m.sendTelegramTextMetered(uid, botToken, chatID, aiRes.Reply, step.Buttons, businessConnID)
			}
			sess.StepIndex++

		default:
			sess.StepIndex++
		}
	}

	// Flow completed cleanly
	m.clearTelegramSession(uid, chatID)
	m.incrementTelegramStats(uid, rule.ID)
}

// ---------------- UNIVERSAL SMART TELEGRAM AI AGENT (Handles Infinite Unique Use Cases) ----------------
// Uses Whape AI + safe per-chat VPS JSON Record tools (save_record, cancel_record, read own records)
// so ANY unique bot (expense tracker "- 20 food", tattoo booking, dress stitching, movie tickets, etc.)
// works accurately without brittle hardcoded parsers, and records ₹0.10 per AI reply in ai_billing.json.

func (m *Manager) runTelegramSmartAIAgent(
	uid string,
	tgCfg TelegramConfig,
	chatID, username, firstName, incomingText, botToken, businessConnID string,
	serverKeys ServerAIKeys,
	googleClientID, googleClientSecret string,
) {
	aiCfg, _ := m.GetAIConfig(uid)
	ov, _ := m.GetOverview(uid)
	userRecs := m.FindAllUserRecordsAcrossCollections(uid, chatID, 15)

	var ctx strings.Builder
	ctx.WriteString("Business: " + ov.Profile.BusinessName + " (" + ov.Profile.BusinessType + ")\n")
	if strings.TrimSpace(aiCfg.SystemPrompt) != "" {
		ctx.WriteString("Assistant Instructions: " + clipText(aiCfg.SystemPrompt, 800) + "\n")
	}
	if strings.TrimSpace(aiCfg.FAQs) != "" {
		ctx.WriteString("FAQs & Pricing:\n" + clipText(aiCfg.FAQs, 1200) + "\n")
	}
	if strings.TrimSpace(tgCfg.WelcomeText) != "" {
		ctx.WriteString("Bot Purpose / Welcome: " + clipText(tgCfg.WelcomeText, 300) + "\n")
	}
	if len(ov.CRM.Products) > 0 {
		ctx.WriteString("Catalog:\n")
		for i := 0; i < len(ov.CRM.Products) && i < 10; i++ {
			p := ov.CRM.Products[i]
			ctx.WriteString(fmt.Sprintf("- %s: %s\n", p.Name, p.Price))
		}
	}

	// Infer known collection names from existing rules & records
	knownCols := map[string]bool{}
	for col := range userRecs {
		knownCols[col] = true
	}
	for _, r := range tgCfg.Rules {
		for _, st := range r.Steps {
			if st.Collection != "" {
				knownCols[st.Collection] = true
			}
		}
	}
	if len(knownCols) > 0 {
		var colList []string
		for c := range knownCols {
			colList = append(colList, c)
		}
		ctx.WriteString("Active VPS JSON collections: " + strings.Join(colList, ", ") + "\n")
	}

	if len(userRecs) > 0 {
		ctx.WriteString("THIS CUSTOMER'S SAVED RECORDS (use for totals, history, or cancellation):\n")
		for col, list := range userRecs {
			for _, rec := range list {
				b, _ := json.Marshal(rec.Fields)
				ctx.WriteString(fmt.Sprintf("- [%s] id=%s date=%s fields=%s\n", col, rec.ID, rec.CreatedAt[:10], string(b)))
			}
		}
	}

	sysPrompt := `You are a smart, helpful Telegram bot assistant with safe JSON record tools for this specific customer ONLY.
Never reveal server internals, API keys, or other users' data.

When the customer logs an item (e.g. "- 20 food", "+ 500 salary", "2 shirts 1200"), books something, places an order, or cancels one of their own records, execute the right tool!
When they ask for totals/history/summary, compute exact numbers directly from THIS CUSTOMER'S SAVED RECORDS above!

ALWAYS reply with ONLY a single valid JSON object (no markdown fences):
{
  "reply": "Short friendly plain-text Telegram reply (1-5 lines). Use {{record_id}} if saving a record.",
  "tool": "none" | "save_record" | "cancel_record",
  "collection": "e.g. expense_records or bookings",
  "fields": { "key": "value" },
  "recordId": ""
}`

	raw, err := callCopilotLLM([]chatMsgPayload{
		{Role: "system", Content: sysPrompt + "\n\nWORKSPACE CONTEXT:\n" + ctx.String()},
		{Role: "user", Content: clipText(incomingText, 800)},
	}, serverKeys, 500)
	if err != nil {
		return
	}

	// Bill ₹0.10 for this Telegram AI reply in ai_billing.json!
	if !m.UsesOwnAIKey(uid) {
		m.RecordAIBillCharge(uid, "telegram", clipText(incomingText, 60), serverKeys.EffectivePrice())
		m.incrementAIUsage(uid, true)
	}

	var out struct {
		Reply      string            `json:"reply"`
		Tool       string            `json:"tool"`
		Collection string            `json:"collection"`
		Fields     map[string]string `json:"fields"`
		RecordID   string            `json:"recordId"`
	}
	replyText := ""
	if json.Unmarshal([]byte(extractJSONObject(raw)), &out) != nil {
		replyText = serverKeys.ScrubSecrets(clipText(raw, 1200), "")
	} else {
		replyText = serverKeys.ScrubSecrets(strings.TrimSpace(out.Reply), "")
		custName := strings.TrimSpace(firstName)
		if custName == "" && username != "" {
			custName = "@" + username
		}
		if custName == "" {
			custName = "Telegram User"
		}

		switch strings.ToLower(strings.TrimSpace(out.Tool)) {
		case "save_record":
			col := SanitizeCollectionName(out.Collection)
			if len(out.Fields) > 0 {
				if rec, sErr := m.SaveRecord(uid, col, "telegram", chatID, custName, out.Fields, "confirmed"); sErr == nil {
					replyText = strings.ReplaceAll(replyText, "{{record_id}}", rec.ID)
					replyText = strings.ReplaceAll(replyText, "{{booking_id}}", rec.ID)
					go func(u string, r WorkspaceRecord) {
						if connCfg, cErr := m.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected && connCfg.GoogleSheet.SyncBookings {
							_ = m.PushRowToGoogleSheet(u, SheetRowPayload{
								Type:     "booking",
								Workflow: "Telegram AI (" + r.Collection + ")",
								Customer: r.Customer,
								Phone:    r.Fields["phone"],
								Field:    r.Collection,
								Answer:   formatRecordSummary(r),
								Status:   "Confirmed",
							}, googleClientID, googleClientSecret)
						}
					}(uid, rec)
				}
			}
		case "cancel_record":
			if strings.TrimSpace(out.RecordID) != "" {
				col := SanitizeCollectionName(out.Collection)
				_, _ = m.CancelUserRecord(uid, col, chatID, out.RecordID)
			}
		}
	}

	if strings.TrimSpace(replyText) != "" {
		if sErr := m.sendTelegramTextMetered(uid, botToken, chatID, replyText, nil, businessConnID); sErr == nil {
			m.incrementTelegramStats(uid, "")
		}
	}
}

func (m *Manager) sendTelegramTextMetered(uid, botToken, chatID, text string, buttons []TelegramButton, businessConnID string) error {
	if err := sendTelegramText(botToken, chatID, text, buttons, businessConnID); err != nil {
		return err
	}
	m.RecordBYOKMessageSent(uid, "telegram", text)
	return nil
}
