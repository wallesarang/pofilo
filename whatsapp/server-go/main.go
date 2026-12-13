package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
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
)

type otpRecord struct {
	Code      string
	ExpiresAt time.Time
	Attempts  int
}

var (
	otpMu    sync.Mutex
	otpStore = make(map[string]*otpRecord)
)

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
	if raw == "" {
		return nil, fmt.Errorf("missing token")
	}
	tok, err := jwt.Parse(raw, func(t *jwt.Token) (any, error) {
		return []byte(secret), nil
	})
	if err != nil || !tok.Valid {
		return nil, fmt.Errorf("invalid token")
	}
	claims, ok := tok.Claims.(jwt.MapClaims)
	if !ok {
		return nil, fmt.Errorf("invalid claims")
	}
	return claims, nil
}

func main() {
	cfg := config.Load()
	cwd, _ := os.Getwd()
	database := db.New(cfg.SupabaseURL, cfg.SupabaseKey)
	waMgr := wa.NewManager(cwd)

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
	mux.HandleFunc("POST /api/auth/send-otp", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Email string `json:"email"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(body.Email))
		if !strings.Contains(email, "@") {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Valid email required."})
			return
		}
		code := fmt.Sprintf("%06d", 100000+rand.Intn(900000))
		otpMu.Lock()
		otpStore[email] = &otpRecord{Code: code, ExpiresAt: time.Now().Add(10 * time.Minute)}
		otpMu.Unlock()

		if cfg.ResendAPIKey != "" {
			payload, _ := json.Marshal(map[string]any{
				"from":    cfg.ResendFrom,
				"to":      []string{email},
				"subject": fmt.Sprintf("%s is your Whape verification code", code),
				"html":    fmt.Sprintf("<p>Your Whape verification code is <strong>%s</strong>. Valid for 10 minutes.</p>", code),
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
		writeJSON(w, 200, map[string]any{"success": true, "message": "Verification code sent to " + email, "cooldownSeconds": 60})
	})

	mux.HandleFunc("POST /api/auth/verify-otp", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Email string `json:"email"`
			OTP   string `json:"otp"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(body.Email))
		otp := strings.TrimSpace(body.OTP)

		otpMu.Lock()
		rec := otpStore[email]
		otpMu.Unlock()
		if rec == nil || time.Now().After(rec.ExpiresAt) || rec.Code != otp {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid or expired verification code."})
			return
		}

		prof, err := database.ResolveUser(email)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		if prof.Role == "banned" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Account suspended."})
			return
		}
		tok, _ := signJWT(cfg.JwtSecret, prof.ID, prof.Email, prof.Role, prof.Plan)
		writeJSON(w, 200, map[string]any{"success": true, "token": tok, "user": prof})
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
		prof, err := database.ResolveUser(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof})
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

	// ---------------- ADMIN ROUTES (/api/admin) ----------------
	requireAdmin := func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			key := r.Header.Get("X-Admin-Key")
			if key == "" {
				key = strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
			}
			if !safeEq(key, cfg.AdminSecret) {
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
		var body struct {
			Plan       string `json:"plan"`
			PaymentID  string `json:"razorpay_payment_id"`
			SubID      string `json:"razorpay_subscription_id"`
			Signature  string `json:"razorpay_signature"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		mac := hmac.New(sha256.New, []byte(cfg.RazorpayKeySecret))
		mac.Write([]byte(body.PaymentID + "|" + body.SubID))
		expected := hex.EncodeToString(mac.Sum(nil))
		if !safeEq(expected, body.Signature) {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid signature"})
			return
		}
		uid := fmt.Sprint(c["id"])
		prof, err := database.UpgradeUserPlan(uid, body.Plan, waMgr.HasUserSession(uid))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "profile": prof})
	}))

	// CORS Wrapper
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && (allowedOrigins[origin] || cfg.NodeEnv != "production") {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key, X-Admin-Key, X-Auth-Token, X-Worker-Secret, X-User-Id, X-User-Email")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		mux.ServeHTTP(w, r)
	})

	addr := ":" + cfg.Port
	log.Printf("🚀 Whape Go Gateway running on %s (whatsmeow + SQLite + Supabase)", addr)
	if err := http.ListenAndServe(addr, handler); err != nil {
		log.Fatal(err)
	}
}
