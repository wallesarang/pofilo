package workspace

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"mime/multipart"
	"net/http"
	"net/url"
	"os/exec"
	"strings"
	"time"
)

// TranscribeVoiceNoteAudio converts an incoming WhatsApp voice note (OGG/Opus) to plain text
// using Groq Whisper -> OpenAI Whisper -> OpenRouter audio-capable models (zero local ML RAM).
func (m *Manager) TranscribeVoiceNoteAudio(
	rawUID string,
	audioBytes []byte,
	mimeType string,
	jwtSecret string,
	serverKeys ServerAIKeys,
) (string, string, error) {
	if len(audioBytes) > 20*1024*1024 {
		return "", "", fmt.Errorf("voice note exceeds 20 MB limit")
	}
	if len(audioBytes) < 128 {
		return "", "", fmt.Errorf("voice note audio is empty")
	}

	eff := m.EffectiveServerKeys(serverKeys)
	// Early-access connector keys authorize text generation only.
	// Speech processing uses separately configured server speech credentials.
	groqKeys := eff.GroqKeys
	openaiKeys := eff.OpenAIKeys
	orKeys := eff.OpenRouterKeys

	// 1. Groq Whisper (fast & free tier friendly)
	for _, k := range mergeUniqueKeys(groqKeys, nil) {
		if txt, err := whisperMultipartTranscribe("https://api.groq.com/openai/v1/audio/transcriptions", k, "whisper-large-v3-turbo", audioBytes); err == nil && txt != "" {
			return txt, "groq-whisper", nil
		}
	}

	// 2. OpenAI Whisper
	for _, k := range mergeUniqueKeys(openaiKeys, nil) {
		if txt, err := whisperMultipartTranscribe("https://api.openai.com/v1/audio/transcriptions", k, "whisper-1", audioBytes); err == nil && txt != "" {
			return txt, "openai-whisper", nil
		}
	}

	// 3. OpenRouter audio-capable model (converts OGG -> WAV via ffmpeg first when available)
	wavBytes := audioBytes
	audioFormat := "ogg"
	if converted, cErr := convertAudioWithFFmpeg(audioBytes, []string{"-f", "wav", "-ar", "16000", "-ac", "1", "pipe:1"}); cErr == nil && len(converted) > 44 {
		wavBytes = converted
		audioFormat = "wav"
	}
	b64 := base64.StdEncoding.EncodeToString(wavBytes)
	audioModels := []string{"google/gemini-2.0-flash-001", "google/gemini-2.5-flash", "openai/gpt-4o-audio-preview"}
	var lastErr error
	for _, k := range mergeUniqueKeys(orKeys, nil) {
		for _, mdl := range audioModels {
			txt, err := openRouterAudioTranscribe(k, mdl, b64, audioFormat)
			if err == nil && txt != "" {
				return txt, "openrouter-audio", nil
			}
			lastErr = err
		}
	}

	if lastErr != nil {
		return "", "", lastErr
	}
	return "", "", fmt.Errorf("no speech-to-text provider succeeded for voice note")
}

func whisperMultipartTranscribe(endpoint, apiKey, model string, audioBytes []byte) (string, error) {
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, err := mw.CreateFormFile("file", "voice.ogg")
	if err != nil {
		return "", err
	}
	if _, err := fw.Write(audioBytes); err != nil {
		return "", err
	}
	_ = mw.WriteField("model", model)
	_ = mw.WriteField("response_format", "json")
	_ = mw.Close()

	req, err := http.NewRequest("POST", endpoint, &body)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	req.Header.Set("Content-Type", mw.FormDataContentType())

	resp, err := (&http.Client{Timeout: 20 * time.Second}).Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("whisper status %d: %s", resp.StatusCode, clipText(string(data), 140))
	}
	var parsed struct {
		Text string `json:"text"`
	}
	if err := json.Unmarshal(data, &parsed); err != nil {
		return "", err
	}
	return strings.TrimSpace(parsed.Text), nil
}

func openRouterAudioTranscribe(apiKey, model, audioBase64, format string) (string, error) {
	payload := map[string]any{
		"model":       model,
		"max_tokens":  180,
		"temperature": 0,
		"messages": []map[string]any{
			{
				"role": "user",
				"content": []map[string]any{
					{
						"type": "text",
						"text": "Transcribe the exact spoken words in this WhatsApp voice note. Return ONLY the plain text transcript.",
					},
					{
						"type": "input_audio",
						"input_audio": map[string]string{
							"data":   audioBase64,
							"format": format,
						},
					},
				},
			},
		},
	}
	b, _ := json.Marshal(payload)
	req, err := http.NewRequest("POST", "https://openrouter.ai/api/v1/chat/completions", bytes.NewReader(b))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	req.Header.Set("HTTP-Referer", "https://whape.5araang.in")
	req.Header.Set("X-Title", "Whape Voice Note STT")

	resp, err := (&http.Client{Timeout: 20 * time.Second}).Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("openrouter stt %d: %s", resp.StatusCode, clipText(string(data), 120))
	}
	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(data, &parsed); err != nil || len(parsed.Choices) == 0 {
		return "", fmt.Errorf("empty openrouter stt")
	}
	return strings.TrimSpace(parsed.Choices[0].Message.Content), nil
}

// SynthesizeVoiceNoteOGG converts an AI text reply into a native WhatsApp OGG/Opus PTT voice note
// with a calm slow cadence, duration in seconds, and 64-byte waveform bars.
func (m *Manager) SynthesizeVoiceNoteOGG(
	rawUID string,
	text string,
	jwtSecret string,
	serverKeys ServerAIKeys,
) ([]byte, uint32, []byte, error) {
	clean := strings.TrimSpace(strings.NewReplacer("*", "", "_", "", "`", "", "#", "").Replace(text))
	if clean == "" {
		return nil, 0, nil, fmt.Errorf("empty reply text for voice note")
	}
	clean = clipText(clean, 600)

	eff := m.EffectiveServerKeys(serverKeys)
	openaiKeys := append([]string{}, eff.OpenAIKeys...)

	var oggBytes []byte

	// 1. Primary: OpenAI TTS native Opus (calm 0.90x speed)
	for _, k := range mergeUniqueKeys(openaiKeys, nil) {
		if b, err := openAITTSOpus(k, clean); err == nil && len(b) > 256 {
			oggBytes = b
			break
		}
	}

	// 2. Universal zero-key fallback: Google TTS MP3 -> ffmpeg OGG/Opus (0.92x slow calm speed)
	if len(oggBytes) == 0 {
		mp3Bytes, err := fetchGoogleTTSMP3(clean)
		if err != nil || len(mp3Bytes) < 128 {
			return nil, 0, nil, fmt.Errorf("could not synthesize voice note audio: %v", err)
		}
		converted, convErr := convertAudioWithFFmpeg(mp3Bytes, []string{
			"-c:a", "libopus",
			"-b:a", "24k",
			"-ar", "16000",
			"-ac", "1",
			"-af", "atempo=0.92",
			"-f", "ogg",
			"pipe:1",
		})
		if convErr != nil || len(converted) < 128 {
			return nil, 0, nil, fmt.Errorf("ffmpeg opus encode failed: %v", convErr)
		}
		oggBytes = converted
	}

	words := len(strings.Fields(clean))
	durSec := uint32(math.Max(2, math.Round(float64(words)/2.1)))
	waveform := buildVoiceWaveform(oggBytes)
	return oggBytes, durSec, waveform, nil
}

func openAITTSOpus(apiKey, text string) ([]byte, error) {
	payload, _ := json.Marshal(map[string]any{
		"model":           "tts-1",
		"voice":           "nova",
		"input":           text,
		"response_format": "opus",
		"speed":           0.90,
	})
	req, err := http.NewRequest("POST", "https://api.openai.com/v1/audio/speech", bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(apiKey))
	req.Header.Set("Content-Type", "application/json")
	resp, err := (&http.Client{Timeout: 20 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("openai tts status %d", resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 4*1024*1024))
}

func splitTTSChunks(text string, maxLen int) []string {
	words := strings.Fields(text)
	var chunks []string
	var cur strings.Builder
	for _, w := range words {
		if cur.Len() > 0 && cur.Len()+1+len(w) > maxLen {
			chunks = append(chunks, cur.String())
			cur.Reset()
		}
		if cur.Len() > 0 {
			cur.WriteByte(' ')
		}
		cur.WriteString(w)
	}
	if cur.Len() > 0 {
		chunks = append(chunks, cur.String())
	}
	return chunks
}

func fetchGoogleTTSMP3(text string) ([]byte, error) {
	chunks := splitTTSChunks(text, 175)
	if len(chunks) == 0 {
		return nil, fmt.Errorf("empty text")
	}
	client := &http.Client{Timeout: 12 * time.Second}
	var full bytes.Buffer
	for _, chunk := range chunks {
		u := "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=" + url.QueryEscape(chunk)
		req, err := http.NewRequest("GET", u, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "Mozilla/5.0")
		resp, err := client.Do(req)
		if err != nil {
			return nil, err
		}
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 1024*1024))
		resp.Body.Close()
		if resp.StatusCode != 200 || len(b) < 100 {
			return nil, fmt.Errorf("tts fetch status %d", resp.StatusCode)
		}
		full.Write(b)
	}
	return full.Bytes(), nil
}

func convertAudioWithFFmpeg(inputBytes []byte, outArgs []string) ([]byte, error) {
	args := append([]string{"-hide_banner", "-loglevel", "error", "-i", "pipe:0"}, outArgs...)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "ffmpeg", args...)
	cmd.Stdin = bytes.NewReader(inputBytes)
	var outBuf, errBuf bytes.Buffer
	cmd.Stdout = &outBuf
	cmd.Stderr = &errBuf
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("%v (%s)", err, strings.TrimSpace(errBuf.String()))
	}
	return outBuf.Bytes(), nil
}

func buildVoiceWaveform(audioBytes []byte) []byte {
	wf := make([]byte, 64)
	if len(audioBytes) == 0 {
		for i := range wf {
			wf[i] = 25
		}
		return wf
	}
	step := len(audioBytes) / 64
	if step < 1 {
		step = 1
	}
	for i := 0; i < 64; i++ {
		idx := (i * step) % len(audioBytes)
		val := int(audioBytes[idx]) % 75
		wf[i] = byte(18 + val)
	}
	return wf
}
