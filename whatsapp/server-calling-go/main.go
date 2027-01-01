package main

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/joho/godotenv"
	"github.com/purpshell/meowcaller"
)

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func corsWrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			u, err := url.Parse(origin)
			allowed := err == nil && (u.Scheme == "http" || u.Scheme == "https") &&
				(u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1" || u.Hostname() == "::1")
			for _, configured := range strings.Split(envOr("CALL_ALLOWED_ORIGINS", "https://whape.5araang.in"), ",") {
				if origin == strings.TrimSpace(configured) {
					allowed = true
				}
			}
			if !allowed {
				http.Error(w, "Origin not allowed", http.StatusForbidden)
				return
			}
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Add("Vary", "Origin")
		}
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(204)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 8<<20)
		next.ServeHTTP(w, r)
	})
}

func buildHandler(mgr *CallingManager, staticDir string) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"success": true,
			"service": "whape-calling-go",
			"wa":      mgr.Status(),
			"config":  mgr.SafeConfig(),
			"time":    time.Now().UTC().Format(time.RFC3339),
		})
	})

	// WhatsApp Connection
	mux.HandleFunc("GET /api/wa/status", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"success": true, "status": mgr.Status()})
	})
	mux.HandleFunc("POST /api/wa/connect", func(w http.ResponseWriter, r *http.Request) {
		st, err := mgr.Connect()
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "status": st})
	})
	mux.HandleFunc("POST /api/wa/pairing-code", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Phone string `json:"phone"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		p, code, err := mgr.RequestPairingCode(body.Phone)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "phone": p, "code": code})
	})
	mux.HandleFunc("POST /api/wa/disconnect", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			WipeSession bool `json:"wipeSession"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		writeJSON(w, 200, map[string]any{"success": true, "status": mgr.Disconnect(body.WipeSession)})
	})

	// VPS Sync & Companion Link
	mux.HandleFunc("POST /api/vps/sync", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
		var body map[string]string
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body"})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "vps": mgr.SyncVPSAccount(body)})
	})

	mux.HandleFunc("GET /api/vps/info", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"success": true, "vps": mgr.VPSInfo(), "wa": mgr.Status()})
	})
	mux.HandleFunc("POST /api/vps/link-device", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Method string `json:"method"`
			Phone  string `json:"phone"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		target := body.Phone
		if target == "" {
			target = fmt.Sprint(mgr.VPSInfo()["connectedPhone"])
		}
		if body.Method == "qr" {
			st, err := mgr.Connect()
			if err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
				return
			}
			writeJSON(w, 200, map[string]any{"success": true, "method": "qr", "status": st})
			return
		}
		p, code, err := mgr.RequestPairingCode(target)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success": true,
			"method":  "pairing",
			"phone":   p,
			"code":    code,
			"note":    "WhatsApp -> Linked Devices -> Link a Device -> Link with phone number instead -> enter this code.",
		})
	})

	// Config & AI Test
	mux.HandleFunc("GET /api/calls/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"success": true, "config": mgr.SafeConfig()})
	})
	mux.HandleFunc("PUT /api/calls/config", func(w http.ResponseWriter, r *http.Request) {
		var patch map[string]any
		_ = json.NewDecoder(r.Body).Decode(&patch)
		writeJSON(w, 200, map[string]any{"success": true, "config": mgr.UpdateConfig(patch)})
	})
	mux.HandleFunc("POST /api/calls/test-ai", func(w http.ResponseWriter, r *http.Request) {
		mgr.mu.RLock()
		cfg := mgr.config
		mgr.mu.RUnlock()
		ai := callAIModel(cfg.AIProvider, cfg.AIModel, mgr.activeAPIKey(cfg), cfg.SystemPrompt, nil, "Greet the caller warmly in 1 sentence.")
		if !ai.OK || ai.Text == "" {
			ai.Text = smartFallbackReply("", cfg.BusinessName)
		}
		tts := SynthesizeSlowPCM(ai.Text, cfg.TTSVoice, cfg.TTSRate)
		writeJSON(w, 200, map[string]any{
			"success": true,
			"ai":      ai,
			"tts": map[string]any{
				"engine":     tts.Engine,
				"voice":      tts.Voice,
				"rate":       tts.Rate,
				"pcmBytes":   len(tts.PCM),
				"durationMs": tts.DurationMs,
			},
			"audioWavBase64": base64.StdEncoding.EncodeToString(PCMToWAV(tts.PCM, meowcaller.SampleRate)),
		})
	})

	// Calls & SSE
	mux.HandleFunc("GET /api/calls", func(w http.ResponseWriter, r *http.Request) {
		snap := mgr.Snapshot()
		snap["success"] = true
		snap["wa"] = mgr.Status()
		writeJSON(w, 200, snap)
	})
	mux.HandleFunc("GET /api/calls/events", func(w http.ResponseWriter, r *http.Request) {
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "SSE unsupported", 500)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		ch := mgr.SubscribeSSE()
		defer mgr.UnsubscribeSSE(ch)

		initPayload, _ := json.Marshal(SSEEvent{Type: "snapshot", Timestamp: time.Now().UTC().Format(time.RFC3339), Payload: mgr.Snapshot()})
		fmt.Fprintf(w, "event: snapshot\ndata: %s\n\n", initPayload)
		flusher.Flush()

		ticker := time.NewTicker(20 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case <-ticker.C:
				fmt.Fprint(w, ": ping\n\n")
				flusher.Flush()
			case evt := <-ch:
				b, _ := json.Marshal(evt)
				fmt.Fprintf(w, "event: %s\ndata: %s\n\n", evt.Type, b)
				flusher.Flush()
			}
		}
	})

	mux.HandleFunc("POST /api/calls/{callId}/accept", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			SpeakText string `json:"speakText"`
			UseAI     *bool  `json:"useAi"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		useAI := body.UseAI == nil || *body.UseAI
		rec, err := mgr.AcceptCall(r.PathValue("callId"), body.SpeakText, useAI)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	mux.HandleFunc("POST /api/calls/{callId}/reject", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			SendReply   *bool  `json:"sendReply"`
			CustomReply string `json:"customReply"`
			UseAI       *bool  `json:"useAi"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		sendReply := body.SendReply == nil || *body.SendReply
		useAI := body.UseAI == nil || *body.UseAI
		rec, err := mgr.RejectCall(r.PathValue("callId"), sendReply, body.CustomReply, useAI)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	mux.HandleFunc("POST /api/calls/{callId}/speak", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Text string `json:"text"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		turn, wavB64, err := mgr.SpeakInCall(r.PathValue("callId"), body.Text)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "spoken": turn, "audioWavBase64": wavB64})
	})

	mux.HandleFunc("POST /api/calls/{callId}/turn", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Text        string `json:"text"`
			AudioBase64 string `json:"audioBase64"`
			CallerName  string `json:"callerName"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		var pcm []byte
		if body.AudioBase64 != "" {
			if raw, err := base64.StdEncoding.DecodeString(stripDataPrefix(body.AudioBase64)); err == nil {
				pcm = ExtractWAVPCM(raw)
			}
		}
		res, err := mgr.HandleAIVoiceTurn(r.PathValue("callId"), body.Text, pcm, body.CallerName, true)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, res)
	})

	mux.HandleFunc("POST /api/calls/ai-talk", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			SessionID   string `json:"sessionId"`
			Text        string `json:"text"`
			AudioBase64 string `json:"audioBase64"`
			CallerName  string `json:"callerName"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		sid := body.SessionID
		if sid == "" {
			sid = "desktop_mic"
		}
		var pcm []byte
		if body.AudioBase64 != "" {
			if raw, err := base64.StdEncoding.DecodeString(stripDataPrefix(body.AudioBase64)); err == nil {
				pcm = ExtractWAVPCM(raw)
			}
		}
		res, err := mgr.HandleAIVoiceTurn(sid, body.Text, pcm, body.CallerName, true)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, res)
	})

	mux.HandleFunc("POST /api/calls/ai-talk/reset", func(w http.ResponseWriter, r *http.Request) {
		mgr.mu.Lock()
		delete(mgr.micSessions, "desktop_mic")
		mgr.mu.Unlock()
		writeJSON(w, 200, map[string]any{"success": true})
	})

	mux.HandleFunc("POST /api/calls/{callId}/mute", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Muted bool `json:"muted"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		rec, err := mgr.MuteCall(r.PathValue("callId"), body.Muted)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	mux.HandleFunc("POST /api/calls/{callId}/hangup", func(w http.ResponseWriter, r *http.Request) {
		rec, err := mgr.HangupCall(r.PathValue("callId"))
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	mux.HandleFunc("POST /api/calls/place", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Phone     string `json:"phone"`
			SpeakText string `json:"speakText"`
			UseAI     *bool  `json:"useAi"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		useAI := body.UseAI == nil || *body.UseAI
		rec, err := mgr.PlaceCall(body.Phone, body.SpeakText, useAI)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	mux.HandleFunc("POST /api/calls/simulate", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Phone   string `json:"phone"`
			Name    string `json:"name"`
			IsVideo bool   `json:"isVideo"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		rec := mgr.SimulateIncomingCall(body.Phone, body.Name, body.IsVideo)
		writeJSON(w, 200, map[string]any{"success": true, "call": rec})
	})

	// Voice Call OTP
	mux.HandleFunc("POST /api/otp/call", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Phone    string `json:"phone"`
			Email    string `json:"email"`
			Simulate bool   `json:"simulate"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		res, err := mgr.TriggerVoiceCallOTP(body.Phone, body.Email, body.Simulate)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "otpCall": res})
	})
	mux.HandleFunc("POST /api/otp/verify", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Phone string `json:"phone"`
			Code  string `json:"code"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		ok, errMsg := mgr.VerifyVoiceCallOTP(body.Phone, body.Code)
		if !ok {
			writeJSON(w, 400, map[string]any{"success": false, "verified": false, "error": errMsg})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "verified": true, "phone": body.Phone})
	})

	// Serve shared Calling Console UI
	if staticDir != "" {
		mux.Handle("/", http.FileServer(http.Dir(staticDir)))
	}
	return corsWrap(mux)
}

func stripDataPrefix(s string) string {
	if idx := strings.Index(s, "base64,"); idx >= 0 {
		return s[idx+7:]
	}
	return strings.TrimSpace(s)
}

func main() {
	_ = godotenv.Load()
	root, _ := os.Getwd()
	port := envOr("PORT", "3200")
	mgr := NewCallingManager(root)

	staticDir := filepath.Join(root, "public")
	if _, err := os.Stat(staticDir); err != nil {
		staticDir = filepath.Join(root, "..", "server-calling", "public")
	}

	log.Printf("==========================================================")
	log.Printf("Whape Pure-Go Calling Server (meowcaller · Low RAM · No Call Reconnect)")
	log.Printf("Listening on : http://127.0.0.1:%s", port)
	log.Printf("==========================================================")
	if err := http.ListenAndServe("127.0.0.1:"+port, buildHandler(mgr, staticDir)); err != nil {
		log.Fatal(err)
	}
}
