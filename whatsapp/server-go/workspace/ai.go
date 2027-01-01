package workspace

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// ServerAIKeys holds server-managed multi-key pools loaded strictly from .env.
// Keys stay strictly in server memory and are never logged or returned to clients.
type ServerAIKeys struct {
	DefaultProvider  string
	PricePerReplyINR float64
	GroqKeys         []string
	GeminiKeys       []string
	OpenAIKeys       []string
	DeepSeekKeys     []string
	OpenRouterKeys   []string
	OpenRouterModels []string
}

type StoredKeyPool struct {
	OpenRouterKeys   []string `json:"openrouterKeys,omitempty"`
	OpenRouterModels []string `json:"openrouterModels,omitempty"`
	GeminiKeys       []string `json:"geminiKeys,omitempty"`
	GroqKeys         []string `json:"groqKeys,omitempty"`
	OpenAIKeys       []string `json:"openaiKeys,omitempty"`
	DeepSeekKeys     []string `json:"deepseekKeys,omitempty"`
	UpdatedAt        string   `json:"updatedAt,omitempty"`
}

func mergeUniqueKeys(a, b []string) []string {
	seen := make(map[string]bool, len(a)+len(b))
	out := make([]string, 0, len(a)+len(b))
	for _, list := range [][]string{a, b} {
		for _, raw := range list {
			k := strings.TrimSpace(raw)
			if k != "" && !seen[k] {
				seen[k] = true
				out = append(out, k)
			}
		}
	}
	return out
}

// EffectiveServerKeys merges .env keys with any runtime keys added via admin pool file (0600 on disk).
func (m *Manager) EffectiveServerKeys(base ServerAIKeys) ServerAIKeys {
	stored := readJSONFile(filepath.Join(m.RootDir, "_server_ai_keys.json"), StoredKeyPool{})
	return ServerAIKeys{
		DefaultProvider:  base.DefaultProvider,
		PricePerReplyINR: base.PricePerReplyINR,
		OpenRouterKeys:   mergeUniqueKeys(stored.OpenRouterKeys, base.OpenRouterKeys),
		OpenRouterModels: mergeUniqueKeys(stored.OpenRouterModels, base.OpenRouterModels),
		GeminiKeys:       mergeUniqueKeys(stored.GeminiKeys, base.GeminiKeys),
		GroqKeys:         mergeUniqueKeys(stored.GroqKeys, base.GroqKeys),
		OpenAIKeys:       mergeUniqueKeys(stored.OpenAIKeys, base.OpenAIKeys),
		DeepSeekKeys:     mergeUniqueKeys(stored.DeepSeekKeys, base.DeepSeekKeys),
	}
}

func (m *Manager) SaveRuntimeServerKeys(pool StoredKeyPool) error {
	pool.OpenRouterKeys = mergeUniqueKeys(pool.OpenRouterKeys, nil)
	pool.OpenRouterModels = mergeUniqueKeys(pool.OpenRouterModels, nil)
	pool.GeminiKeys = mergeUniqueKeys(pool.GeminiKeys, nil)
	pool.GroqKeys = mergeUniqueKeys(pool.GroqKeys, nil)
	pool.OpenAIKeys = mergeUniqueKeys(pool.OpenAIKeys, nil)
	pool.DeepSeekKeys = mergeUniqueKeys(pool.DeepSeekKeys, nil)
	pool.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	return writeJSONAtomic(filepath.Join(m.RootDir, "_server_ai_keys.json"), pool)
}

func (m *Manager) SafeRuntimeKeyPoolSummary(base ServerAIKeys) map[string]any {
	eff := m.EffectiveServerKeys(base)
	maskList := func(list []string) []string {
		out := make([]string, 0, len(list))
		for _, k := range list {
			out = append(out, maskSecretKey(k))
		}
		return out
	}
	return map[string]any{
		"openrouterCount":  len(eff.OpenRouterKeys),
		"openrouterMasks":  maskList(eff.OpenRouterKeys),
		"openrouterModels": eff.OpenRouterModels,
		"geminiCount":      len(eff.GeminiKeys),
		"groqCount":        len(eff.GroqKeys),
		"openaiCount":      len(eff.OpenAIKeys),
		"deepseekCount":    len(eff.DeepSeekKeys),
	}
}

type poolState struct {
	mu       sync.Mutex
	cursors  map[string]int
	cooldown map[string]time.Time // key: "provider:index" -> cooldownUntil
}

var aiPool = &poolState{
	cursors:  make(map[string]int),
	cooldown: make(map[string]time.Time),
}

type AIConfig struct {
	Configured          bool     `json:"configured"`                   // True once user finishes step-by-step setup wizard
	Enabled             bool     `json:"enabled"`                      // Fallback AI when no automation matches
	VoiceNoteAutoReply  *bool    `json:"voiceNoteAutoReply,omitempty"` // Reply to incoming voice notes with a voice note (defaults true)
	BillingMode         string   `json:"billingMode"`                  // "managed" | "byok"
	Provider            string   `json:"provider"`                     // "whape_lite" | "whape_pro" | "whape_max" | BYOK providers
	Model               string   `json:"model"`                        // Model ID
	APIKey              string   `json:"apiKey,omitempty"`             // BYOK key stored 0600 on disk; stripped in SafeView
	SystemPrompt        string   `json:"systemPrompt"`
	FAQs                string   `json:"faqs"`
	IncludeCatalog      bool     `json:"includeCatalog"`
	HandoverKeywords    []string `json:"handoverKeywords"`
	HandoverMessage     string   `json:"handoverMessage"`
	MaxDailyReplies     int      `json:"maxDailyReplies"`
	UsedToday           int      `json:"usedToday"`
	ManagedUsedToday    int      `json:"managedUsedToday"`
	UsageDate           string   `json:"usageDate"`
	TotalReplies        int      `json:"totalReplies"`
	TotalManagedReplies int      `json:"totalManagedReplies"`
	UpdatedAt           string   `json:"updatedAt"`
}

type SafeAIConfig struct {
	Configured          bool     `json:"configured"`
	Enabled             bool     `json:"enabled"`
	VoiceNoteAutoReply  bool     `json:"voiceNoteAutoReply"`
	BillingMode         string   `json:"billingMode"`
	Provider            string   `json:"provider"`
	Model               string   `json:"model"`
	HasCustomKey        bool     `json:"hasCustomKey"`
	KeyMask             string   `json:"keyMask,omitempty"`
	ManagedAvailable    bool     `json:"managedAvailable"`
	ManagedProviders    []string `json:"managedProviders"`
	PricePerReplyINR    float64  `json:"pricePerReplyINR"`
	SystemPrompt        string   `json:"systemPrompt"`
	FAQs                string   `json:"faqs"`
	IncludeCatalog      bool     `json:"includeCatalog"`
	HandoverKeywords    []string `json:"handoverKeywords"`
	HandoverMessage     string   `json:"handoverMessage"`
	MaxDailyReplies     int      `json:"maxDailyReplies"`
	UsedToday           int      `json:"usedToday"`
	ManagedUsedToday    int      `json:"managedUsedToday"`
	TotalReplies        int      `json:"totalReplies"`
	TotalManagedReplies int      `json:"totalManagedReplies"`
	EstimatedCostINR    float64  `json:"estimatedCostINR"`
	UpdatedAt           string   `json:"updatedAt"`
}

type AIResult struct {
	Reply       string  `json:"reply"`
	Provider    string  `json:"provider"`
	Model       string  `json:"model"`
	BillingMode string  `json:"billingMode"`
	ChargeINR   float64 `json:"chargeINR"`
	DurationMs  int64   `json:"durationMs"`
	Handover    bool    `json:"handover"`
	Failover    bool    `json:"failover,omitempty"`
}

func defaultAIConfig() AIConfig {
	return AIConfig{
		Configured:       false,
		Enabled:          false,
		BillingMode:      "managed",
		Provider:         "whape_lite",
		Model:            "whape_lite",
		SystemPrompt:     "You are a helpful, concise WhatsApp assistant for our business. Reply in 1 to 3 short sentences. Match the customer's language (English, Hinglish, Manglish, Hindi, or Malayalam). Never invent prices or policies not provided.",
		FAQs:             "",
		IncludeCatalog:   true,
		HandoverKeywords: []string{"human", "agent", "call me", "talk to someone", "manager"},
		HandoverMessage:  "Sure! I have paused auto-replies and alerted our team. A person will reply to you shortly.",
		MaxDailyReplies:  200,
		UsageDate:        time.Now().UTC().Format("2006-01-02"),
		UpdatedAt:        time.Now().UTC().Format(time.RFC3339),
	}
}

// ModelPriceINR returns the per-reply charge in INR for each Whape AI tier.
func ModelPriceINR(tier string, basePrice float64) float64 {
	if basePrice <= 0 {
		basePrice = 0.10
	}
	switch strings.ToLower(strings.TrimSpace(tier)) {
	case "whape_max", "yc":
		return 0.35
	case "whape_pro", "claude":
		return 0.25
	default: // "whape_lite" / "gemini"
		return basePrice
	}
}

func tierDisplayName(tier string) string {
	switch strings.ToLower(strings.TrimSpace(tier)) {
	case "whape_max", "yc":
		return "Whape Max"
	case "whape_pro", "claude":
		return "Whape Pro"
	default:
		return "Whape Lite"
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
		return "https://openrouter.ai/api/v1/chat/completions", "openrouter/free"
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

func (k ServerAIKeys) KeysFor(provider string) []string {
	switch strings.ToLower(strings.TrimSpace(provider)) {
	case "groq":
		return k.GroqKeys
	case "gemini":
		return k.GeminiKeys
	case "openai":
		return k.OpenAIKeys
	case "deepseek":
		return k.DeepSeekKeys
	case "openrouter":
		return k.OpenRouterKeys
	default:
		return nil
	}
}

func (k ServerAIKeys) ManagedList() []string {
	var out []string
	if len(k.OpenRouterKeys) > 0 {
		out = append(out, "openrouter")
	}
	if len(k.GroqKeys) > 0 {
		out = append(out, "groq")
	}
	if len(k.GeminiKeys) > 0 {
		out = append(out, "gemini")
	}
	if len(k.OpenAIKeys) > 0 {
		out = append(out, "openai")
	}
	if len(k.DeepSeekKeys) > 0 {
		out = append(out, "deepseek")
	}
	return out
}

// ScrubSecrets removes any configured API key from an error string so secrets can never leak in logs or HTTP responses.
func (k ServerAIKeys) ScrubSecrets(msg string, extraSecret string) string {
	out := msg
	if extraSecret != "" {
		out = strings.ReplaceAll(out, extraSecret, "[REDACTED]")
	}
	for _, list := range [][]string{k.OpenRouterKeys, k.GroqKeys, k.GeminiKeys, k.OpenAIKeys, k.DeepSeekKeys} {
		for _, secret := range list {
			if len(secret) >= 8 {
				out = strings.ReplaceAll(out, secret, "[REDACTED]")
			}
		}
	}
	return out
}

func (k ServerAIKeys) EffectivePrice() float64 {
	if k.PricePerReplyINR <= 0 {
		return 0.10
	}
	return k.PricePerReplyINR
}

// pickOrderedKeyIndices returns available key indices in round-robin order (non-cooldown first, then expired/oldest cooldown).
func (p *poolState) pickOrderedKeyIndices(provider string, total int) []int {
	if total <= 0 {
		return nil
	}
	now := time.Now()
	p.mu.Lock()
	start := p.cursors[provider] % total
	p.cursors[provider] = (start + 1) % total
	var ready, cooling []int
	for offset := 0; offset < total; offset++ {
		idx := (start + offset) % total
		ck := fmt.Sprintf("%s:%d", provider, idx)
		if until, ok := p.cooldown[ck]; ok && now.Before(until) {
			cooling = append(cooling, idx)
		} else {
			delete(p.cooldown, ck)
			ready = append(ready, idx)
		}
	}
	p.mu.Unlock()
	// Always prefer healthy keys; only try cooling keys if all are cooling
	if len(ready) > 0 {
		return ready
	}
	return cooling
}

func (p *poolState) markCooldown(provider string, idx int, dur time.Duration) {
	p.mu.Lock()
	p.cooldown[fmt.Sprintf("%s:%d", provider, idx)] = time.Now().Add(dur)
	p.mu.Unlock()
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

	if cfg.BillingMode != "byok" {
		cfg.BillingMode = "managed"
	}
	if cfg.Provider == "" || cfg.Provider == "auto" {
		cfg.Provider = "gemini"
	}
	if cfg.Model == "" || cfg.Model == "auto-fast" {
		cfg.Model = cfg.Provider
	}
	if cfg.MaxDailyReplies <= 0 {
		cfg.MaxDailyReplies = 200
	}
	today := time.Now().UTC().Format("2006-01-02")
	if cfg.UsageDate != today {
		cfg.UsedToday = 0
		cfg.ManagedUsedToday = 0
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
	serverKeys = m.EffectiveServerKeys(serverKeys)
	managed := serverKeys.ManagedList()
	price := ModelPriceINR(cfg.Provider, serverKeys.EffectivePrice())
	if cfg.BillingMode == "byok" {
		price = DefaultAIPricePerReplyINR
	}
	estCost := math.Round(float64(cfg.TotalManagedReplies)*price*100) / 100
	return SafeAIConfig{
		Configured:          cfg.Configured,
		Enabled:             cfg.Enabled,
		VoiceNoteAutoReply:  cfg.VoiceNoteAutoReply == nil || *cfg.VoiceNoteAutoReply,
		BillingMode:         cfg.BillingMode,
		Provider:            cfg.Provider,
		Model:               cfg.Model,
		HasCustomKey:        strings.TrimSpace(cfg.APIKey) != "",
		KeyMask:             maskSecretKey(cfg.APIKey),
		ManagedAvailable:    len(managed) > 0,
		ManagedProviders:    managed,
		PricePerReplyINR:    price,
		SystemPrompt:        cfg.SystemPrompt,
		FAQs:                cfg.FAQs,
		IncludeCatalog:      cfg.IncludeCatalog,
		HandoverKeywords:    cfg.HandoverKeywords,
		HandoverMessage:     cfg.HandoverMessage,
		MaxDailyReplies:     cfg.MaxDailyReplies,
		UsedToday:           cfg.UsedToday,
		ManagedUsedToday:    cfg.ManagedUsedToday,
		TotalReplies:        cfg.TotalReplies,
		TotalManagedReplies: cfg.TotalManagedReplies,
		EstimatedCostINR:    estCost,
		UpdatedAt:           cfg.UpdatedAt,
	}, nil
}

type AIConfigUpdate struct {
	Configured         *bool    `json:"configured,omitempty"`
	Enabled            bool     `json:"enabled"`
	VoiceNoteAutoReply *bool    `json:"voiceNoteAutoReply,omitempty"`
	BillingMode        string   `json:"billingMode"` // "managed" | "byok"
	Provider           string   `json:"provider"`
	Model              string   `json:"model"`
	APIKey             string   `json:"apiKey"`
	ClearKey           bool     `json:"clearKey"`
	SystemPrompt       string   `json:"systemPrompt"`
	FAQs               string   `json:"faqs"`
	IncludeCatalog     bool     `json:"includeCatalog"`
	HandoverKeywords   []string `json:"handoverKeywords"`
	HandoverMessage    string   `json:"handoverMessage"`
	MaxDailyReplies    int      `json:"maxDailyReplies"`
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

	mode := strings.ToLower(strings.TrimSpace(upd.BillingMode))
	if mode != "byok" {
		mode = "managed"
	}

	prov := strings.ToLower(strings.TrimSpace(upd.Provider))
	if prov == "chatgpt" {
		prov = "openai"
	}
	switch prov {
	case "whape_lite", "whape_pro", "whape_max", "gemini", "claude", "anthropic", "yc", "openrouter", "groq", "openai", "deepseek":
	default:
		prov = "whape_lite"
	}
	model := clipText(upd.Model, 100)
	if model == "" {
		if mode == "byok" {
			_, model = providerEndpointAndDefaultModel(prov)
		} else {
			model = prov
		}
	}

	if upd.Configured != nil {
		cur.Configured = *upd.Configured
	} else {
		cur.Configured = true
	}
	cur.Enabled = upd.Enabled
	if upd.VoiceNoteAutoReply != nil {
		v := *upd.VoiceNoteAutoReply
		cur.VoiceNoteAutoReply = &v
	}
	cur.BillingMode = mode
	cur.Provider = prov
	cur.Model = model
	if upd.ClearKey {
		cur.APIKey = ""
	} else if trimmedKey := clipText(upd.APIKey, 240); trimmedKey != "" {
		cur.APIKey = trimmedKey
	}
	cur.SystemPrompt = clipText(upd.SystemPrompt, 4000)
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

func (m *Manager) incrementAIUsage(rawUID string, isManaged bool) {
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
		cfg.ManagedUsedToday = 0
		cfg.UsageDate = today
	}
	cfg.UsedToday++
	cfg.TotalReplies++
	if isManaged {
		cfg.ManagedUsedToday++
		cfg.TotalManagedReplies++
	}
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

type chatMsgPayload struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

func callOpenAICompatible(provider, model, apiKey string, messages []chatMsgPayload) (string, int, error) {
	return callOpenAICompatibleOpts(provider, model, apiKey, messages, 320, 0.4, 20*time.Second)
}

func callOpenAICompatibleOpts(provider, model, apiKey string, messages []chatMsgPayload, maxTokens int, temp float64, timeout time.Duration) (string, int, error) {
	prov := strings.ToLower(strings.TrimSpace(provider))
	if prov == "chatgpt" {
		prov = "openai"
	}
	if prov == "anthropic" || prov == "claude" {
		return callAnthropicMessages(model, apiKey, messages, maxTokens, temp, timeout)
	}
	endpoint, defModel := providerEndpointAndDefaultModel(prov)
	if model == "" || model == "auto-fast" {
		model = defModel
	}
	if maxTokens <= 0 {
		maxTokens = 320
	}
	if timeout <= 0 {
		timeout = 20 * time.Second
	}
	reqPayload := map[string]any{
		"model":       model,
		"messages":    messages,
		"max_tokens":  maxTokens,
		"temperature": temp,
	}
	if provider == "openrouter" {
		// Disable hidden reasoning tokens on OpenRouter free reasoning models (e.g. Nemotron)
		// so responses are fast (~1-2s) and never burn max_tokens returning empty content.
		reqPayload["reasoning"] = map[string]any{"enabled": false}
	}
	bodyBytes, err := json.Marshal(reqPayload)
	if err != nil {
		return "", 0, err
	}
	req, err := http.NewRequest("POST", endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+apiKey)
	if provider == "openrouter" {
		req.Header.Set("HTTP-Referer", "https://whape.5araang.in")
		req.Header.Set("X-Title", "Whape AI Assistant")
	}

	resp, err := (&http.Client{Timeout: timeout}).Do(req)
	if err != nil {
		return "", 0, err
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
			return "", resp.StatusCode, fmt.Errorf("%s", clipText(errBody.Error.Message, 160))
		}
		return "", resp.StatusCode, fmt.Errorf("status %d", resp.StatusCode)
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil || len(parsed.Choices) == 0 {
		return "", resp.StatusCode, fmt.Errorf("empty AI response")
	}
	reply := strings.TrimSpace(parsed.Choices[0].Message.Content)
	if reply == "" {
		return "", resp.StatusCode, fmt.Errorf("empty AI reply")
	}
	return reply, resp.StatusCode, nil
}

// GenerateAIReply executes either:
// - BYOK mode (generation is free; delivery is metered separately), OR
// - Managed mode (multi-key round-robin pool with automatic cooldown & cross-provider failover, ₹0.10/reply).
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

	// Handover check before spending any AI tokens (₹0)
	if isHandoverRequest(customerMsg, cfg.HandoverKeywords) {
		return AIResult{
			Reply:       cfg.HandoverMessage,
			Provider:    cfg.Provider,
			Model:       cfg.Model,
			BillingMode: cfg.BillingMode,
			ChargeINR:   0,
			DurationMs:  time.Since(started).Milliseconds(),
			Handover:    true,
		}, nil
	}

	if countUsage && cfg.BillingMode != "byok" && cfg.MaxDailyReplies > 0 && cfg.UsedToday >= cfg.MaxDailyReplies {
		return AIResult{}, fmt.Errorf("Daily AI reply limit (%d) reached.", cfg.MaxDailyReplies)
	}

	// Build compact token-diet prompt
	ov, _ := m.GetOverview(rawUID)
	var sys strings.Builder
	sys.WriteString("Business: " + ov.Profile.BusinessName + " (" + ov.Profile.BusinessType + ").\n")
	sys.WriteString(cfg.SystemPrompt + "\n")
	if strings.TrimSpace(ov.BusinessReadme) != "" {
		sys.WriteString("Business Model (BUSINESS.md):\n" + clipText(ov.BusinessReadme, 2400) + "\n")
	}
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
			if p.StockQty != nil {
				if *p.StockQty <= 0 {
					stock = "out of stock"
				} else if *p.StockQty < 10 {
					stock = fmt.Sprintf("limited stock — only %d left", *p.StockQty)
				} else {
					stock = fmt.Sprintf("in stock (%d available)", *p.StockQty)
				}
			} else if !p.InStock {
				stock = "out of stock"
			}
			sys.WriteString(fmt.Sprintf("- %s: %s (%s)", p.Name, p.Price, stock))
			if p.Description != "" {
				sys.WriteString(" — " + clipText(p.Description, 90))
			}
			sys.WriteString("\n")
		}
	}
	sys.WriteString("Reply briefly (1-3 short lines), friendly, accurate, and plain text.")

	messages := []chatMsgPayload{{Role: "system", Content: sys.String()}}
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
			if txt := clipText(h.Text, 300); txt != "" {
				messages = append(messages, chatMsgPayload{Role: role, Content: txt})
			}
		}
	}
	messages = append(messages, chatMsgPayload{Role: "user", Content: clipText(customerMsg, 800)})

	// MODE A: Third-party own API key (unlimited messages, metered at ₹0.10/message sent)
	if cfg.BillingMode == "byok" {
		userKey := strings.TrimSpace(cfg.APIKey)
		if userKey == "" {
			return AIResult{}, fmt.Errorf("Paste your API key in Connectors or Wapp AI settings, or switch to Whape AI mode.")
		}
		prov := strings.ToLower(strings.TrimSpace(cfg.Provider))
		if prov == "" || prov == "auto" {
			prov = "openrouter"
		}
		if prov == "chatgpt" {
			prov = "openai"
		}
		_, defModel := providerEndpointAndDefaultModel(prov)
		mdl := cfg.Model
		if mdl == "" || mdl == "auto-fast" {
			mdl = defModel
		}
		reply, _, callErr := callOpenAICompatible(prov, mdl, userKey, messages)
		if callErr != nil {
			return AIResult{}, fmt.Errorf("AI error (%s): %s", prov, serverKeys.ScrubSecrets(callErr.Error(), userKey))
		}
		return AIResult{
			Reply:       reply,
			Provider:    prov,
			Model:       mdl,
			BillingMode: "byok",
			ChargeINR:   0,
			DurationMs:  time.Since(started).Milliseconds(),
		}, nil
	}

	// MODE B: WHAPE MANAGED MULTI-KEY FAILOVER POOL (OpenRouter FIRST across all tiers + automatic key rotation!)
	serverKeys = m.EffectiveServerKeys(serverKeys)
	selectedTier := strings.ToLower(strings.TrimSpace(cfg.Provider))
	switch selectedTier {
	case "whape_max", "yc":
		selectedTier = "whape_max"
	case "whape_pro", "claude":
		selectedTier = "whape_pro"
	default:
		selectedTier = "whape_lite"
	}
	type poolAttempt struct {
		backend string
		model   string
	}
	var attempts []poolAttempt
	// 1. Honor any custom OPENROUTER_MODELS first
	for _, customModel := range serverKeys.OpenRouterModels {
		attempts = append(attempts, poolAttempt{backend: "openrouter", model: customModel})
	}
	// 2. Always prioritize OpenRouter across all tiers, cycling reliable fast/free models before backup providers
	switch selectedTier {
	case "whape_max":
		attempts = append(attempts,
			poolAttempt{backend: "openrouter", model: "openrouter/free"},
			poolAttempt{backend: "openrouter", model: "meta-llama/llama-3.3-70b-instruct:free"},
			poolAttempt{backend: "openrouter", model: "google/gemma-3-27b-it:free"},
			poolAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free"},
			poolAttempt{backend: "groq", model: "llama-3.3-70b-versatile"},
			poolAttempt{backend: "gemini", model: "gemini-2.5-flash"},
		)
	case "whape_pro":
		attempts = append(attempts,
			poolAttempt{backend: "openrouter", model: "openrouter/free"},
			poolAttempt{backend: "openrouter", model: "meta-llama/llama-3.3-70b-instruct:free"},
			poolAttempt{backend: "openrouter", model: "mistralai/mistral-small-3.1-24b-instruct:free"},
			poolAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free"},
			poolAttempt{backend: "gemini", model: "gemini-2.5-flash"},
			poolAttempt{backend: "groq", model: "llama-3.3-70b-versatile"},
		)
	default:
		attempts = append(attempts,
			poolAttempt{backend: "openrouter", model: "openrouter/free"},
			poolAttempt{backend: "openrouter", model: "google/gemma-3-27b-it:free"},
			poolAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free"},
			poolAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-lightning:free"},
			poolAttempt{backend: "gemini", model: "gemini-2.5-flash-lite"},
			poolAttempt{backend: "groq", model: "llama-3.1-8b-instant"},
		)
	}

	// Keep only attempts whose backend pool has keys configured in server .env
	var liveAttempts []poolAttempt
	for _, a := range attempts {
		if len(serverKeys.KeysFor(a.backend)) > 0 {
			liveAttempts = append(liveAttempts, a)
		}
	}
	// Also append any other configured provider as last-resort failover
	for _, fallbackProv := range []string{"openrouter", "gemini", "groq", "openai", "deepseek"} {
		if len(serverKeys.KeysFor(fallbackProv)) > 0 {
			_, defM := providerEndpointAndDefaultModel(fallbackProv)
			liveAttempts = append(liveAttempts, poolAttempt{backend: fallbackProv, model: defM})
		}
	}

	if len(liveAttempts) == 0 {
		return AIResult{}, fmt.Errorf("WhatsApp Assistant servers are being configured. You can also use Own API Key mode meanwhile.")
	}

	var lastErr error
	for idxAttempt, att := range liveAttempts {
		keys := serverKeys.KeysFor(att.backend)
		order := aiPool.pickOrderedKeyIndices(att.backend, len(keys))
		for _, keyIdx := range order {
			apiKey := keys[keyIdx]
			reply, status, callErr := callOpenAICompatible(att.backend, att.model, apiKey, messages)
			if callErr == nil {
				tierCharge := ModelPriceINR(selectedTier, serverKeys.EffectivePrice())
				if countUsage {
					m.incrementAIUsage(rawUID, true)
					m.RecordAIBillCharge(rawUID, "whatsapp", tierDisplayName(selectedTier)+": "+clipText(customerMsg, 55), tierCharge)
				}
				return AIResult{
					Reply:       reply,
					Provider:    tierDisplayName(selectedTier),
					Model:       tierDisplayName(selectedTier),
					BillingMode: "managed",
					ChargeINR:   tierCharge,
					DurationMs:  time.Since(started).Milliseconds(),
					Failover:    idxAttempt > 0,
				}, nil
			}
			switch {
			case status == 429:
				aiPool.markCooldown(att.backend, keyIdx, 5*time.Minute)
			case status == 402:
				aiPool.markCooldown(att.backend, keyIdx, 30*time.Minute)
			case status == 401 || status == 403:
				aiPool.markCooldown(att.backend, keyIdx, 60*time.Minute)
			default:
				aiPool.markCooldown(att.backend, keyIdx, 2*time.Minute)
			}
			lastErr = fmt.Errorf("%s", serverKeys.ScrubSecrets(callErr.Error(), apiKey))
		}
	}

	if lastErr != nil {
		return AIResult{}, fmt.Errorf("AI assistant is temporarily busy. Please try again in a moment.")
	}
	return AIResult{}, fmt.Errorf("No AI model responded. Please try again.")
}
