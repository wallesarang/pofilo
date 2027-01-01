package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strings"
	"time"
)

type ChatTurn struct {
	Role        string `json:"role"` // "user" | "assistant"
	Text        string `json:"text"`
	Provider    string `json:"provider,omitempty"`
	Model       string `json:"model,omitempty"`
	STTProvider string `json:"sttProvider,omitempty"`
	TTSEngine   string `json:"ttsEngine,omitempty"`
	TTSRate     int    `json:"ttsRate,omitempty"`
	DurationMs  int    `json:"durationMs,omitempty"`
	At          string `json:"at"`
}

type AIReplyResult struct {
	OK        bool   `json:"ok"`
	Provider  string `json:"provider"`
	Model     string `json:"model"`
	Text      string `json:"text"`
	LatencyMs int64  `json:"latencyMs"`
	Error     string `json:"error,omitempty"`
}

func maskKey(k string) string {
	s := strings.TrimSpace(k)
	if s == "" {
		return ""
	}
	if len(s) <= 10 {
		return "••••••••"
	}
	return s[:6] + "••••" + s[len(s)-4:]
}

func providerURLAndModel(provider string) (string, string) {
	switch strings.ToLower(strings.TrimSpace(provider)) {
	case "openai", "chatgpt":
		return "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"
	case "anthropic", "claude":
		return "https://api.anthropic.com/v1/messages", "claude-3-5-haiku-latest"
	case "deepseek":
		return "https://api.deepseek.com/chat/completions", "deepseek-chat"
	case "groq":
		return "https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile"
	case "gemini", "google":
		return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-2.0-flash"
	default:
		return "https://openrouter.ai/api/v1/chat/completions", "openrouter/free"
	}
}

func callAIModel(provider, model, apiKey, systemPrompt string, history []ChatTurn, userPrompt string) AIReplyResult {
	started := time.Now()
	prov := strings.ToLower(strings.TrimSpace(provider))
	if prov == "" {
		prov = "openrouter"
	}
	if prov == "chatgpt" {
		prov = "openai"
	}
	if prov == "claude" {
		prov = "anthropic"
	}
	endpoint, defModel := providerURLAndModel(prov)
	if strings.TrimSpace(model) == "" {
		model = defModel
	}
	if strings.TrimSpace(apiKey) == "" {
		return AIReplyResult{OK: false, Provider: "fallback", Error: "No API key configured"}
	}

	if prov == "anthropic" {
		var msgs []map[string]string
		for _, h := range history {
			if h.Text != "" {
				msgs = append(msgs, map[string]string{"role": h.Role, "content": h.Text})
			}
		}
		msgs = append(msgs, map[string]string{"role": "user", "content": userPrompt})
		payload := map[string]any{
			"model":      model,
			"max_tokens": 120,
			"system":     systemPrompt,
			"messages":   msgs,
		}
		b, _ := json.Marshal(payload)
		req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(b))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("x-api-key", strings.TrimSpace(apiKey))
		req.Header.Set("anthropic-version", "2023-06-01")
		resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req)
		if err != nil {
			return AIReplyResult{OK: false, Provider: "fallback", LatencyMs: time.Since(started).Milliseconds(), Error: err.Error()}
		}
		defer resp.Body.Close()
		data, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
		if resp.StatusCode >= 400 {
			return AIReplyResult{OK: false, Provider: "fallback", LatencyMs: time.Since(started).Milliseconds(), Error: fmt.Sprintf("HTTP %d", resp.StatusCode)}
		}
		var parsed struct {
			Content []struct {
				Text string `json:"text"`
			} `json:"content"`
		}
		_ = json.Unmarshal(data, &parsed)
		if len(parsed.Content) > 0 && strings.TrimSpace(parsed.Content[0].Text) != "" {
			return AIReplyResult{
				OK:        true,
				Provider:  "anthropic",
				Model:     model,
				Text:      cleanSpoken(parsed.Content[0].Text),
				LatencyMs: time.Since(started).Milliseconds(),
			}
		}
		return AIReplyResult{OK: false, Provider: "fallback", Error: "empty anthropic response"}
	}

	msgs := []map[string]string{{"role": "system", "content": systemPrompt}}
	for _, h := range history {
		if h.Text != "" {
			msgs = append(msgs, map[string]string{"role": h.Role, "content": h.Text})
		}
	}
	msgs = append(msgs, map[string]string{"role": "user", "content": userPrompt})

	payload := map[string]any{
		"model":       model,
		"max_tokens":  120,
		"temperature": 0.6,
		"messages":    msgs,
	}
	b, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	if prov == "openrouter" {
		req.Header.Set("HTTP-Referer", "http://localhost:3200")
		req.Header.Set("X-Title", "Whape Go Calling")
	}
	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req)
	if err != nil {
		return AIReplyResult{OK: false, Provider: "fallback", LatencyMs: time.Since(started).Milliseconds(), Error: err.Error()}
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
	if resp.StatusCode >= 400 {
		var eb struct {
			Error struct {
				Message string `json:"message"`
			} `json:"error"`
		}
		_ = json.Unmarshal(data, &eb)
		msg := eb.Error.Message
		if msg == "" {
			msg = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return AIReplyResult{OK: false, Provider: "fallback", LatencyMs: time.Since(started).Milliseconds(), Error: msg}
	}
	var parsed struct {
		Model   string `json:"model"`
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	_ = json.Unmarshal(data, &parsed)
	if len(parsed.Choices) > 0 && strings.TrimSpace(parsed.Choices[0].Message.Content) != "" {
		mdl := parsed.Model
		if mdl == "" {
			mdl = model
		}
		return AIReplyResult{
			OK:        true,
			Provider:  prov,
			Model:     mdl,
			Text:      cleanSpoken(parsed.Choices[0].Message.Content),
			LatencyMs: time.Since(started).Milliseconds(),
		}
	}
	return AIReplyResult{OK: false, Provider: "fallback", Error: "empty response"}
}

func cleanSpoken(s string) string {
	return strings.TrimSpace(strings.NewReplacer("*", "", "_", "", "`", "", "#", "").Replace(s))
}

func smartFallbackReply(userText, businessName string) string {
	q := strings.ToLower(strings.TrimSpace(userText))
	if businessName == "" {
		businessName = "Whape"
	}
	switch {
	case q == "":
		return fmt.Sprintf("Hello, thank you for calling %s. How can I help you today?", businessName)
	case strings.Contains(q, "price") || strings.Contains(q, "plan") || strings.Contains(q, "cost"):
		return fmt.Sprintf("For %s, we offer Free, Starter at 99 rupees per month, and Pro at 299 rupees per month. Would you like details on any plan?", businessName)
	case strings.Contains(q, "book") || strings.Contains(q, "slot") || strings.Contains(q, "appointment"):
		return "I can help book your slot right away. Please tell me your preferred date and time."
	case strings.Contains(q, "bye") || strings.Contains(q, "thank"):
		return fmt.Sprintf("Thank you for calling %s. Have a great day!", businessName)
	default:
		return fmt.Sprintf("I heard you say %s. Thank you for reaching %s, how else can I help you?", userText, businessName)
	}
}

// TranscribeWAV transcribes 16 kHz mono WAV audio via Groq Whisper -> OpenAI Whisper -> OpenRouter audio.
func TranscribeWAV(wav []byte, cfg CallingConfig) (string, string, error) {
	if len(wav) < 64 {
		return "", "none", fmt.Errorf("audio too short")
	}
	if cfg.GroqAPIKey != "" {
		if txt, err := callWhisper("https://api.groq.com/openai/v1/audio/transcriptions", cfg.GroqAPIKey, "whisper-large-v3-turbo", wav); err == nil && txt != "" {
			return txt, "groq-whisper", nil
		}
	}
	if cfg.OpenAIAPIKey != "" {
		if txt, err := callWhisper("https://api.openai.com/v1/audio/transcriptions", cfg.OpenAIAPIKey, "whisper-1", wav); err == nil && txt != "" {
			return txt, "openai-whisper", nil
		}
	}
	if cfg.OpenRouterKey != "" {
		b64 := base64.StdEncoding.EncodeToString(wav)
		for _, mdl := range []string{"google/gemini-2.0-flash-001", "google/gemini-2.5-flash"} {
			if txt, err := callOpenRouterSTT(cfg.OpenRouterKey, mdl, b64); err == nil && txt != "" {
				return txt, "openrouter-audio", nil
			}
		}
	}
	return "", "none", fmt.Errorf("configure a Groq, OpenAI, or funded OpenRouter key for live audio STT")
}

func callWhisper(endpoint, apiKey, model string, wav []byte) (string, error) {
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, _ := mw.CreateFormFile("file", "caller.wav")
	_, _ = fw.Write(wav)
	_ = mw.WriteField("model", model)
	_ = mw.WriteField("response_format", "json")
	_ = mw.Close()
	req, _ := http.NewRequest("POST", endpoint, &body)
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	req.Header.Set("Content-Type", mw.FormDataContentType())
	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 128*1024))
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("whisper status %d", resp.StatusCode)
	}
	var p struct {
		Text string `json:"text"`
	}
	_ = json.Unmarshal(data, &p)
	return strings.TrimSpace(p.Text), nil
}

func callOpenRouterSTT(apiKey, model, wavB64 string) (string, error) {
	payload := map[string]any{
		"model":      model,
		"max_tokens": 120,
		"messages": []map[string]any{
			{
				"role": "user",
				"content": []map[string]any{
					{"type": "text", "text": "Transcribe ONLY the spoken words in this audio. Return EMPTY if silence."},
					{"type": "input_audio", "input_audio": map[string]string{"data": wavB64, "format": "wav"}},
				},
			},
		},
	}
	b, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", "https://openrouter.ai/api/v1/chat/completions", bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	resp, err := (&http.Client{Timeout: 18 * time.Second}).Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 128*1024))
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("status %d", resp.StatusCode)
	}
	var p struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	_ = json.Unmarshal(data, &p)
	if len(p.Choices) == 0 {
		return "", fmt.Errorf("empty")
	}
	txt := strings.TrimSpace(p.Choices[0].Message.Content)
	if strings.EqualFold(txt, "EMPTY") {
		return "", fmt.Errorf("silence")
	}
	return txt, nil
}
