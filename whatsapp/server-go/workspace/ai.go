package workspace

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"time"
)

// ServerAIKeys holds optional server-managed low-cost provider keys from .env.
type ServerAIKeys struct {
	DefaultProvider string
	GroqKey         string
	GeminiKey       string
	OpenAIKey       string
	DeepSeekKey     string
	OpenRouterKey   string
}

type AIConfig struct {
	Enabled          bool     `json:"enabled"`          // Fallback AI when no automation matches
	Provider         string   `json:"provider"`         // "groq" | "gemini" | "openai" | "deepseek" | "openrouter"
	Model            string   `json:"model"`            // Provider model ID
	APIKey           string   `json:"apiKey,omitempty"` // Stored with 0600 on disk; stripped in SafeView()
	SystemPrompt     string   `json:"systemPrompt"`
	FAQs             string   `json:"faqs"`
	IncludeCatalog   bool     `json:"includeCatalog"`
	HandoverKeywords []string `json:"handoverKeywords"`
	HandoverMessage  string   `json:"handoverMessage"`
	MaxDailyReplies  int      `json:"maxDailyReplies"`
	UsedToday        int      `json:"usedToday"`
	UsageDate        string   `json:"usageDate"`
	TotalReplies     int      `json:"totalReplies"`
	UpdatedAt        string   `json:"updatedAt"`
}

type SafeAIConfig struct {
	Enabled          bool     `json:"enabled"`
	Provider         string   `json:"provider"`
	Model            string   `json:"model"`
	HasCustomKey     bool     `json:"hasCustomKey"`
	KeyMask          string   `json:"keyMask,omitempty"`
	ManagedAvailable bool     `json:"managedAvailable"`
	ManagedProviders []string `json:"managedProviders"`
	SystemPrompt     string   `json:"systemPrompt"`
	FAQs             string   `json:"faqs"`
	IncludeCatalog   bool     `json:"includeCatalog"`
	HandoverKeywords []string `json:"handoverKeywords"`
	HandoverMessage  string   `json:"handoverMessage"`
	MaxDailyReplies  int      `json:"maxDailyReplies"`
	UsedToday        int      `json:"usedToday"`
	TotalReplies     int      `json:"totalReplies"`
	UpdatedAt        string   `json:"updatedAt"`
}

type AIResult struct {
	Reply      string `json:"reply"`
	Provider   string `json:"provider"`
	Model      string `json:"model"`
	DurationMs int64  `json:"durationMs"`
	Handover   bool   `json:"handover"`
}

func defaultAIConfig() AIConfig {
	return AIConfig{
		Enabled:          false,
		Provider:         "groq",
		Model:            "llama-3.1-8b-instant",
		SystemPrompt:     "You are a helpful, concise WhatsApp assistant for our business. Reply in 1 to 3 short sentences. Match the customer's language (English, Hinglish, Manglish, Hindi, or Malayalam). Never invent prices or policies not provided.",
		FAQs:             "",
		IncludeCatalog:   true,
		HandoverKeywords: []string{"human", "agent", "call me", "talk to someone", "manager"},
		HandoverMessage:  "Sure! I have paused auto-replies and alerted our team. A person will reply to you shortly.",
		MaxDailyReplies:  150,
		UsageDate:        time.Now().UTC().Format("2006-01-02"),
		UpdatedAt:        time.Now().UTC().Format(time.RFC3339),
	}
}

func providerEndpointAndDefaultModel(provider string) (string, string) {
	switch strings.ToLower(strings.TrimSpace(provider)) {
	case "gemini":
		return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-2.5-flash-lite"
	case "openai":
		return "https://api.openai.com/v1/chat/completions", "gpt-4.1-nano"
	case "deepseek":
		return "https://api.deepseek.com/chat/completions", "deepseek-chat"
	case "openrouter":
		return "https://openrouter.ai/api/v1/chat/completions", "meta-llama/llama-3.1-8b-instruct:free"
	default: // groq
		return "https://api.groq.com/openai/v1/chat/completions", "llama-3.1-8b-instant"
	}
}

func maskSecretKey(raw string) string {
	s := strings.TrimSpace(raw)
	if s == "" {
		return ""
	}
	if len(s) <= 8 {
		return "••••" + s[len(s)-2:]
	}
	return s[:4] + "••••••••" + s[len(s)-4:]
}

func (k ServerAIKeys) ManagedList() []string {
	var out []string
	if k.GroqKey != "" {
		out = append(out, "groq")
	}
	if k.GeminiKey != "" {
		out = append(out, "gemini")
	}
	if k.OpenAIKey != "" {
		out = append(out, "openai")
	}
	if k.DeepSeekKey != "" {
		out = append(out, "deepseek")
	}
	if k.OpenRouterKey != "" {
		out = append(out, "openrouter")
	}
	return out
}

func (k ServerAIKeys) KeyFor(provider string) string {
	switch strings.ToLower(strings.TrimSpace(provider)) {
	case "groq":
		return k.GroqKey
	case "gemini":
		return k.GeminiKey
	case "openai":
		return k.OpenAIKey
	case "deepseek":
		return k.DeepSeekKey
	case "openrouter":
		return k.OpenRouterKey
	default:
		return ""
	}
}

func (m *Manager) GetAIConfig(rawUID string) (AIConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultAIConfig(), err
	}
	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "ai.json"), defaultAIConfig())
	l.RUnlock()

	if cfg.Provider == "" {
		cfg.Provider = "groq"
	}
	if cfg.Model == "" {
		_, defModel := providerEndpointAndDefaultModel(cfg.Provider)
		cfg.Model = defModel
	}
	if cfg.MaxDailyReplies <= 0 {
		cfg.MaxDailyReplies = 150
	}
	today := time.Now().UTC().Format("2006-01-02")
	if cfg.UsageDate != today {
		cfg.UsedToday = 0
		cfg.UsageDate = today
	}
	if len(cfg.HandoverKeywords) == 0 {
		cfg.HandoverKeywords = defaultAIConfig().HandoverKeywords
	}
	return cfg, nil
}

func (m *Manager) GetSafeAIConfig(rawUID string, serverKeys ServerAIKeys) (SafeAIConfig, error) {
	cfg, err := m.GetAIConfig(rawUID)
	if err != nil {
		return SafeAIConfig{}, err
	}
	managed := serverKeys.ManagedList()
	return SafeAIConfig{
		Enabled:          cfg.Enabled,
		Provider:         cfg.Provider,
		Model:            cfg.Model,
		HasCustomKey:     strings.TrimSpace(cfg.APIKey) != "",
		KeyMask:          maskSecretKey(cfg.APIKey),
		ManagedAvailable: len(managed) > 0,
		ManagedProviders: managed,
		SystemPrompt:     cfg.SystemPrompt,
		FAQs:             cfg.FAQs,
		IncludeCatalog:   cfg.IncludeCatalog,
		HandoverKeywords: cfg.HandoverKeywords,
		HandoverMessage:  cfg.HandoverMessage,
		MaxDailyReplies:  cfg.MaxDailyReplies,
		UsedToday:        cfg.UsedToday,
		TotalReplies:     cfg.TotalReplies,
		UpdatedAt:        cfg.UpdatedAt,
	}, nil
}

type AIConfigUpdate struct {
	Enabled          bool     `json:"enabled"`
	Provider         string   `json:"provider"`
	Model            string   `json:"model"`
	APIKey           string   `json:"apiKey"`
	ClearKey         bool     `json:"clearKey"`
	SystemPrompt     string   `json:"systemPrompt"`
	FAQs             string   `json:"faqs"`
	IncludeCatalog   bool     `json:"includeCatalog"`
	HandoverKeywords []string `json:"handoverKeywords"`
	HandoverMessage  string   `json:"handoverMessage"`
	MaxDailyReplies  int      `json:"maxDailyReplies"`
}

func (m *Manager) SaveAIConfig(rawUID string, upd AIConfigUpdate, serverKeys ServerAIKeys) (SafeAIConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return SafeAIConfig{}, err
	}
	l := m.userLock(uid)
	l.Lock()

	path := filepath.Join(dir, "ai.json")
	cur := readJSONFile(path, defaultAIConfig())

	prov := strings.ToLower(strings.TrimSpace(upd.Provider))
	switch prov {
	case "groq", "gemini", "openai", "deepseek", "openrouter":
	default:
		prov = "groq"
	}
	_, defModel := providerEndpointAndDefaultModel(prov)
	model := clipText(upd.Model, 100)
	if model == "" {
		model = defModel
	}

	cur.Enabled = upd.Enabled
	cur.Provider = prov
	cur.Model = model
	if upd.ClearKey {
		cur.APIKey = ""
	} else if trimmedKey := clipText(upd.APIKey, 240); trimmedKey != "" {
		cur.APIKey = trimmedKey
	}
	cur.SystemPrompt = clipText(upd.SystemPrompt, 1500)
	if cur.SystemPrompt == "" {
		cur.SystemPrompt = defaultAIConfig().SystemPrompt
	}
	cur.FAQs = clipText(upd.FAQs, 3000)
	cur.IncludeCatalog = upd.IncludeCatalog
	cur.HandoverMessage = clipText(upd.HandoverMessage, 500)
	if cur.HandoverMessage == "" {
		cur.HandoverMessage = defaultAIConfig().HandoverMessage
	}

	cleanedHW := make([]string, 0, len(upd.HandoverKeywords))
	for _, kw := range upd.HandoverKeywords {
		if len(cleanedHW) >= 15 {
			break
		}
		if t := clipText(strings.ToLower(kw), 40); t != "" {
			cleanedHW = append(cleanedHW, t)
		}
	}
	if len(cleanedHW) > 0 {
		cur.HandoverKeywords = cleanedHW
	}

	if upd.MaxDailyReplies > 0 {
		if upd.MaxDailyReplies > 5000 {
			upd.MaxDailyReplies = 5000
		}
		cur.MaxDailyReplies = upd.MaxDailyReplies
	}
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	saveErr := writeJSONAtomic(path, cur)
	l.Unlock()
	if saveErr != nil {
		return SafeAIConfig{}, saveErr
	}
	return m.GetSafeAIConfig(rawUID, serverKeys)
}

func (m *Manager) incrementAIUsage(rawUID string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "ai.json")
	cfg := readJSONFile(path, defaultAIConfig())
	today := time.Now().UTC().Format("2006-01-02")
	if cfg.UsageDate != today {
		cfg.UsedToday = 0
		cfg.UsageDate = today
	}
	cfg.UsedToday++
	cfg.TotalReplies++
	_ = writeJSONAtomic(path, cfg)
}

func isHandoverRequest(text string, keywords []string) bool {
	lower := strings.ToLower(strings.TrimSpace(text))
	if lower == "" {
		return false
	}
	for _, kw := range keywords {
		k := strings.ToLower(strings.TrimSpace(kw))
		if k != "" && strings.Contains(lower, k) {
			return true
		}
	}
	return false
}

// GenerateAIReply calls the configured low-cost OpenAI-compatible provider (Groq, Gemini Flash-Lite, OpenAI, DeepSeek, or OpenRouter)
// using a strict token diet (short prompt + FAQs + top catalog items + last 4 chat messages, max_tokens=180).
func (m *Manager) GenerateAIReply(
	rawUID string,
	customerMsg string,
	recentHistory []ChatMessage,
	extraStepPrompt string,
	serverKeys ServerAIKeys,
	countUsage bool,
) (AIResult, error) {
	started := time.Now()
	cfg, err := m.GetAIConfig(rawUID)
	if err != nil {
		return AIResult{}, err
	}

	// Check human handover keywords before spending any AI tokens (₹0)
	if isHandoverRequest(customerMsg, cfg.HandoverKeywords) {
		return AIResult{
			Reply:      cfg.HandoverMessage,
			Provider:   cfg.Provider,
			Model:      cfg.Model,
			DurationMs: time.Since(started).Milliseconds(),
			Handover:   true,
		}, nil
	}

	// Enforce per-user daily AI cap when using managed or capped mode
	if countUsage && cfg.MaxDailyReplies > 0 && cfg.UsedToday >= cfg.MaxDailyReplies {
		return AIResult{}, fmt.Errorf("daily AI reply cap (%d) reached", cfg.MaxDailyReplies)
	}

	provider := cfg.Provider
	model := cfg.Model
	apiKey := strings.TrimSpace(cfg.APIKey)

	// If no BYOK key, pick matching server-managed low-cost key (or fallback to any configured managed provider)
	if apiKey == "" {
		apiKey = serverKeys.KeyFor(provider)
		if apiKey == "" {
			for _, candidate := range []string{serverKeys.DefaultProvider, "groq", "gemini", "openai", "deepseek", "openrouter"} {
				if k := serverKeys.KeyFor(candidate); k != "" {
					provider = candidate
					_, model = providerEndpointAndDefaultModel(candidate)
					apiKey = k
					break
				}
			}
		}
	}

	if apiKey == "" {
		return AIResult{}, fmt.Errorf("No AI API key configured yet. Paste your free Groq or Gemini key in AI Replies settings.")
	}

	endpoint, defModel := providerEndpointAndDefaultModel(provider)
	if model == "" {
		model = defModel
	}

	// Assemble strict-token-diet system prompt
	ov, _ := m.GetOverview(rawUID)
	var sys strings.Builder
	sys.WriteString("Business: " + ov.Profile.BusinessName + " (" + ov.Profile.BusinessType + ").\n")
	sys.WriteString(cfg.SystemPrompt + "\n")
	if strings.TrimSpace(extraStepPrompt) != "" {
		sys.WriteString("Workflow instruction: " + clipText(extraStepPrompt, 600) + "\n")
	}
	if strings.TrimSpace(cfg.FAQs) != "" {
		sys.WriteString("FAQs & Policies:\n" + clipText(cfg.FAQs, 1800) + "\n")
	}
	if cfg.IncludeCatalog && len(ov.CRM.Products) > 0 {
		sys.WriteString("Product Catalog:\n")
		limit := len(ov.CRM.Products)
		if limit > 10 {
			limit = 10
		}
		for i := 0; i < limit; i++ {
			p := ov.CRM.Products[i]
			stock := "in stock"
			if !p.InStock {
				stock = "out of stock"
			}
			sys.WriteString(fmt.Sprintf("- %s: %s (%s)", p.Name, p.Price, stock))
			if p.Description != "" {
				sys.WriteString(" — " + clipText(p.Description, 90))
			}
			sys.WriteString("\n")
		}
	}
	sys.WriteString("Keep reply brief (1-3 short WhatsApp lines), friendly, accurate, and plain text. If you cannot answer or customer needs human help, tell them our team will assist.")

	type chatMsg struct {
		Role    string `json:"role"`
		Content string `json:"content"`
	}
	messages := []chatMsg{{Role: "system", Content: sys.String()}}

	// Include only the last 4 messages for ultra-low input token cost
	if len(recentHistory) > 0 {
		start := 0
		if len(recentHistory) > 4 {
			start = len(recentHistory) - 4
		}
		for _, h := range recentHistory[start:] {
			role := "user"
			if h.Direction != "in" {
				role = "assistant"
			}
			txt := clipText(h.Text, 300)
			if txt != "" {
				messages = append(messages, chatMsg{Role: role, Content: txt})
			}
		}
	}
	messages = append(messages, chatMsg{Role: "user", Content: clipText(customerMsg, 800)})

	reqPayload := map[string]any{
		"model":       model,
		"messages":    messages,
		"max_tokens":  180,
		"temperature": 0.4,
	}
	bodyBytes, err := json.Marshal(reqPayload)
	if err != nil {
		return AIResult{}, err
	}

	req, err := http.NewRequest("POST", endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return AIResult{}, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+apiKey)
	if provider == "openrouter" {
		req.Header.Set("HTTP-Referer", "https://whape.5araang.in")
		req.Header.Set("X-Title", "Whape AI Assistant")
	}

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return AIResult{}, fmt.Errorf("AI provider unreachable: %v", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))

	if resp.StatusCode >= 400 {
		var errBody struct {
			Error struct {
				Message string `json:"message"`
			} `json:"error"`
		}
		_ = json.Unmarshal(respBytes, &errBody)
		if errBody.Error.Message != "" {
			return AIResult{}, fmt.Errorf("AI error (%s): %s", provider, clipText(errBody.Error.Message, 180))
		}
		return AIResult{}, fmt.Errorf("AI provider %s returned status %d", provider, resp.StatusCode)
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil || len(parsed.Choices) == 0 {
		return AIResult{}, fmt.Errorf("empty AI response")
	}

	reply := strings.TrimSpace(parsed.Choices[0].Message.Content)
	if reply == "" {
		return AIResult{}, fmt.Errorf("empty AI reply")
	}
	if countUsage {
		m.incrementAIUsage(rawUID)
	}

	return AIResult{
		Reply:      reply,
		Provider:   provider,
		Model:      model,
		DurationMs: time.Since(started).Milliseconds(),
		Handover:   false,
	}, nil
}
