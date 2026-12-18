package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"net"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"whape-go/config"
	"whape-go/db"
	"whape-go/wa"
	"whape-go/workspace"
)

type otpRecord struct {
	Code            string
	PhoneCode       string
	Phone           string
	RequirePhoneOTP bool
	ExpiresAt       time.Time
	SentAt          time.Time
	Attempts        int
}

type rateWindow struct {
	Count   int
	ResetAt time.Time
}

var (
	otpMu          sync.Mutex
	otpStore       = make(map[string]*otpRecord)
	rateMu         sync.Mutex
	rateBuckets    = make(map[string]*rateWindow)
	autoReplyMu    sync.Mutex
	autoReplyLast  = make(map[string]time.Time)
	autoReplyHour  = make(map[string]*rateWindow)
	paymentMu      sync.Mutex
	usedPaymentIDs = make(map[string]time.Time)
)

func cryptoRandOTP() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(900000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", 100000+n.Int64()), nil
}

func allowRate(key string, limit int, window time.Duration) bool {
	now := time.Now()
	rateMu.Lock()
	defer rateMu.Unlock()
	if len(rateBuckets) > 5000 {
		for k, v := range rateBuckets {
			if now.After(v.ResetAt) {
				delete(rateBuckets, k)
			}
		}
	}
	b, ok := rateBuckets[key]
	if !ok || now.After(b.ResetAt) {
		rateBuckets[key] = &rateWindow{Count: 1, ResetAt: now.Add(window)}
		return true
	}
	if b.Count >= limit {
		return false
	}
	b.Count++
	return true
}

func canAutoReply(userID, target string) bool {
	key := userID + "|" + strings.TrimSpace(target)
	now := time.Now()
	autoReplyMu.Lock()
	defer autoReplyMu.Unlock()
	if last, ok := autoReplyLast[key]; ok && now.Sub(last) < 3*time.Second {
		return false
	}
	if hr, ok := autoReplyHour[key]; ok && !now.After(hr.ResetAt) && hr.Count >= 25 {
		return false
	}
	return true
}

func recordAutoReply(userID, target string) {
	key := userID + "|" + strings.TrimSpace(target)
	now := time.Now()
	autoReplyMu.Lock()
	defer autoReplyMu.Unlock()
	autoReplyLast[key] = now
	hr, ok := autoReplyHour[key]
	if !ok || now.After(hr.ResetAt) {
		autoReplyHour[key] = &rateWindow{Count: 1, ResetAt: now.Add(time.Hour)}
	} else {
		hr.Count++
	}
	if len(autoReplyLast) > 4000 {
		for k, ts := range autoReplyLast {
			if now.Sub(ts) > time.Hour {
				delete(autoReplyLast, k)
			}
		}
	}
}

func isOriginAllowedForKey(reqOrigin, allowedSpec string) bool {
	spec := strings.TrimSpace(allowedSpec)
	if spec == "" || spec == "*" || strings.TrimSpace(reqOrigin) == "" {
		return true
	}
	u, err := url.Parse(reqOrigin)
	reqHost := strings.ToLower(strings.TrimSpace(reqOrigin))
	if err == nil && u.Hostname() != "" {
		reqHost = strings.ToLower(u.Hostname())
	}
	for _, entry := range strings.Split(spec, ",") {
		e := strings.ToLower(strings.TrimSpace(entry))
		if e == "" {
			continue
		}
		if e == "*" {
			return true
		}
		if eu, err := url.Parse(e); err == nil && eu.Hostname() != "" {
			e = strings.ToLower(eu.Hostname())
		}
		e = strings.TrimPrefix(e, "*.")
		if reqHost == e || strings.HasSuffix(reqHost, "."+e) {
			return true
		}
	}
	return false
}

var allowedOrigins = map[string]bool{
	"http://localhost:5173":       true,
	"http://localhost:5175":       true,
	"http://localhost:3000":       true,
	"https://5araang.in":          true,
	"https://www.5araang.in":      true,
	"https://admin.5araang.in":    true,
	"https://wa.5araang.in":       true,
	"https://wapi.5araang.in":     true,
	"https://api.5araang.in":      true,
	"https://whape.5araang.in":    true,
	"https://www.whape.5araang.in": true,
	"https://sms.5araang.in":      true,
	"https://qrwalla.in":          true,
	"https://www.qrwalla.in":      true,
}

type geoInfo struct {
	City    string
	Country string
}

var (
	visitorMu      sync.Mutex
	recentVisitMap = make(map[string]time.Time)
	geoCacheMap    = make(map[string]geoInfo)
)

func normalizeIP(raw string) string {
	ip := strings.TrimSpace(raw)
	if ip == "" || strings.EqualFold(ip, "unknown") {
		return ""
	}
	if host, _, err := net.SplitHostPort(ip); err == nil {
		ip = host
	}
	ip = strings.Trim(ip, "[]")
	ip = strings.TrimPrefix(strings.ToLower(ip), "::ffff:")
	return strings.TrimSpace(ip)
}

func isPrivateOrLoopbackIP(raw string) bool {
	ipStr := normalizeIP(raw)
	if ipStr == "" {
		return false
	}
	if ipStr == "localhost" {
		return true
	}
	parsed := net.ParseIP(ipStr)
	if parsed == nil {
		return false
	}
	return parsed.IsLoopback() || parsed.IsPrivate() || parsed.IsLinkLocalUnicast() || parsed.IsUnspecified()
}

func extractClientIP(r *http.Request) string {
	direct := []string{
		r.Header.Get("CF-Connecting-IP"),
		r.Header.Get("True-Client-IP"),
		r.Header.Get("X-Real-IP"),
	}
	for _, c := range direct {
		ip := normalizeIP(c)
		if ip != "" && !isPrivateOrLoopbackIP(ip) {
			return ip
		}
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		for _, p := range parts {
			ip := normalizeIP(p)
			if ip != "" && !isPrivateOrLoopbackIP(ip) {
				return ip
			}
		}
		if len(parts) > 0 {
			if ip := normalizeIP(parts[0]); ip != "" {
				return ip
			}
		}
	}
	for _, c := range direct {
		if ip := normalizeIP(c); ip != "" {
			return ip
		}
	}
	return normalizeIP(r.RemoteAddr)
}

func resolveGeoIP(ip string) geoInfo {
	if ip == "" || isPrivateOrLoopbackIP(ip) {
		return geoInfo{}
	}
	visitorMu.Lock()
	if cached, ok := geoCacheMap[ip]; ok {
		visitorMu.Unlock()
		return cached
	}
	visitorMu.Unlock()

	client := &http.Client{Timeout: 1800 * time.Millisecond}
	resp, err := client.Get("https://ipwho.is/" + url.PathEscape(ip))
	if err == nil && resp != nil {
		defer resp.Body.Close()
		var data struct {
			Success     bool   `json:"success"`
			City        string `json:"city"`
			CountryCode string `json:"country_code"`
		}
		if json.NewDecoder(resp.Body).Decode(&data) == nil && data.Success {
			g := geoInfo{City: strings.TrimSpace(data.City), Country: strings.TrimSpace(data.CountryCode)}
			visitorMu.Lock()
			if len(geoCacheMap) > 1000 {
				geoCacheMap = make(map[string]geoInfo)
			}
			geoCacheMap[ip] = g
			visitorMu.Unlock()
			return g
		}
	}
	return geoInfo{}
}

func normalizeWhapePage(raw string) string {
	p := strings.TrimSpace(raw)
	if p == "" {
		p = "/"
	}
	p = strings.TrimPrefix(strings.TrimPrefix(p, "https://"), "http://")
	for _, prefix := range []string{"www.whape.5araang.in", "whape.5araang.in", "www.whape.dev", "whape.dev"} {
		if strings.HasPrefix(strings.ToLower(p), prefix) {
			p = p[len(prefix):]
		}
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return "whape.5araang.in" + p
}

func detectVisitSource(referrer, ua string) string {
	ref := strings.ToLower(strings.TrimSpace(referrer))
	if ref != "" && ref != "direct" {
		switch {
		case strings.Contains(ref, "instagram"):
			return "Instagram"
		case strings.Contains(ref, "google."):
			return "Google"
		case strings.Contains(ref, "chatgpt"):
			return "ChatGPT"
		case strings.Contains(ref, "gemini"):
			return "Gemini"
		case strings.Contains(ref, "whatsapp"):
			return "WhatsApp"
		case strings.Contains(ref, "youtube") || strings.Contains(ref, "youtu.be"):
			return "YouTube"
		case strings.Contains(ref, "linkedin"):
			return "LinkedIn"
		case strings.Contains(ref, "twitter") || strings.Contains(ref, "x.com") || strings.Contains(ref, "t.co"):
			return "Twitter / X"
		case strings.Contains(ref, "github"):
			return "GitHub"
		case strings.Contains(ref, "5araang.in"):
			return "5araang.in"
		}
		if u, err := url.Parse(referrer); err == nil && u.Hostname() != "" {
			return strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
		}
	}
	u := strings.ToLower(ua)
	switch {
	case strings.Contains(u, "instagram"):
		return "Instagram"
	case strings.Contains(u, "whatsapp"):
		return "WhatsApp"
	case strings.Contains(u, "telegram"):
		return "Telegram"
	}
	return "Direct"
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func safeEq(a, b string) bool {
	if a == "" || b == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func signJWT(secret, id, email, role, plan string) (string, error) {
	claims := jwt.MapClaims{
		"id":    id,
		"email": email,
		"role":  role,
		"plan":  plan,
		"exp":   time.Now().Add(30 * 24 * time.Hour).Unix(),
	}
	t := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return t.SignedString([]byte(secret))
}

func verifyJWT(r *http.Request, secret string) (jwt.MapClaims, error) {
	raw := ""
	if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		raw = strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
	} else if h := r.Header.Get("X-Auth-Token"); h != "" {
		raw = strings.TrimSpace(h)
	}
	if raw == "" || len(raw) > 2048 {
		return nil, fmt.Errorf("missing token")
	}
	tok, err := jwt.Parse(raw, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method")
		}
		return []byte(secret), nil
	}, jwt.WithValidMethods([]string{"HS256"}))
	if err != nil || !tok.Valid {
		return nil, fmt.Errorf("invalid token")
	}
	claims, ok := tok.Claims.(jwt.MapClaims)
	if !ok {
		return nil, fmt.Errorf("invalid claims")
	}
	uid := strings.TrimSpace(fmt.Sprint(claims["id"]))
	if uid == "" || uid == "<nil>" {
		return nil, fmt.Errorf("invalid subject")
	}
	if strings.EqualFold(fmt.Sprint(claims["role"]), "banned") {
		return nil, fmt.Errorf("account suspended")
	}
	return claims, nil
}

func main() {
	cfg := config.Load()
	cwd, _ := os.Getwd()
	database := db.New(cfg.SupabaseURL, cfg.SupabaseKey)
	waMgr := wa.NewManager(cwd)
	wsMgr := workspace.NewManager(cwd)
	accStore := workspace.NewAccountStore(wsMgr.RootDir)
	serverAIKeys := workspace.ServerAIKeys{
		DefaultProvider: cfg.AIDefaultProvider,
		GroqKey:         cfg.GroqAPIKey,
		GeminiKey:       cfg.GeminiAPIKey,
		OpenAIKey:       cfg.OpenAIAPIKey,
		DeepSeekKey:     cfg.DeepSeekAPIKey,
		OpenRouterKey:   cfg.OpenRouterAPIKey,
	}

	waMgr.OnIncomingMessage = func(userID, chatJID, phone, pushName, text string) {
		_, isNew, err := wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", text)
		if err != nil {
			log.Printf("[WS %s] Failed to log incoming message: %v", userID, err)
			return
		}
		replyTarget := chatJID
		if replyTarget == "" {
			replyTarget = phone
		}
		if !canAutoReply(userID, replyTarget) {
			log.Printf("[WS %s] Auto-reply rate limited for %s (anti-loop guard)", userID, replyTarget)
			return
		}
		actions, matchedName := wsMgr.RunIncomingWorkflow(userID, replyTarget, phone, pushName, text, isNew)

		// If no rule matched, check if user enabled Fallback AI (skipping contacts in Human Handover)
		if len(actions) == 0 {
			aiCfg, aiErr := wsMgr.GetAIConfig(userID)
			if aiErr == nil && aiCfg.Enabled {
				_, handoverActive := wsMgr.GetContactHistoryAndHandover(userID, replyTarget, phone)
				if !handoverActive {
					actions = []workspace.ExecutionAction{{
						Type:       "ai_reply",
						AIPrompt:   "",
						SourceName: "AI Assistant",
					}}
					matchedName = "AI Assistant"
				}
			}
		}
		if len(actions) == 0 {
			return
		}
		preStats, statsErr := database.GetUserStats(userID, true)
		if statsErr != nil || (!preStats.IsUnlimited && preStats.RemainingToday <= 0) {
			return
		}
		sentAny := false
		for _, act := range actions {
			if act.DelaySec > 0 {
				time.Sleep(time.Duration(act.DelaySec) * time.Second)
			}
			dest := replyTarget
			outText := act.Text
			isCustomerReply := act.Type == "reply" || act.Type == "ai_reply"

			if act.Type == "notify_team" && act.Target != "" {
				dest = act.Target
			} else if act.Type == "ai_reply" {
				history, handoverActive := wsMgr.GetContactHistoryAndHandover(userID, replyTarget, phone)
				if handoverActive {
					continue
				}
				// Exclude the just-appended current incoming message from history to avoid duplication
				if len(history) > 0 && history[len(history)-1].Direction == "in" {
					history = history[:len(history)-1]
				}
				aiRes, aiErr := wsMgr.GenerateAIReply(userID, text, history, act.AIPrompt, serverAIKeys, true)
				if aiErr != nil {
					log.Printf("[WS %s] AI reply failed for %s: %v", userID, replyTarget, aiErr)
					continue
				}
				outText = aiRes.Reply
				if aiRes.Handover {
					teamMembers := wsMgr.SetContactHandover(userID, replyTarget, phone, true)
					for _, tm := range teamMembers {
						if tm.Active && tm.Phone != "" {
							alert := fmt.Sprintf("*Human Handover Requested*\nCustomer: %s (%s)\nMessage: %s", pushName, phone, text)
							_, _, _, _ = waMgr.SendMessage(userID, tm.Phone, alert, false, true)
						}
					}
				}
			}

			if strings.TrimSpace(outText) == "" {
				continue
			}
			msgID, disp, _, sendErr := waMgr.SendMessage(userID, dest, outText, false, true)
			if sendErr != nil {
				log.Printf("[WS %s] Action '%s' (%s) failed for %s: %v", userID, matchedName, act.Type, dest, sendErr)
				continue
			}
			sentAny = true
			_, _ = database.CheckAndIncrementQuota(userID, true)
			if isCustomerReply {
				_, _, _ = wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "auto", outText)
			}
			database.LogMessage(userID, disp, "[Auto: "+matchedName+"] "+outText, "delivered", msgID, "")
			log.Printf("[WS %s] Executed '%s' (%s) -> %s (msgId=%s)", userID, matchedName, act.Type, dest, msgID)
		}
		if sentAny {
			recordAutoReply(userID, replyTarget)
		}
	}

	mux := http.NewServeMux()

	// Health & Root
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"status":      "UP",
			"service":     "Whape WhatsApp Gateway (Go)",
			"environment": cfg.NodeEnv,
			"port":        cfg.Port,
			"timestamp":   time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"service":       "Whape WhatsApp Developer Gateway (Go)",
			"status":        "ONLINE",
			"version":       "2.0.0-go",
			"documentation": "https://whape.5araang.in/docs",
			"timestamp":     time.Now().UTC().Format(time.RFC3339),
		})
	})

	// ---------------- PUBLIC / DEVELOPER API (/api/v1) ----------------
	mux.HandleFunc("GET /api/v1/status", func(w http.ResponseWriter, r *http.Request) {
		pool := waMgr.GetAdminPoolStatus()
		status := "INITIALIZING"
		if pool["ready"] == true {
			status = "ONLINE"
		}
		writeJSON(w, 200, map[string]any{
			"service":   "WhatsApp Developer Gateway (Go)",
			"status":    status,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	handleSend := func(w http.ResponseWriter, r *http.Request, forceChannel bool) {
		rawKey := r.Header.Get("X-API-Key")
		if rawKey == "" {
			rawKey = strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
		}
		validated, err := database.ValidateApiKey(rawKey)
		if err != nil || validated == nil {
			writeJSON(w, 401, map[string]any{"success": false, "error": "Invalid or revoked API key."})
			return
		}
		if validated.User.Role == "banned" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Account suspended by administrator."})
			return
		}
		reqOrigin := r.Header.Get("Origin")
		if reqOrigin == "" {
			reqOrigin = r.Header.Get("Referer")
		}
		if !isOriginAllowedForKey(reqOrigin, validated.AllowedOrigins) {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Origin not permitted for this API key."})
			return
		}

		var body struct {
			Phone     string `json:"phone"`
			To        string `json:"to"`
			ChannelID string `json:"channelId"`
			Channel   string `json:"channel"`
			Message   string `json:"message"`
			Text      string `json:"text"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		target := body.ChannelID
		if target == "" {
			target = body.Channel
		}
		if target == "" {
			target = body.Phone
		}
		if target == "" {
			target = body.To
		}
		msg := body.Message
		if msg == "" {
			msg = body.Text
		}
		if len(strings.TrimSpace(target)) < 5 || strings.TrimSpace(msg) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Valid phone/channelId and message are required."})
			return
		}
		if len(msg) > workspace.MaxMessageLength {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Message exceeds maximum allowed length (4000 characters)."})
			return
		}

		userID := validated.User.ID
		hasOwn := waMgr.HasUserSession(userID)
		preStats, err := database.GetUserStats(userID, hasOwn)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to check quota."})
			return
		}
		if !preStats.IsUnlimited && preStats.RemainingToday <= 0 {
			writeJSON(w, 429, map[string]any{
				"success": false,
				"error":   fmt.Sprintf("Daily limit of %d messages reached.", preStats.Limit),
				"quota": map[string]any{
					"plan":           preStats.Profile.Plan,
					"dailyLimit":     preStats.Limit,
					"usedToday":      preStats.UsedToday,
					"remainingToday": 0,
				},
			})
			return
		}

		isChannel := forceChannel || body.ChannelID != "" || body.Channel != "" || strings.HasSuffix(target, "@newsletter")
		msgID, disp, _, sendErr := waMgr.SendMessage(userID, target, strings.TrimSpace(msg), isChannel, hasOwn)
		if sendErr != nil {
			database.LogMessage(userID, target, msg, "failed", "", sendErr.Error())
			errCode := 231
			code := "WHATSAPP_DISCONNECTED"
			contactURL := "https://whape.5araang.in/workspace"
			if de, ok := wa.IsDisconnectedErr(sendErr); ok {
				errCode = de.ErrorCode
				code = de.Code
				contactURL = de.ContactURL
			}
			writeJSON(w, 503, map[string]any{
				"success":      false,
				"errorCode":    errCode,
				"code":         code,
				"error":        sendErr.Error(),
				"contactUrl":   contactURL,
				"supportUrl":   "https://whape.5araang.in/contact",
				"quotaCharged": false,
				"quota": map[string]any{
					"plan":           preStats.Profile.Plan,
					"dailyLimit":     preStats.Limit,
					"usedToday":      preStats.UsedToday,
					"remainingToday": preStats.RemainingToday,
				},
			})
			return
		}

		q, _ := database.CheckAndIncrementQuota(userID, hasOwn)
		database.LogMessage(userID, disp, msg, "delivered", msgID, "")
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"status":    "delivered",
			"recipient": disp,
			"isChannel": isChannel,
			"messageId": msgID,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
			"quota": map[string]any{
				"plan":           q.Plan,
				"dailyLimit":     q.Limit,
				"usedToday":      q.Used,
				"remainingToday": q.Remaining,
			},
		})
	}

	mux.HandleFunc("POST /api/v1/send", func(w http.ResponseWriter, r *http.Request) { handleSend(w, r, false) })
	mux.HandleFunc("POST /api/v1/channel/send", func(w http.ResponseWriter, r *http.Request) { handleSend(w, r, true) })

	// ---------------- AUTH (/api/auth) ----------------
	mux.HandleFunc("GET /api/auth/check-username", func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		if !allowRate("check_user_ip:"+ip, 60, time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many checks. Slow down a moment."})
			return
		}
		raw := r.URL.Query().Get("username")
		res := accStore.CheckUsername(raw, "")
		writeJSON(w, 200, map[string]any{
			"success":     true,
			"valid":       res.Valid,
			"available":   res.Available,
			"username":    res.Username,
			"reason":      res.Reason,
			"suggestions": res.Suggestions,
		})
	})

	mux.HandleFunc("POST /api/auth/lookup", func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		if !allowRate("auth_lookup_ip:"+ip, 30, 5*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many requests. Please wait a moment."})
			return
		}
		var body struct {
			Identifier string `json:"identifier"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		ident := strings.TrimSpace(body.Identifier)
		if ident == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Enter your email or phone number."})
			return
		}
		rec, idType := accStore.FindByIdentifier(ident)
		if rec != nil {
			writeJSON(w, 200, map[string]any{
				"success":        true,
				"exists":         true,
				"identifierType": idType,
				"maskedEmail":    workspace.MaskEmail(rec.Email),
				"hasUsername":    rec.Username != "",
				"hasPhone":       rec.Phone != "",
				"hasAddress":     rec.Address.IsComplete(),
			})
			return
		}
		// Fallback check against existing Supabase profiles for email sign-ins created earlier
		if strings.Contains(ident, "@") {
			if prof := database.FindProfileByEmail(ident); prof != nil {
				writeJSON(w, 200, map[string]any{
					"success":        true,
					"exists":         true,
					"identifierType": "email",
					"maskedEmail":    workspace.MaskEmail(prof.Email),
					"hasUsername":    false,
					"hasPhone":       false,
					"hasAddress":     false,
				})
				return
			}
		}
		writeJSON(w, 200, map[string]any{
			"success":        true,
			"exists":         false,
			"identifierType": idType,
		})
	})

	mux.HandleFunc("POST /api/auth/send-otp", func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		if !allowRate("otp_send_ip:"+ip, 6, 10*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many verification requests. Please wait a few minutes."})
			return
		}
		var body struct {
			Identifier string `json:"identifier"`
			Email      string `json:"email"`
			Phone      string `json:"phone"`
			Username   string `json:"username"`
			IsNewUser  bool   `json:"isNewUser"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)

		email := strings.ToLower(strings.TrimSpace(body.Email))
		phone := workspace.NormalizePhone(body.Phone)
		ident := strings.TrimSpace(body.Identifier)

		// If existing user typed a phone number (or email) in identifier, resolve their linked email & phone
		var existingAcc *workspace.AccountRecord
		if ident != "" {
			existingAcc, _ = accStore.FindByIdentifier(ident)
			if existingAcc != nil {
				if email == "" {
					email = existingAcc.Email
				}
				if phone == "" {
					phone = existingAcc.Phone
				}
			} else if strings.Contains(ident, "@") && email == "" {
				email = strings.ToLower(ident)
			} else if phone == "" {
				phone = workspace.NormalizePhone(ident)
			}
		}
		if existingAcc == nil && email != "" {
			existingAcc = accStore.FindByEmail(email)
		}

		// Strict duplicate / second-account prevention for new registrations
		existingSupabase := database.FindProfileByEmail(email)
		if body.IsNewUser {
			if dupField, _ := accStore.FindDuplicate(email, phone, ""); dupField != "" {
				msg := "An account already exists with this " + dupField + ". Creating a second account is not allowed — please sign in instead."
				writeJSON(w, 409, map[string]any{"success": false, "code": "DUPLICATE_ACCOUNT", "error": msg})
				return
			}
			if existingSupabase != nil {
				writeJSON(w, 409, map[string]any{
					"success": false,
					"code":    "DUPLICATE_ACCOUNT",
					"error":   "An account already exists with this email. Creating a second account is not allowed — please sign in instead.",
				})
				return
			}
			if !strings.Contains(email, "@") || len(email) > 180 {
				writeJSON(w, 400, map[string]any{"success": false, "error": "A valid email address is required."})
				return
			}
			if phone == "" || len(phone) < 10 {
				writeJSON(w, 400, map[string]any{"success": false, "error": "A valid WhatsApp/phone number is required."})
				return
			}
			if body.Username != "" {
				uCheck := accStore.CheckUsername(body.Username, "")
				if !uCheck.Valid || !uCheck.Available {
					writeJSON(w, 400, map[string]any{"success": false, "error": uCheck.Reason, "suggestions": uCheck.Suggestions})
					return
				}
			}
		} else if existingAcc == nil && existingSupabase == nil && (body.Username != "" || body.Phone != "") {
			if !strings.Contains(email, "@") || len(email) > 180 {
				writeJSON(w, 400, map[string]any{"success": false, "error": "A valid email address is required."})
				return
			}
			if phone == "" || len(phone) < 10 {
				writeJSON(w, 400, map[string]any{"success": false, "error": "A valid phone number is required."})
				return
			}
			if accStore.IsPhoneTaken(phone, "") {
				writeJSON(w, 409, map[string]any{"success": false, "code": "DUPLICATE_ACCOUNT", "error": "This phone number is already registered. Second accounts are not allowed."})
				return
			}
			if body.Username != "" {
				uCheck := accStore.CheckUsername(body.Username, "")
				if !uCheck.Valid || !uCheck.Available {
					writeJSON(w, 400, map[string]any{"success": false, "error": uCheck.Reason, "suggestions": uCheck.Suggestions})
					return
				}
			}
		}

		if !strings.Contains(email, "@") || len(email) > 180 {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Account not found for that phone number. Please create a new account with your email and username."})
			return
		}

		now := time.Now()
		otpMu.Lock()
		for k, v := range otpStore {
			if now.After(v.ExpiresAt) {
				delete(otpStore, k)
			}
		}
		if prev, ok := otpStore[email]; ok && now.Sub(prev.SentAt) < 55*time.Second {
			otpMu.Unlock()
			writeJSON(w, 429, map[string]any{"success": false, "error": "Please wait 60 seconds before requesting another code.", "retryAfter": 60})
			return
		}
		code, err := cryptoRandOTP()
		if err != nil {
			otpMu.Unlock()
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not generate verification code."})
			return
		}
		phoneCode, _ := cryptoRandOTP()
		otpMu.Unlock()

		// 1. Send Email OTP via Resend
		if cfg.ResendAPIKey != "" {
			payload, _ := json.Marshal(map[string]any{
				"from":    cfg.ResendFrom,
				"to":      []string{email},
				"subject": fmt.Sprintf("%s is your Whape verification code", code),
				"html":    fmt.Sprintf("<p>Your Whape email verification code is <strong>%s</strong>. Valid for 10 minutes.</p>", code),
			})
			req, _ := http.NewRequest("POST", "https://api.resend.com/emails", bytes.NewReader(payload))
			req.Header.Set("Authorization", "Bearer "+cfg.ResendAPIKey)
			req.Header.Set("Content-Type", "application/json")
			resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
			if err != nil || resp.StatusCode >= 400 {
				writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to send verification email."})
				return
			}
			resp.Body.Close()
		}

		// 2. Send WhatsApp OTP from Whape gateway to verify the user's phone number
		phoneOtpSent := false
		requirePhoneOtp := false
		if phone != "" {
			if adm := waMgr.PickBestAdmin(); adm != nil {
				waMsg := fmt.Sprintf("*%s* is your Whape WhatsApp verification code. Valid for 10 minutes.", phoneCode)
				if _, _, waErr := adm.Send(phone, waMsg, false, 0, 0); waErr == nil {
					phoneOtpSent = true
					// Require verifying BOTH email & phone on new signups or unverified phone numbers
					if body.IsNewUser || existingAcc == nil || !existingAcc.PhoneVerified {
						requirePhoneOtp = true
					}
				} else {
					log.Printf("[AUTH] WhatsApp OTP dispatch failed for %s: %v", phone, waErr)
				}
			}
		}

		otpMu.Lock()
		otpStore[email] = &otpRecord{
			Code:            code,
			PhoneCode:       phoneCode,
			Phone:           phone,
			RequirePhoneOTP: requirePhoneOtp,
			ExpiresAt:       now.Add(10 * time.Minute),
			SentAt:          now,
			Attempts:        0,
		}
		otpMu.Unlock()

		msg := "Verification code sent to " + workspace.MaskEmail(email)
		if phoneOtpSent {
			msg = "Verification codes sent to " + workspace.MaskEmail(email) + " and WhatsApp (" + phone + ")"
		}
		writeJSON(w, 200, map[string]any{
			"success":         true,
			"email":           email,
			"maskedEmail":     workspace.MaskEmail(email),
			"phone":           phone,
			"phoneOtpSent":    phoneOtpSent,
			"requirePhoneOtp": requirePhoneOtp,
			"message":         msg,
			"cooldownSeconds": 60,
		})
	})

	mux.HandleFunc("POST /api/auth/verify-otp", func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		if !allowRate("otp_verify_ip:"+ip, 15, 10*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many failed verification attempts. Try again later."})
			return
		}
		var body struct {
			Identifier  string                   `json:"identifier"`
			Email       string                   `json:"email"`
			Phone       string                   `json:"phone"`
			Username    string                   `json:"username"`
			Address     workspace.BillingAddress `json:"address"`
			SkipAddress bool                     `json:"skipAddress"`
			OTP         string                   `json:"otp"`
			PhoneOTP    string                   `json:"phoneOtp"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(body.Email))
		if email == "" && strings.TrimSpace(body.Identifier) != "" {
			if rec, _ := accStore.FindByIdentifier(body.Identifier); rec != nil {
				email = rec.Email
			} else if strings.Contains(body.Identifier, "@") {
				email = strings.ToLower(strings.TrimSpace(body.Identifier))
			}
		}
		otp := strings.TrimSpace(body.OTP)
		phoneOtp := strings.TrimSpace(body.PhoneOTP)

		otpMu.Lock()
		rec := otpStore[email]
		if rec == nil || time.Now().After(rec.ExpiresAt) {
			delete(otpStore, email)
			otpMu.Unlock()
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid or expired verification code."})
			return
		}
		if rec.Attempts >= 5 {
			delete(otpStore, email)
			otpMu.Unlock()
			writeJSON(w, 429, map[string]any{"success": false, "error": "Code locked after too many failed tries. Request a new code."})
			return
		}

		emailOk := safeEq(rec.Code, otp)
		phoneOk := rec.PhoneCode != "" && safeEq(rec.PhoneCode, phoneOtp)
		// For existing users where dual OTP isn't mandatory, allow entering either Email OTP or WhatsApp OTP in main box
		if !rec.RequirePhoneOTP && !emailOk && rec.PhoneCode != "" && safeEq(rec.PhoneCode, otp) {
			emailOk = true
			phoneOk = true
		}

		if !emailOk || (rec.RequirePhoneOTP && !phoneOk) {
			rec.Attempts++
			if rec.Attempts >= 5 {
				delete(otpStore, email)
			}
			otpMu.Unlock()
			errMsg := "Invalid or expired verification code."
			if emailOk && rec.RequirePhoneOTP && !phoneOk {
				errMsg = "Invalid WhatsApp verification code. Please check the code sent by Whape."
			}
			writeJSON(w, 400, map[string]any{"success": false, "error": errMsg})
			return
		}
		verifiedPhone := rec.Phone
		phoneWasVerified := phoneOk
		// Single-use: consume OTP immediately on success
		delete(otpStore, email)
		otpMu.Unlock()

		prof, err := database.ResolveUser(email)
		if err != nil {
			log.Printf("[AUTH] ResolveUser error: %v", err)
			writeJSON(w, 500, map[string]any{"success": false, "error": "Authentication failed."})
			return
		}
		if prof.Role == "banned" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Account suspended."})
			return
		}

		finalPhone := body.Phone
		if finalPhone == "" {
			finalPhone = verifiedPhone
		}

		// Persist / merge account metadata (username, phone, verified flags, optional billing address)
		savedAcc, accErr := accStore.UpsertAccount(workspace.AccountRecord{
			UserID:         prof.ID,
			Email:          prof.Email,
			Phone:          finalPhone,
			PhoneVerified:  phoneWasVerified,
			EmailVerified:  true,
			Username:       body.Username,
			Address:        body.Address,
			AddressSkipped: body.SkipAddress && !body.Address.IsComplete(),
		})
		if accErr != nil {
			writeJSON(w, 409, map[string]any{"success": false, "code": "DUPLICATE_ACCOUNT", "error": accErr.Error()})
			return
		}

		tok, _ := signJWT(cfg.JwtSecret, prof.ID, prof.Email, prof.Role, prof.Plan)
		writeJSON(w, 200, map[string]any{
			"success": true,
			"token":   tok,
			"user": map[string]any{
				"id":             prof.ID,
				"email":          prof.Email,
				"role":           prof.Role,
				"plan":           prof.Plan,
				"daily_limit":    prof.DailyLimit,
				"phone":          savedAcc.Phone,
				"phoneVerified":  savedAcc.PhoneVerified,
				"emailVerified":  savedAcc.EmailVerified,
				"username":       savedAcc.Username,
				"address":        savedAcc.Address,
				"hasAddress":     savedAcc.Address.IsComplete(),
				"addressSkipped": savedAcc.AddressSkipped,
			},
		})
	})

	// ---------------- USER ROUTES (/api/user) ----------------
	requireUser := func(next func(http.ResponseWriter, *http.Request, jwt.MapClaims)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			claims, err := verifyJWT(r, cfg.JwtSecret)
			if err != nil {
				writeJSON(w, 401, map[string]any{"success": false, "error": "Unauthorized: Valid JWT required."})
				return
			}
			next(w, r, claims)
		}
	}

	mux.HandleFunc("GET /api/user/profile", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		prof, err := database.ResolveUser(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load profile."})
			return
		}
		acc := accStore.FindByUserID(uid)
		if acc == nil {
			acc = accStore.FindByEmail(prof.Email)
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof, "account": acc})
	}))

	mux.HandleFunc("GET /api/user/account", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		acc := accStore.FindByUserID(uid)
		if acc == nil {
			acc = accStore.FindByEmail(fmt.Sprint(c["email"]))
		}
		writeJSON(w, 200, map[string]any{"success": true, "account": acc})
	}))

	mux.HandleFunc("PUT /api/user/account", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		email := strings.ToLower(strings.TrimSpace(fmt.Sprint(c["email"])))
		var body struct {
			Phone    string                   `json:"phone"`
			Username string                   `json:"username"`
			Address  workspace.BillingAddress `json:"address"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid request body."})
			return
		}
		saved, err := accStore.UpsertAccount(workspace.AccountRecord{
			UserID:   uid,
			Email:    email,
			Phone:    body.Phone,
			Username: body.Username,
			Address:  body.Address,
		})
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "account": saved, "hasAddress": saved.Address.IsComplete()})
	}))

	mux.HandleFunc("GET /api/user/stats", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		stats, err := database.GetUserStats(uid, waMgr.HasUserSession(uid))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":        true,
			"profile":        stats.Profile,
			"limit":          stats.Limit,
			"isUnlimited":    stats.IsUnlimited,
			"hasOwnDevice":   stats.HasOwnDevice,
			"deviceMode":     stats.DeviceMode,
			"usedToday":      stats.UsedToday,
			"remainingToday": stats.RemainingToday,
			"totalSent":      stats.TotalSent,
		})
	}))

	mux.HandleFunc("GET /api/user/keys", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		keys, err := database.GetUserKeys(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "keys": keys})
	}))

	mux.HandleFunc("POST /api/user/keys", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body struct {
			Name           string `json:"name"`
			AllowedDomains string `json:"allowed_domains"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		raw, rec, err := database.CreateApiKey(fmt.Sprint(c["id"]), body.Name, body.AllowedDomains)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "apiKey": raw, "keyRecord": rec})
	}))

	mux.HandleFunc("DELETE /api/user/keys/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = database.RevokeApiKey(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	mux.HandleFunc("GET /api/user/logs", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		lim, _ := strconv.Atoi(r.URL.Query().Get("limit"))
		logs, _ := database.GetUserLogs(fmt.Sprint(c["id"]), lim)
		writeJSON(w, 200, map[string]any{"success": true, "logs": logs})
	}))

	mux.HandleFunc("GET /api/user/device/status", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		st := waMgr.GetUserStatus(uid)
		st["success"] = true
		writeJSON(w, 200, st)
	}))

	mux.HandleFunc("GET /api/user/device/qr", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		s := waMgr.GetUserSession(uid, true)
		for i := 0; i < 20; i++ {
			st := s.Status()
			if st["ready"] == true || st["hasQr"] == true {
				st["success"] = true
				writeJSON(w, 200, st)
				return
			}
			time.Sleep(300 * time.Millisecond)
		}
		st := s.Status()
		st["success"] = true
		writeJSON(w, 200, st)
	}))

	handleUserResetQr := requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		waMgr.DisconnectUser(uid)
		s := waMgr.GetUserSession(uid, true)
		for i := 0; i < 20; i++ {
			st := s.Status()
			if st["ready"] == true || st["hasQr"] == true {
				st["success"] = true
				st["reset"] = true
				writeJSON(w, 200, st)
				return
			}
			time.Sleep(300 * time.Millisecond)
		}
		st := s.Status()
		st["success"] = true
		st["reset"] = true
		writeJSON(w, 200, st)
	})
	mux.HandleFunc("POST /api/user/device/refresh-qr", handleUserResetQr)
	mux.HandleFunc("POST /api/user/device/reset", handleUserResetQr)

	mux.HandleFunc("POST /api/user/device/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		waMgr.DisconnectUser(fmt.Sprint(c["id"]))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	mux.HandleFunc("POST /api/user/upgrade", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if fmt.Sprint(c["role"]) != "admin" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Direct plan upgrades are disabled. Complete Razorpay checkout."})
			return
		}
		var body struct{ Plan string `json:"plan"` }
		_ = json.NewDecoder(r.Body).Decode(&body)
		uid := fmt.Sprint(c["id"])
		prof, err := database.UpgradeUserPlan(uid, body.Plan, waMgr.HasUserSession(uid))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof})
	}))

	mux.HandleFunc("POST /api/user/cancel-plan", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		prof, err := database.UpgradeUserPlan(uid, "free", waMgr.HasUserSession(uid))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof})
	}))

	// ---------------- WORKSPACE ROUTES (/api/workspace — per-user JSON folders) ----------------
	mux.HandleFunc("GET /api/workspace/overview", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		ov, err := wsMgr.GetOverview(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "workspace": ov})
	}))

	mux.HandleFunc("PUT /api/workspace/profile", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body workspace.BusinessProfile
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveProfile(uid, body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": saved})
	}))

	// Direct message send from Workspace Home (no API key needed for normal users)
	mux.HandleFunc("POST /api/workspace/send", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Phone     string `json:"phone"`
			Message   string `json:"message"`
			Name      string `json:"name"`
			IsChannel bool   `json:"isChannel"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		target := strings.TrimSpace(body.Phone)
		msg := strings.TrimSpace(body.Message)
		if len(target) < 5 || msg == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Recipient phone and message are required."})
			return
		}
		hasOwn := waMgr.HasUserSession(uid)
		preStats, err := database.GetUserStats(uid, hasOwn)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to check daily quota."})
			return
		}
		if !preStats.IsUnlimited && preStats.RemainingToday <= 0 {
			writeJSON(w, 429, map[string]any{"success": false, "error": fmt.Sprintf("Daily limit of %d messages reached.", preStats.Limit)})
			return
		}
		sendTarget := wsMgr.ResolveReplyTarget(uid, target)
		msgID, disp, mode, sendErr := waMgr.SendMessage(uid, sendTarget, msg, body.IsChannel, hasOwn)
		if sendErr != nil {
			database.LogMessage(uid, target, msg, "failed", "", sendErr.Error())
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		q, _ := database.CheckAndIncrementQuota(uid, hasOwn)
		database.LogMessage(uid, disp, msg, "delivered", msgID, "")
		if !body.IsChannel {
			_, _, _ = wsMgr.AppendChatMessage(uid, disp, body.Name, "out", msg)
		}
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"messageId": msgID,
			"recipient": disp,
			"mode":      mode,
			"quota": map[string]any{
				"plan":           q.Plan,
				"dailyLimit":     q.Limit,
				"usedToday":      q.Used,
				"remainingToday": q.Remaining,
			},
		})
	}))

	// Automations CRUD
	mux.HandleFunc("GET /api/workspace/automations", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.ListAutomations(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "automations": items})
	}))

	mux.HandleFunc("POST /api/workspace/automations", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.Automation
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveAutomation(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "automation": saved})
	}))

	mux.HandleFunc("PUT /api/workspace/automations/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.Automation
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		body.ID = r.PathValue("id")
		saved, err := wsMgr.SaveAutomation(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "automation": saved})
	}))

	mux.HandleFunc("DELETE /api/workspace/automations/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if err := wsMgr.DeleteAutomation(fmt.Sprint(c["id"]), r.PathValue("id")); err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// CRM Products & Contacts / Chats
	mux.HandleFunc("GET /api/workspace/crm", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		crm, err := wsMgr.GetCRM(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "crm": crm})
	}))

	mux.HandleFunc("POST /api/workspace/crm/products", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.Product
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveProduct(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "product": saved})
	}))

	mux.HandleFunc("DELETE /api/workspace/crm/products/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = wsMgr.DeleteProduct(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	mux.HandleFunc("POST /api/workspace/crm/contacts", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.CRMContact
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.UpsertContact(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "contact": saved})
	}))

	mux.HandleFunc("DELETE /api/workspace/crm/contacts/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = wsMgr.DeleteContact(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	mux.HandleFunc("POST /api/workspace/crm/reply", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Phone   string `json:"phone"`
			Name    string `json:"name"`
			Message string `json:"message"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		msg := strings.TrimSpace(body.Message)
		if strings.TrimSpace(body.Phone) == "" || msg == "" || len(msg) > workspace.MaxMessageLength {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Valid phone and message required"})
			return
		}
		hasOwn := waMgr.HasUserSession(uid)
		preStats, err := database.GetUserStats(uid, hasOwn)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to check daily quota."})
			return
		}
		if !preStats.IsUnlimited && preStats.RemainingToday <= 0 {
			writeJSON(w, 429, map[string]any{"success": false, "error": fmt.Sprintf("Daily limit of %d messages reached.", preStats.Limit)})
			return
		}
		replyTarget := wsMgr.ResolveReplyTarget(uid, body.Phone)
		msgID, disp, _, sendErr := waMgr.SendMessage(uid, replyTarget, msg, false, hasOwn)
		if sendErr != nil {
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		_, _ = database.CheckAndIncrementQuota(uid, hasOwn)
		database.LogMessage(uid, disp, msg, "delivered", msgID, "")
		contact, _, _ := wsMgr.AppendChatMessage(uid, disp, body.Name, "out", msg)
		writeJSON(w, 200, map[string]any{"success": true, "contact": contact, "messageId": msgID})
	}))

	// Broadcasts
	mux.HandleFunc("GET /api/workspace/broadcasts", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.ListBroadcasts(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "broadcasts": items})
	}))

	mux.HandleFunc("POST /api/workspace/broadcasts", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Name              string `json:"name"`
			Message           string `json:"message"`
			AudienceTag       string `json:"audienceTag"`
			IncludeStopFooter bool   `json:"includeStopFooter"`
			DailyLimit        int    `json:"dailyLimit"`
			SendNow           bool   `json:"sendNow"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		if strings.TrimSpace(body.Message) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Broadcast message is required."})
			return
		}
		if body.DailyLimit <= 0 {
			body.DailyLimit = 100
		}
		if body.DailyLimit > 500 {
			body.DailyLimit = 500
		}
		if body.AudienceTag == "" {
			body.AudienceTag = "all"
		}
		hasOwn := waMgr.HasUserSession(uid)
		maxAllowed := body.DailyLimit
		if body.SendNow {
			preStats, err := database.GetUserStats(uid, hasOwn)
			if err != nil {
				writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to check daily quota."})
				return
			}
			if !preStats.IsUnlimited {
				if preStats.RemainingToday <= 0 {
					writeJSON(w, 429, map[string]any{"success": false, "error": fmt.Sprintf("Daily limit of %d messages reached.", preStats.Limit)})
					return
				}
				if preStats.RemainingToday < maxAllowed {
					maxAllowed = preStats.RemainingToday
				}
			}
		}
		crm, _ := wsMgr.GetCRM(uid)
		var recipients []workspace.CRMContact
		for _, ct := range crm.Contacts {
			if !ct.OptedIn || ct.Unsubscribed {
				continue
			}
			if body.AudienceTag != "all" && !strings.EqualFold(ct.Tag, body.AudienceTag) {
				continue
			}
			recipients = append(recipients, ct)
			if len(recipients) >= maxAllowed {
				break
			}
		}

		finalText := strings.TrimSpace(body.Message)
		if body.IncludeStopFooter && !strings.Contains(strings.ToUpper(finalText), "STOP") {
			finalText += "\n\nReply STOP to unsubscribe."
		}

		camp := workspace.BroadcastCampaign{
			Name:              strings.TrimSpace(body.Name),
			Message:           finalText,
			AudienceTag:       body.AudienceTag,
			IncludeStopFooter: body.IncludeStopFooter,
			DailyLimit:        body.DailyLimit,
			TotalRecipients:   len(recipients),
			Status:            "draft",
		}
		if camp.Name == "" {
			camp.Name = "Broadcast " + time.Now().Format("02 Jan 15:04")
		}
		if body.SendNow && len(recipients) > 0 {
			camp.Status = "queued"
			camp.SentAt = time.Now().UTC().Format(time.RFC3339)
		}
		saved, err := wsMgr.SaveBroadcast(uid, camp)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}

		if body.SendNow && len(recipients) > 0 {
			go func(bc workspace.BroadcastCampaign, targets []workspace.CRMContact) {
				hasOwn := waMgr.HasUserSession(uid)
				sent, failed := 0, 0
				for _, ct := range targets {
					msgID, disp, _, sendErr := waMgr.SendMessage(uid, ct.Phone, bc.Message, false, hasOwn)
					if sendErr != nil {
						failed++
						database.LogMessage(uid, ct.Phone, bc.Message, "failed", "", sendErr.Error())
					} else {
						sent++
						_, _ = database.CheckAndIncrementQuota(uid, hasOwn)
						database.LogMessage(uid, disp, bc.Message, "delivered", msgID, "")
						_, _, _ = wsMgr.AppendChatMessage(uid, disp, ct.Name, "out", bc.Message)
					}
				}
				bc.SentCount = sent
				bc.FailedCount = failed
				if failed == 0 {
					bc.Status = "completed"
				} else if sent > 0 {
					bc.Status = "partial"
				} else {
					bc.Status = "failed"
				}
				_, _ = wsMgr.SaveBroadcast(uid, bc)
			}(saved, recipients)
		}

		writeJSON(w, 200, map[string]any{"success": true, "broadcast": saved})
	}))

	mux.HandleFunc("DELETE /api/workspace/broadcasts/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = wsMgr.DeleteBroadcast(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// Team
	mux.HandleFunc("GET /api/workspace/team", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.ListTeam(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "team": items})
	}))

	mux.HandleFunc("POST /api/workspace/team", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.TeamMember
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveTeamMember(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "member": saved})
	}))

	mux.HandleFunc("DELETE /api/workspace/team/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = wsMgr.DeleteTeamMember(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// Communities
	mux.HandleFunc("GET /api/workspace/community", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.ListCommunities(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "communities": items})
	}))

	mux.HandleFunc("POST /api/workspace/community", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.Community
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveCommunity(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "community": saved})
	}))

	mux.HandleFunc("POST /api/workspace/community/{id}/announce", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		commID := r.PathValue("id")
		var body struct {
			Text     string `json:"text"`
			GroupJID string `json:"groupJid"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Text) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Announcement text required"})
			return
		}
		reached := 0
		if strings.TrimSpace(body.GroupJID) != "" {
			hasOwn := waMgr.HasUserSession(uid)
			if preStats, statsErr := database.GetUserStats(uid, hasOwn); statsErr == nil && (preStats.IsUnlimited || preStats.RemainingToday > 0) {
				if _, _, _, sendErr := waMgr.SendMessage(uid, body.GroupJID, body.Text, strings.HasSuffix(body.GroupJID, "@newsletter"), hasOwn); sendErr == nil {
					_, _ = database.CheckAndIncrementQuota(uid, hasOwn)
					reached = 1
				}
			}
		}
		updated, err := wsMgr.AddCommunityUpdate(uid, commID, body.Text, reached)
		if err != nil {
			writeJSON(w, 404, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "community": updated})
	}))

	mux.HandleFunc("DELETE /api/workspace/community/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		_ = wsMgr.DeleteCommunity(fmt.Sprint(c["id"]), r.PathValue("id"))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// AI Replies Settings & Live Sandbox Test (Groq, Gemini Flash-Lite, OpenAI, DeepSeek, OpenRouter + BYOK)
	mux.HandleFunc("GET /api/workspace/ai", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		safe, err := wsMgr.GetSafeAIConfig(fmt.Sprint(c["id"]), serverAIKeys)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load AI settings."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "ai": safe})
	}))

	mux.HandleFunc("PUT /api/workspace/ai", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.AIConfigUpdate
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid request body."})
			return
		}
		safe, err := wsMgr.SaveAIConfig(fmt.Sprint(c["id"]), body, serverAIKeys)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not save AI settings."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "ai": safe})
	}))

	mux.HandleFunc("POST /api/workspace/ai/test", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		if !allowRate("ai_test:"+uid, 20, 5*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many test messages. Please wait a minute."})
			return
		}
		var body struct {
			Message     string `json:"message"`
			ExtraPrompt string `json:"extraPrompt"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Message) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Enter a sample customer message to test."})
			return
		}
		res, err := wsMgr.GenerateAIReply(uid, body.Message, nil, body.ExtraPrompt, serverAIKeys, false)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "result": res})
	}))

	// ---------------- ADMIN ROUTES (/api/admin) ----------------
	requireAdmin := func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			ip := extractClientIP(r)
			if cfg.AdminSecret == "" {
				writeJSON(w, 503, map[string]any{"success": false, "error": "Admin access not configured."})
				return
			}
			key := r.Header.Get("X-Admin-Key")
			if key == "" {
				key = strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
			}
			if !safeEq(key, cfg.AdminSecret) {
				if !allowRate("admin_fail:"+ip, 10, 15*time.Minute) {
					writeJSON(w, 429, map[string]any{"success": false, "error": "Too many failed attempts."})
					return
				}
				writeJSON(w, 403, map[string]any{"success": false, "error": "Forbidden: Admin key required."})
				return
			}
			next(w, r)
		}
	}

	mux.HandleFunc("POST /api/admin/whape/ping", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			SessionID    string `json:"sessionId"`
			Page         string `json:"page"`
			Referrer     string `json:"referrer"`
			UserAgent    string `json:"userAgent"`
			Country      string `json:"country"`
			City         string `json:"city"`
			SkipDbInsert bool   `json:"skipDbInsert"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)

		ip := extractClientIP(r)
		if body.SkipDbInsert || ip == "157.51.207.199" || isPrivateOrLoopbackIP(ip) {
			writeJSON(w, 200, map[string]any{"success": true, "recorded": false})
			return
		}

		cleanPage := normalizeWhapePage(body.Page)
		dedupKey := body.SessionID + "|" + cleanPage
		if body.SessionID == "" {
			dedupKey = ip + "|" + cleanPage
		}

		now := time.Now()
		visitorMu.Lock()
		for k, ts := range recentVisitMap {
			if now.Sub(ts) > 10*time.Minute {
				delete(recentVisitMap, k)
			}
		}
		if lastTs, exists := recentVisitMap[dedupKey]; exists && now.Sub(lastTs) < 5*time.Minute {
			visitorMu.Unlock()
			writeJSON(w, 200, map[string]any{"success": true, "recorded": false})
			return
		}
		recentVisitMap[dedupKey] = now
		visitorMu.Unlock()

		country := strings.TrimSpace(body.Country)
		if country == "" {
			country = strings.TrimSpace(r.Header.Get("CF-IPCountry"))
		}
		city := strings.TrimSpace(body.City)
		if city == "" {
			if rawCity := r.Header.Get("CF-IPCity"); rawCity != "" {
				if dec, err := url.QueryUnescape(rawCity); err == nil {
					city = strings.TrimSpace(dec)
				} else {
					city = strings.TrimSpace(rawCity)
				}
			}
		}
		if (country == "" || city == "") && ip != "" {
			geo := resolveGeoIP(ip)
			if country == "" {
				country = geo.Country
			}
			if city == "" {
				city = geo.City
			}
		}

		ua := strings.TrimSpace(body.UserAgent)
		if ua == "" {
			ua = r.Header.Get("User-Agent")
		}
		ref := strings.TrimSpace(body.Referrer)
		if ref == "" {
			ref = "Direct"
		}

		visitRow := map[string]any{
			"page":       cleanPage,
			"referrer":   ref,
			"source":     detectVisitSource(ref, ua),
			"country":    country,
			"city":       city,
			"ip":         ip,
			"useragent":  ua,
			"created_at": now.UTC().Format(time.RFC3339),
		}
		go func() {
			if err := database.RecordVisit(visitRow); err != nil {
				log.Printf("[WHAPE VISIT INSERT ERROR] %v", err)
			}
		}()

		writeJSON(w, 200, map[string]any{"success": true, "recorded": true, "ip": ip})
	})

	mux.HandleFunc("GET /api/admin/whatsapp/status", requireAdmin(func(w http.ResponseWriter, r *http.Request) {
		pool := waMgr.GetAdminPoolStatus()
		pool["success"] = true
		pool["pool"] = waMgr.GetAdminPoolStatus()
		writeJSON(w, 200, pool)
	}))

	mux.HandleFunc("GET /api/admin/whatsapp/qr", requireAdmin(func(w http.ResponseWriter, r *http.Request) {
		slot := waMgr.GetOrCreateAdminSlot(r.URL.Query().Get("slotId"))
		_ = slot.Init()
		for i := 0; i < 20; i++ {
			st := slot.Status()
			if st["ready"] == true || st["hasQr"] == true {
				st["success"] = true
				st["slotId"] = slot.ID
				st["pool"] = waMgr.GetAdminPoolStatus()
				writeJSON(w, 200, st)
				return
			}
			time.Sleep(300 * time.Millisecond)
		}
		st := slot.Status()
		st["success"] = true
		st["slotId"] = slot.ID
		writeJSON(w, 200, st)
	}))

	mux.HandleFunc("POST /api/admin/whatsapp/refresh-qr", requireAdmin(func(w http.ResponseWriter, r *http.Request) {
		slot := waMgr.GetOrCreateAdminSlot(r.URL.Query().Get("slotId"))
		slot.Logout()
		_ = slot.Init()
		for i := 0; i < 20; i++ {
			st := slot.Status()
			if st["ready"] == true || st["hasQr"] == true {
				st["success"] = true
				st["slotId"] = slot.ID
				st["pool"] = waMgr.GetAdminPoolStatus()
				writeJSON(w, 200, st)
				return
			}
			time.Sleep(300 * time.Millisecond)
		}
		st := slot.Status()
		st["success"] = true
		st["slotId"] = slot.ID
		writeJSON(w, 200, st)
	}))

	mux.HandleFunc("POST /api/admin/whatsapp/logout", requireAdmin(func(w http.ResponseWriter, r *http.Request) {
		slot := waMgr.GetOrCreateAdminSlot(r.URL.Query().Get("slotId"))
		slot.Logout()
		writeJSON(w, 200, map[string]any{"success": true, "slotId": slot.ID})
	}))

	// ---------------- PAYMENTS (/api/payments) ----------------
	mux.HandleFunc("GET /api/payments/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"success":      true,
			"upiId":        cfg.MerchantUPIID,
			"merchantName": cfg.MerchantName,
			"planAmount":   cfg.BasicPriceINR,
			"basicPrice":   cfg.BasicPriceINR,
			"proPrice":     cfg.ProPriceINR,
		})
	})

	mux.HandleFunc("GET /api/payments/razorpay/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{
			"success":    true,
			"keyId":      cfg.RazorpayKeyID,
			"planAmount": cfg.BasicPriceINR,
			"basicPrice": cfg.BasicPriceINR,
			"proPrice":   cfg.ProPriceINR,
			"currency":   "INR",
			"name":       cfg.MerchantName,
			"isAutoPay":  true,
		})
	})

	mux.HandleFunc("POST /api/payments/razorpay/verify-subscription", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if cfg.RazorpayKeySecret == "" {
			writeJSON(w, 503, map[string]any{"success": false, "error": "Payments are not configured."})
			return
		}
		var body struct {
			Plan           string                   `json:"plan"`
			PaymentID      string                   `json:"razorpay_payment_id"`
			SubID          string                   `json:"razorpay_subscription_id"`
			Signature      string                   `json:"razorpay_signature"`
			BillingAddress workspace.BillingAddress `json:"billingAddress"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		body.PaymentID = strings.TrimSpace(body.PaymentID)
		body.SubID = strings.TrimSpace(body.SubID)
		body.Signature = strings.TrimSpace(body.Signature)
		if body.PaymentID == "" || body.SubID == "" || body.Signature == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Missing payment verification fields."})
			return
		}
		mac := hmac.New(sha256.New, []byte(cfg.RazorpayKeySecret))
		mac.Write([]byte(body.PaymentID + "|" + body.SubID))
		expected := hex.EncodeToString(mac.Sum(nil))
		if !safeEq(expected, body.Signature) {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid signature"})
			return
		}

		// Prevent payment replay across requests or accounts
		paymentMu.Lock()
		if _, alreadyUsed := usedPaymentIDs[body.PaymentID]; alreadyUsed {
			paymentMu.Unlock()
			writeJSON(w, 409, map[string]any{"success": false, "error": "Payment already verified."})
			return
		}
		usedPaymentIDs[body.PaymentID] = time.Now()
		paymentMu.Unlock()

		// Cross-verify payment amount via Razorpay API to prevent plan tampering
		verifiedPlan := "basic"
		if strings.EqualFold(strings.TrimSpace(body.Plan), "pro") {
			verifiedPlan = "pro"
		}
		if cfg.RazorpayKeyID != "" {
			req, _ := http.NewRequest("GET", "https://api.razorpay.com/v1/payments/"+url.PathEscape(body.PaymentID), nil)
			req.SetBasicAuth(cfg.RazorpayKeyID, cfg.RazorpayKeySecret)
			resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
			if err != nil || resp == nil || resp.StatusCode >= 400 {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Unable to verify payment with Razorpay."})
				return
			}
			defer resp.Body.Close()
			var payInfo struct {
				Status string `json:"status"`
				Amount int    `json:"amount"` // in paise
			}
			if json.NewDecoder(resp.Body).Decode(&payInfo) != nil || (payInfo.Status != "captured" && payInfo.Status != "authorized") {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Payment not captured."})
				return
			}
			amountINR := float64(payInfo.Amount) / 100.0
			if amountINR >= cfg.ProPriceINR {
				verifiedPlan = "pro"
			} else if amountINR >= cfg.BasicPriceINR {
				verifiedPlan = "basic"
			} else {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Payment amount below plan minimum."})
				return
			}
		}

		uid := fmt.Sprint(c["id"])
		if body.BillingAddress.IsComplete() {
			_, _ = accStore.SaveAddress(uid, fmt.Sprint(c["email"]), body.BillingAddress)
		}
		prof, err := database.UpgradeUserPlan(uid, verifiedPlan, waMgr.HasUserSession(uid))
		if err != nil {
			log.Printf("[PAYMENTS] UpgradeUserPlan error: %v", err)
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not activate plan."})
			return
		}
		acc := accStore.FindByUserID(uid)
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof, "account": acc})
	}))

	// Security Headers, Body Size Limit & CORS Wrapper
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		if cfg.NodeEnv == "production" {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			w.Header().Set("Cache-Control", "no-store")
		}

		origin := r.Header.Get("Origin")
		if origin != "" {
			w.Header().Add("Vary", "Origin")
			if allowedOrigins[origin] || cfg.NodeEnv != "production" {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Access-Control-Allow-Credentials", "true")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key, X-Admin-Key, X-Auth-Token, X-Worker-Secret, X-User-Id, X-User-Email")
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			}
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		// Cap incoming request bodies at 1 MB to protect against OOM DoS
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		mux.ServeHTTP(w, r)
	})

	addr := ":" + cfg.Port
	srv := &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       20 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	log.Printf("Whape Go Gateway running on %s", addr)
	if err := srv.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
