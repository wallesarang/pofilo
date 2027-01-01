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

// ExternalAIModelConfig stores an Early Access (Text-Only) third-party AI model API key in Connectors.
type ExternalAIModelConfig struct {
	Provider        string `json:"provider"` // "openai" | "anthropic" | "deepseek" | "openrouter" | "gemini" | "groq"
	Label           string `json:"label"`
	Model           string `json:"model"`
	EarlyAccess     bool   `json:"earlyAccess"` // Always true
	TextOnly        bool   `json:"textOnly"`    // Always true
	Active          bool   `json:"active"`
	HasAPIKey       bool   `json:"hasApiKey"`
	APIKeyMask      string `json:"apiKeyMask,omitempty"`
	EncryptedAPIKey string `json:"encryptedApiKey,omitempty"`
	Status          string `json:"status"` // "unconfigured" | "connected" | "error"
	StatusMessage   string `json:"statusMessage,omitempty"`
	LatencyMs       int64  `json:"latencyMs,omitempty"`
	LastCheckedAt   string `json:"lastCheckedAt,omitempty"`
	UpdatedAt       string `json:"updatedAt,omitempty"`
}

type AIModelConnectors struct {
	OpenAI     ExternalAIModelConfig `json:"openai"`
	Anthropic  ExternalAIModelConfig `json:"anthropic"`
	DeepSeek   ExternalAIModelConfig `json:"deepseek"`
	OpenRouter ExternalAIModelConfig `json:"openrouter"`
	Gemini     ExternalAIModelConfig `json:"gemini"`
	Groq       ExternalAIModelConfig `json:"groq"`
}

type AIModelSaveRequest struct {
	APIKey   string `json:"apiKey"`
	Model    string `json:"model"`
	Activate bool   `json:"activate"`
}

func defaultExternalAIModel(provider, label, model string) ExternalAIModelConfig {
	return ExternalAIModelConfig{
		Provider:    provider,
		Label:       label,
		Model:       model,
		EarlyAccess: true,
		TextOnly:    true,
		Status:      "unconfigured",
	}
}

func defaultAIModelConnectors() AIModelConnectors {
	return AIModelConnectors{
		OpenAI:     defaultExternalAIModel("openai", "OpenAI (ChatGPT)", "gpt-4o-mini"),
		Anthropic:  defaultExternalAIModel("anthropic", "Anthropic (Claude)", "claude-3-5-haiku-latest"),
		DeepSeek:   defaultExternalAIModel("deepseek", "DeepSeek", "deepseek-chat"),
		OpenRouter: defaultExternalAIModel("openrouter", "OpenRouter (Router Key)", "openrouter/free"),
		Gemini:     defaultExternalAIModel("gemini", "Google Gemini", "gemini-2.0-flash"),
		Groq:       defaultExternalAIModel("groq", "Groq", "llama-3.3-70b-versatile"),
	}
}

func normalizeAIModelEntry(c ExternalAIModelConfig, provider, label, defModel string) ExternalAIModelConfig {
	c.Provider = provider
	if c.Label == "" {
		c.Label = label
	}
	if strings.TrimSpace(c.Model) == "" {
		c.Model = defModel
	}
	c.EarlyAccess = true
	c.TextOnly = true
	c.HasAPIKey = c.HasAPIKey || c.EncryptedAPIKey != ""
	if c.Status == "" {
		if c.HasAPIKey {
			c.Status = "connected"
		} else {
			c.Status = "unconfigured"
		}
	}
	return c
}

func normalizeAIModelConnectors(a AIModelConnectors) AIModelConnectors {
	a.OpenAI = normalizeAIModelEntry(a.OpenAI, "openai", "OpenAI (ChatGPT)", "gpt-4o-mini")
	a.Anthropic = normalizeAIModelEntry(a.Anthropic, "anthropic", "Anthropic (Claude)", "claude-3-5-haiku-latest")
	a.DeepSeek = normalizeAIModelEntry(a.DeepSeek, "deepseek", "DeepSeek", "deepseek-chat")
	a.OpenRouter = normalizeAIModelEntry(a.OpenRouter, "openrouter", "OpenRouter (Router Key)", "openrouter/free")
	a.Gemini = normalizeAIModelEntry(a.Gemini, "gemini", "Google Gemini", "gemini-2.0-flash")
	a.Groq = normalizeAIModelEntry(a.Groq, "groq", "Groq", "llama-3.3-70b-versatile")
	return a
}

func (c ExternalAIModelConfig) Safe() ExternalAIModelConfig {
	out := c
	out.EncryptedAPIKey = ""
	return out
}

func (a AIModelConnectors) Safe() AIModelConnectors {
	out := normalizeAIModelConnectors(a)
	out.OpenAI = out.OpenAI.Safe()
	out.Anthropic = out.Anthropic.Safe()
	out.DeepSeek = out.DeepSeek.Safe()
	out.OpenRouter = out.OpenRouter.Safe()
	out.Gemini = out.Gemini.Safe()
	out.Groq = out.Groq.Safe()
	return out
}

func normalizeAIModelProvider(raw string) (string, error) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "openai", "chatgpt":
		return "openai", nil
	case "anthropic", "claude":
		return "anthropic", nil
	case "deepseek":
		return "deepseek", nil
	case "openrouter", "router":
		return "openrouter", nil
	case "gemini", "google":
		return "gemini", nil
	case "groq":
		return "groq", nil
	default:
		return "", fmt.Errorf("unsupported AI provider %q", raw)
	}
}

func (a *AIModelConnectors) getPtr(provider string) *ExternalAIModelConfig {
	switch provider {
	case "openai":
		return &a.OpenAI
	case "anthropic":
		return &a.Anthropic
	case "deepseek":
		return &a.DeepSeek
	case "openrouter":
		return &a.OpenRouter
	case "gemini":
		return &a.Gemini
	case "groq":
		return &a.Groq
	default:
		return nil
	}
}

func callAnthropicMessages(model, apiKey string, messages []chatMsgPayload, maxTokens int, temp float64, timeout time.Duration) (string, int, error) {
	if strings.TrimSpace(model) == "" || model == "auto-fast" {
		model = "claude-3-5-haiku-latest"
	}
	if maxTokens <= 0 {
		maxTokens = 320
	}
	if timeout <= 0 {
		timeout = 20 * time.Second
	}

	var sysParts []string
	var anthMsgs []map[string]string
	for _, m := range messages {
		if m.Role == "system" {
			if strings.TrimSpace(m.Content) != "" {
				sysParts = append(sysParts, m.Content)
			}
			continue
		}
		role := "user"
		if m.Role == "assistant" {
			role = "assistant"
		}
		anthMsgs = append(anthMsgs, map[string]string{
			"role":    role,
			"content": m.Content,
		})
	}
	if len(anthMsgs) == 0 {
		anthMsgs = append(anthMsgs, map[string]string{"role": "user", "content": "Hello"})
	}

	payload := map[string]any{
		"model":       model,
		"max_tokens":  maxTokens,
		"temperature": temp,
		"messages":    anthMsgs,
	}
	if len(sysParts) > 0 {
		payload["system"] = strings.Join(sysParts, "\n")
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return "", 0, err
	}
	req, err := http.NewRequest("POST", "https://api.anthropic.com/v1/messages", bytes.NewReader(bodyBytes))
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", strings.TrimSpace(apiKey))
	req.Header.Set("anthropic-version", "2023-06-01")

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
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", resp.StatusCode, fmt.Errorf("invalid Anthropic response")
	}
	var out strings.Builder
	for _, block := range parsed.Content {
		if block.Text != "" {
			if out.Len() > 0 {
				out.WriteString("\n")
			}
			out.WriteString(block.Text)
		}
	}
	reply := strings.TrimSpace(out.String())
	if reply == "" {
		return "", resp.StatusCode, fmt.Errorf("empty Anthropic reply")
	}
	return reply, resp.StatusCode, nil
}

func (m *Manager) SaveAIModelConnector(rawUID, providerRaw, jwtSecret string, req AIModelSaveRequest) (ExternalAIModelConfig, error) {
	provider, err := normalizeAIModelProvider(providerRaw)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}

	l := m.userLock(uid)
	l.Lock()
	path := filepath.Join(dir, "connectors.json")
	cfg := readJSONFile(path, defaultConnectors())
	cfg.AIModels = normalizeAIModelConnectors(cfg.AIModels)
	entry := cfg.AIModels.getPtr(provider)

	plainKey := strings.TrimSpace(req.APIKey)
	if plainKey != "" {
		enc, encErr := encryptIGToken(plainKey, jwtSecret)
		if encErr != nil {
			l.Unlock()
			return ExternalAIModelConfig{}, fmt.Errorf("could not encrypt API key")
		}
		entry.EncryptedAPIKey = enc
		entry.HasAPIKey = true
		entry.APIKeyMask = maskSecretValue(plainKey)
		entry.Status = "connected"
		entry.StatusMessage = "API key saved (Early Access · Text Only)"
	} else if entry.EncryptedAPIKey != "" {
		if dec, dErr := decryptIGToken(entry.EncryptedAPIKey, jwtSecret); dErr == nil {
			plainKey = dec
		}
	}
	if mdl := strings.TrimSpace(req.Model); mdl != "" {
		entry.Model = clipText(mdl, 100)
	}
	if req.Activate && entry.HasAPIKey {
		cfg.AIModels.OpenAI.Active = false
		cfg.AIModels.Anthropic.Active = false
		cfg.AIModels.DeepSeek.Active = false
		cfg.AIModels.OpenRouter.Active = false
		cfg.AIModels.Gemini.Active = false
		cfg.AIModels.Groq.Active = false
		entry.Active = true
	}
	if req.Activate && plainKey == "" {
		l.Unlock()
		return ExternalAIModelConfig{}, fmt.Errorf("save a valid API key before activating this provider")
	}
	entry.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	cfg.UpdatedAt = entry.UpdatedAt
	saveErr := writeJSONAtomic(path, cfg)
	safeEntry := entry.Safe()
	l.Unlock()
	if saveErr != nil {
		return ExternalAIModelConfig{}, saveErr
	}

	// If activated, wire directly into ai.json so Wapp AI uses this connected model seamlessly
	if req.Activate && plainKey != "" {
		aiCfg, _ := m.GetAIConfig(rawUID)
		aiCfg.BillingMode = "byok"
		aiCfg.Provider = provider
		aiCfg.Model = safeEntry.Model
		aiCfg.APIKey = plainKey
		aiCfg.Configured = true
		aiCfg.Enabled = true
		aiCfg.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
		l.Lock()
		activationErr := writeJSONAtomic(filepath.Join(dir, "ai.json"), aiCfg)
		l.Unlock()
		if activationErr != nil {
			return ExternalAIModelConfig{}, activationErr
		}
	}

	return safeEntry, nil
}

func (m *Manager) TestAIModelConnector(rawUID, providerRaw, jwtSecret string) (ExternalAIModelConfig, error) {
	provider, err := normalizeAIModelProvider(providerRaw)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}

	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "connectors.json"), defaultConnectors())
	l.RUnlock()
	cfg.AIModels = normalizeAIModelConnectors(cfg.AIModels)
	cur := *cfg.AIModels.getPtr(provider)

	if cur.EncryptedAPIKey == "" {
		return cur.Safe(), fmt.Errorf("enter and save your %s API key first", cur.Label)
	}
	apiKey, decErr := decryptIGToken(cur.EncryptedAPIKey, jwtSecret)
	if decErr != nil || strings.TrimSpace(apiKey) == "" {
		return cur.Safe(), fmt.Errorf("could not decrypt saved API key — please re-enter it")
	}

	started := time.Now()
	reply, _, callErr := callOpenAICompatibleOpts(provider, cur.Model, apiKey, []chatMsgPayload{
		{Role: "user", Content: "Reply with OK"},
	}, 16, 0, 15*time.Second)
	latency := time.Since(started).Milliseconds()
	now := time.Now().UTC().Format(time.RFC3339)

	l.Lock()
	path := filepath.Join(dir, "connectors.json")
	fresh := readJSONFile(path, defaultConnectors())
	fresh.AIModels = normalizeAIModelConnectors(fresh.AIModels)
	entry := fresh.AIModels.getPtr(provider)
	entry.LatencyMs = latency
	entry.LastCheckedAt = now
	entry.UpdatedAt = now
	if callErr != nil {
		entry.Status = "error"
		entry.StatusMessage = clipText(callErr.Error(), 180)
	} else {
		entry.Status = "connected"
		entry.StatusMessage = fmt.Sprintf("Connected (%dms) · Reply: %s", latency, clipText(reply, 40))
	}
	_ = writeJSONAtomic(path, fresh)
	safeEntry := entry.Safe()
	l.Unlock()

	if callErr != nil {
		return safeEntry, callErr
	}
	return safeEntry, nil
}

func (m *Manager) DisconnectAIModelConnector(rawUID, providerRaw string) (ExternalAIModelConfig, error) {
	provider, err := normalizeAIModelProvider(providerRaw)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalAIModelConfig{}, err
	}

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "connectors.json")
	cfg := readJSONFile(path, defaultConnectors())
	cfg.AIModels = normalizeAIModelConnectors(cfg.AIModels)
	def := defaultAIModelConnectors()
	fresh := *def.getPtr(provider)
	fresh.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	*cfg.AIModels.getPtr(provider) = fresh
	cfg.UpdatedAt = fresh.UpdatedAt
	if err := writeJSONAtomic(path, cfg); err != nil {
		return ExternalAIModelConfig{}, err
	}
	aiPath := filepath.Join(dir, "ai.json")
	aiCfg := readJSONFile(aiPath, defaultAIConfig())
	if aiCfg.BillingMode == "byok" && aiCfg.Provider == provider {
		aiCfg.APIKey = ""
		aiCfg.Enabled = false
		aiCfg.Configured = false
		if err := writeJSONAtomic(aiPath, aiCfg); err != nil {
			return ExternalAIModelConfig{}, err
		}
	}
	return fresh.Safe(), nil
}

// LookupUserConnectedAIKey returns the decrypted key for a specific provider saved in Connectors (e.g. OpenAI for Whisper/TTS).
func (m *Manager) LookupUserConnectedAIKey(rawUID, providerRaw, jwtSecret string) string {
	provider, err := normalizeAIModelProvider(providerRaw)
	if err != nil {
		return ""
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ""
	}
	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "connectors.json"), defaultConnectors())
	l.RUnlock()
	cfg.AIModels = normalizeAIModelConnectors(cfg.AIModels)
	entry := cfg.AIModels.getPtr(provider)
	if entry == nil || entry.EncryptedAPIKey == "" {
		return ""
	}
	dec, err := decryptIGToken(entry.EncryptedAPIKey, jwtSecret)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(dec)
}
