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
	"html"
	"io"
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
	Code      string
	Phone     string
	ExpiresAt time.Time
	SentAt    time.Time
	Attempts  int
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
	if spec == "" || spec == "*" {
		return true
	}
	// Security fix: when allowed domains are restricted, do NOT bypass on missing Origin/Referer!
	if strings.TrimSpace(reqOrigin) == "" {
		return false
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
	"http://localhost:5173":        true,
	"http://localhost:5174":        true,
	"http://localhost:5175":        true,
	"http://localhost:3000":        true,
	"http://localhost:3100":        true,
	"http://127.0.0.1:5173":        true,
	"http://127.0.0.1:5174":        true,
	"http://127.0.0.1:3000":        true,
	"http://127.0.0.1:3100":        true,
	"https://5araang.in":           true,
	"https://www.5araang.in":       true,
	"https://admin.5araang.in":     true,
	"https://wa.5araang.in":        true,
	"https://wapi.5araang.in":      true,
	"https://api.5araang.in":       true,
	"https://whape.5araang.in":     true,
	"https://www.whape.5araang.in": true,
	"https://sms.5araang.in":       true,
	"https://qrwalla.in":           true,
	"https://www.qrwalla.in":       true,
}

func isLocalhostOrigin(origin string) bool {
	u, err := url.Parse(strings.TrimSpace(origin))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return false
	}
	h := strings.ToLower(u.Hostname())
	return h == "localhost" || h == "127.0.0.1"
}

func isAllowedOrigin(origin string) bool {
	o := strings.TrimRight(strings.TrimSpace(origin), "/")
	return allowedOrigins[o] || isLocalhostOrigin(o)
}

func pickSafeReturnOrigin(r *http.Request, fallback string) string {
	cand := strings.TrimRight(strings.TrimSpace(r.URL.Query().Get("returnOrigin")), "/")
	if cand == "" {
		cand = strings.TrimRight(strings.TrimSpace(r.Header.Get("Origin")), "/")
	}
	if cand != "" && isAllowedOrigin(cand) {
		return cand
	}
	return strings.TrimRight(fallback, "/")
}

func resolveRedirectURI(r *http.Request, defaultURI, callbackPath string) string {
	host := strings.ToLower(strings.TrimSpace(r.Host))
	if strings.HasPrefix(host, "localhost") || strings.HasPrefix(host, "127.0.0.1") {
		return "http://" + r.Host + callbackPath
	}
	return defaultURI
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
	eventBroker := workspace.NewEventBroker()

	hasAnyWhatsApp := func(uid string) bool {
		return waMgr.GetUserStatus(uid)["ready"] == true || wsMgr.HasMetaCloudConnected(uid)
	}

	sendReservedMetaOrQR := func(uid, target, message string, channel bool, metaPayload *workspace.MetaCloudSendPayload, receipt **db.QuotaResult) (string, string, string, error) {
		qrReady := waMgr.GetUserStatus(uid)["ready"] == true
		metaReady := wsMgr.HasMetaCloudConnected(uid)
		if !qrReady && !metaReady {
			return "", "", "", fmt.Errorf("Connect your WhatsApp (QR or Meta Verified Cloud API) in the workspace before sending")
		}
		ownKey := wsMgr.UsesOwnAIKey(uid)
		quota := &db.QuotaResult{Allowed: true, Limit: -1, Remaining: -1}
		if !ownKey {
			var err error
			quota, err = database.CheckAndIncrementQuota(uid, true)
			if err != nil {
				return "", "", "", err
			}
			if !quota.Allowed {
				return "", "", "", fmt.Errorf("Daily message limit reached")
			}
		}
		var id, recipient, mode string
		var sendErr error
		// Prefer Meta Verified Cloud API when connected & non-channel (supports native interactive buttons, lists, CTAs, templates!)
		if metaReady && !channel {
			p := workspace.MetaCloudSendPayload{
				To:   target,
				Type: "text",
				Text: message,
			}
			if metaPayload != nil {
				p = *metaPayload
				p.To = target
			}
			id, recipient, sendErr = wsMgr.SendMetaCloudMessage(uid, p)
			mode = "meta_cloud"
		} else if qrReady {
			id, recipient, mode, sendErr = waMgr.SendMessage(uid, target, message, channel, true)
		} else {
			sendErr = fmt.Errorf("WhatsApp Channels require QR WhatsApp connection")
		}
		if sendErr != nil {
			if !ownKey {
				if err := database.ReleaseQuota(quota); err != nil {
					log.Printf("[Quota] Release failed for %s: %v", uid, err)
				}
			}
		} else {
			wsMgr.RecordBYOKMessageSent(uid, "whatsapp", message)
			eventBroker.Publish(uid, "message_sent", map[string]any{
				"recipient": recipient,
				"mode":      mode,
				"messageId": id,
			})
		}
		if receipt != nil {
			*receipt = quota
		}
		return id, recipient, mode, sendErr
	}

	sendReserved := func(uid, target, message string, channel bool, receipt **db.QuotaResult) (string, string, string, error) {
		return sendReservedMetaOrQR(uid, target, message, channel, nil, receipt)
	}

	accStore := workspace.NewAccountStore(wsMgr.RootDir)
	serverAIKeys := workspace.ServerAIKeys{
		DefaultProvider:  cfg.AIDefaultProvider,
		PricePerReplyINR: cfg.AIPricePerReply,
		GroqKeys:         cfg.GroqAPIKeys,
		GeminiKeys:       cfg.GeminiAPIKeys,
		OpenAIKeys:       cfg.OpenAIAPIKeys,
		DeepSeekKeys:     cfg.DeepSeekAPIKeys,
		OpenRouterKeys:   cfg.OpenRouterAPIKeys,
		OpenRouterModels: cfg.OpenRouterModels,
	}

	waMgr.OnIncomingMessage = func(userID, chatJID, phone, pushName, text string) {
		_, isNew, err := wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", text)
		if err != nil {
			log.Printf("[WS %s] Failed to log incoming message: %v", userID, err)
			return
		}
		if isNew {
			// Sync brand-new leads to connected Google Sheet automatically in background
			go func(u, p, pn, txt string) {
				if connCfg, cErr := wsMgr.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected {
					cName := strings.TrimSpace(pn)
					if cName == "" || cName == "." {
						cName = p
					}
					_ = wsMgr.PushRowToGoogleSheet(u, workspace.SheetRowPayload{
						Type:     "lead",
						Workflow: "New WhatsApp Contact",
						Customer: cName,
						Phone:    p,
						Field:    "First Message",
						Answer:   txt,
						Status:   "New Lead",
					}, cfg.GoogleClientID, cfg.GoogleClientSecret)
				}
			}(userID, phone, pushName, text)
		}
		replyTarget := chatJID
		if replyTarget == "" {
			replyTarget = phone
		}
		if !canAutoReply(userID, replyTarget) {
			log.Printf("[WS %s] Auto-reply rate limited for %s (anti-loop guard)", userID, replyTarget)
			return
		}
		// If a human agent took over this chat in CRM Chats, pause ALL bot & AI auto-replies
		_, handoverPaused := wsMgr.GetContactHistoryAndHandover(userID, replyTarget, phone)
		if handoverPaused {
			return
		}
		actions, matchedName := wsMgr.RunIncomingWorkflow(userID, replyTarget, phone, pushName, text, isNew)

		preStats, statsErr := database.GetUserStats(userID, true)
		if statsErr != nil || (!wsMgr.UsesOwnAIKey(userID) && !preStats.IsUnlimited && preStats.RemainingToday <= 0) {
			return
		}
		isProPlan := strings.EqualFold(preStats.Profile.Plan, "pro")

		// Pro-only Daily Business Self-Learning: summarizes lead chats once/day & updates BUSINESS.md
		if isProPlan {
			wsMgr.MaybeTriggerDailyLearning(userID, serverAIKeys)
		}

		// If no rule matched, check if Pro user enabled Fallback AI (skipping contacts in Human Handover)
		if len(actions) == 0 && isProPlan {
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
		sentAny := false
		for _, act := range actions {
			if act.DelaySec > 0 {
				time.Sleep(time.Duration(act.DelaySec) * time.Second)
			}
			if act.Type == "webhook" && act.WebhookURL != "" {
				hookURL := act.WebhookURL
				payload := act.WebhookPayload
				go func(u, targetURL string, body map[string]any) {
					parsed, pErr := url.Parse(targetURL)
					if pErr != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || isPrivateOrLoopbackIP(parsed.Hostname()) {
						return
					}
					b, _ := json.Marshal(body)
					client := &http.Client{Timeout: 6 * time.Second}
					req, rErr := http.NewRequest("POST", targetURL, bytes.NewReader(b))
					if rErr != nil {
						return
					}
					req.Header.Set("Content-Type", "application/json")
					resp, err := client.Do(req)
					if err != nil {
						log.Printf("[WS %s] Webhook %s failed: %v", u, targetURL, err)
						return
					}
					_ = resp.Body.Close()
				}(userID, hookURL, payload)
				continue
			}
			if act.Type == "sheet_sync" && act.SheetRow != nil {
				row := *act.SheetRow
				go func(u string, r workspace.SheetRowPayload) {
					connCfg, cErr := wsMgr.GetConnectors(u)
					if cErr != nil {
						return
					}
					if connCfg.GoogleSheet.Connected {
						if sErr := wsMgr.PushRowToGoogleSheet(u, r, cfg.GoogleClientID, cfg.GoogleClientSecret); sErr != nil {
							log.Printf("[WS %s] Google Sheet sync failed: %v", u, sErr)
						} else {
							tabLabel := r.TargetTab
							if tabLabel == "" {
								tabLabel = r.Type
							}
							log.Printf("[WS %s] Google Sheet synced (%s -> %s)", u, r.Workflow, tabLabel)
						}
					}
					shouldWaAlert := connCfg.WhatsAppAlert.Enabled && connCfg.WhatsAppAlert.OwnerPhone != "" &&
						((r.Type == "booking" && connCfg.WhatsAppAlert.NotifyBookings) ||
							(r.Type == "question" && connCfg.WhatsAppAlert.NotifyQuestions))
					if shouldWaAlert {
						alert := fmt.Sprintf("*New %s Saved*\nWorkflow: %s\nCustomer: %s (%s)\n%s: %s",
							strings.ToUpper(r.Type), r.Workflow, r.Customer, r.Phone, r.Field, r.Answer)
						_, _, _, _ = sendReserved(u, connCfg.WhatsAppAlert.OwnerPhone, alert, false, nil)
					}
				}(userID, row)
				continue
			}

			dest := replyTarget
			outText := act.Text
			metaPayload := act.MetaPayload
			isCustomerReply := act.Type == "reply" || act.Type == "ai_reply" || act.Type == "razorpay_link"

			if act.Type == "razorpay_link" && act.PaymentReq != nil {
				reqCopy := *act.PaymentReq
				reqCopy.CallbackBase = cfg.FrontendURL
				if strings.TrimSpace(reqCopy.CallbackBase) == "" {
					reqCopy.CallbackBase = "https://whape.5araang.in"
				}
				orderRec, pErr := wsMgr.CreateMerchantPaymentLink(userID, reqCopy)
				if pErr != nil {
					log.Printf("[WS %s] Razorpay order creation failed: %v", userID, pErr)
					if strings.TrimSpace(act.Text) != "" {
						outText = strings.TrimSpace(reqCopy.PromptMessage + "\n" + act.Text)
					} else {
						outText = ""
					}
				} else {
					amtStr := strings.TrimSuffix(fmt.Sprintf("%.2f", orderRec.AmountINR), ".00")
					promptLine := strings.TrimSpace(reqCopy.PromptMessage)
					if promptLine == "" {
						promptLine = fmt.Sprintf("Complete your payment securely for *%s*:", orderRec.Description)
					}
					outText = fmt.Sprintf(
						"%s\n\n*Order ID:* %s\n*Amount:* ₹%s\n*Pay Now:* %s\n\n_No screenshot needed — your order confirms automatically the moment you pay._",
						promptLine, orderRec.OrderID, amtStr, orderRec.ShortURL,
					)
					if wsMgr.HasMetaCloudConnected(userID) {
						metaPayload = &workspace.MetaCloudSendPayload{
							To:          dest,
							Type:        "cta_url",
							Header:      orderRec.BusinessName,
							Text:        fmt.Sprintf("%s\n\nOrder ID: %s\nAmount: ₹%s\nNo screenshot needed — instant confirmation.", promptLine, orderRec.OrderID, amtStr),
							Footer:      "Instant Checkout · Razorpay",
							ButtonLabel: "Pay ₹" + amtStr + " Now",
							CTAUrl:      orderRec.ShortURL,
						}
					}
				}
			} else if act.Type == "notify_team" && act.Target != "" {
				dest = act.Target
			} else if act.Type == "ai_reply" {
				if !isProPlan {
					log.Printf("[WS %s] Skipping AI reply node '%s': Pro plan required", userID, matchedName)
					continue
				}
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
							_, _, _, _ = sendReserved(userID, tm.Phone, alert, false, nil)
						}
					}
				}
			}

			if strings.TrimSpace(outText) == "" && metaPayload == nil {
				continue
			}
			msgID, disp, _, sendErr := sendReservedMetaOrQR(userID, dest, outText, false, metaPayload, nil)
			if sendErr != nil {
				log.Printf("[WS %s] Action '%s' (%s) failed for %s: %v", userID, matchedName, act.Type, dest, sendErr)
				continue
			}
			sentAny = true
			if isCustomerReply {
				msgDir := "automation"
				if act.Type == "ai_reply" {
					msgDir = "ai"
				}
				_, _, _ = wsMgr.AppendChatMessageWithSource(userID, chatJID, phone, pushName, msgDir, matchedName, outText)
			}
			database.LogMessage(userID, disp, "[Auto: "+matchedName+"] "+outText, "delivered", msgID, "")
			eventBroker.Publish(userID, "incoming_message", map[string]any{
				"phone":    phone,
				"workflow": matchedName,
			})
			log.Printf("[WS %s] Executed '%s' (%s) -> %s (msgId=%s)", userID, matchedName, act.Type, dest, msgID)
		}
		if sentAny {
			recordAutoReply(userID, replyTarget)
		}
	}

	// Incoming WhatsApp Voice Note -> STT -> AI Reply -> Native OGG/Opus Voice Note Reply (NOT text!)
	waMgr.OnIncomingVoiceNote = func(userID, chatJID, phone, pushName string, audioBytes []byte, mimeType string, durationSec uint32) {
		replyTarget := chatJID
		if replyTarget == "" {
			replyTarget = phone
		}
		if !canAutoReply(userID, replyTarget) {
			return
		}
		history, handoverPaused := wsMgr.GetContactHistoryAndHandover(userID, replyTarget, phone)
		if handoverPaused {
			_, _, _ = wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", "🎤 [Voice Note]")
			return
		}

		aiCfg, aiErr := wsMgr.GetAIConfig(userID)
		if aiErr != nil || !aiCfg.Enabled || !aiCfg.Configured || (aiCfg.VoiceNoteAutoReply != nil && !*aiCfg.VoiceNoteAutoReply) {
			_, _, _ = wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", "🎤 [Voice Note]")
			return
		}

		// 1. Transcribe voice note audio -> text
		transcript, sttProv, sttErr := wsMgr.TranscribeVoiceNoteAudio(userID, audioBytes, mimeType, cfg.JwtSecret, serverAIKeys)
		if sttErr != nil || strings.TrimSpace(transcript) == "" {
			log.Printf("[WS %s] Voice note STT skipped (%v)", userID, sttErr)
			_, _, _ = wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", "🎤 [Voice Note]")
			return
		}
		_, _, _ = wsMgr.AppendChatMessageWithJID(userID, chatJID, phone, pushName, "in", "🎤 [Voice Note]: "+transcript)
		eventBroker.Publish(userID, "chat_message", map[string]any{"phone": phone, "direction": "in", "type": "voice_note"})

		// 2. Generate AI reply tailored for spoken voice note delivery
		voicePrompt := "The customer sent a WhatsApp voice note. Reply in 1 to 2 natural, clear spoken sentences without emojis or markdown because your reply will be sent as a voice note."
		aiRes, genErr := wsMgr.GenerateAIReply(userID, transcript, history, voicePrompt, serverAIKeys, true)
		if genErr != nil || strings.TrimSpace(aiRes.Reply) == "" {
			log.Printf("[WS %s] Voice note AI reply failed: %v", userID, genErr)
			return
		}

		// 3. Convert AI reply text -> native WhatsApp OGG/Opus PTT voice note & send as voice note (NOT text!)
		oggBytes, outDur, waveform, ttsErr := wsMgr.SynthesizeVoiceNoteOGG(userID, aiRes.Reply, cfg.JwtSecret, serverAIKeys)
		if ttsErr != nil || len(oggBytes) == 0 {
			log.Printf("[WS %s] Voice note TTS encode failed: %v", userID, ttsErr)
			return
		}
		msgID, dest, sendErr := waMgr.SendVoiceNote(userID, replyTarget, oggBytes, outDur, waveform)
		if sendErr != nil {
			log.Printf("[WS %s] Voice note send failed: %v", userID, sendErr)
			return
		}
		wsMgr.RecordBYOKMessageSent(userID, "whatsapp", "Voice note")
		recordAutoReply(userID, replyTarget)
		_, _, _ = wsMgr.AppendChatMessageWithSource(userID, chatJID, phone, pushName, "ai", "Wapp AI Voice Note", "🔊 [Voice Note]: "+aiRes.Reply)
		database.LogMessage(userID, dest, "[Voice Note AI Reply]", "delivered", msgID, "")
		eventBroker.Publish(userID, "chat_message", map[string]any{"phone": phone, "direction": "ai", "type": "voice_note"})
		log.Printf("[WS %s] Voice note AI reply sent (%s -> %s, %ds, msgId=%s)", userID, sttProv, dest, outDur, msgID)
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
		writeJSON(w, 200, map[string]any{
			"service":   "WhatsApp Developer Gateway (Go)",
			"status":    "ONLINE",
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	handleSend := func(w http.ResponseWriter, r *http.Request, forceChannel bool) {
		clientIP := extractClientIP(r)
		if !allowRate("v1_ip:"+clientIP, 60, time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many requests from this IP. Slow down."})
			return
		}
		rawKey := r.Header.Get("X-API-Key")
		if rawKey == "" {
			rawKey = strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
		}
		validated, err := database.ValidateApiKey(rawKey)
		if err != nil || validated == nil {
			writeJSON(w, 401, map[string]any{"success": false, "error": "Invalid or revoked API key."})
			return
		}
		if !allowRate("v1_key:"+validated.KeyID, 120, time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Rate limit exceeded for this API key."})
			return
		}
		if validated.User.Role == "banned" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Account suspended by administrator."})
			return
		}
		if validated.Scope == "ai" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "AI API keys cannot send WhatsApp messages. Use a WhatsApp API key (wh_live_...)."})
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 32<<10)
		var body struct {
			Phone        string                              `json:"phone"`
			To           string                              `json:"to"`
			ChannelID    string                              `json:"channelId"`
			Channel      string                              `json:"channel"`
			Message      string                              `json:"message"`
			Text         string                              `json:"text"`
			Type         string                              `json:"type"`
			Header       string                              `json:"header"`
			Footer       string                              `json:"footer"`
			ButtonLabel  string                              `json:"buttonLabel"`
			CTAUrl       string                              `json:"ctaUrl"`
			Buttons      []workspace.MetaInteractiveButton   `json:"buttons"`
			ListItems    []workspace.MetaInteractiveListItem `json:"listItems"`
			TemplateName string                              `json:"templateName"`
			TemplateLang string                              `json:"templateLang"`
			MediaType    string                              `json:"mediaType"`
			MediaURL     string                              `json:"mediaUrl"`
			Caption      string                              `json:"caption"`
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
		hasInteractive := len(body.Buttons) > 0 || len(body.ListItems) > 0 || body.TemplateName != "" || body.CTAUrl != "" || body.MediaURL != ""
		if len(strings.TrimSpace(target)) < 5 || (strings.TrimSpace(msg) == "" && !hasInteractive) {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Valid phone/channelId and message (or interactive payload) are required."})
			return
		}
		if len(msg) > workspace.MaxMessageLength {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Message exceeds maximum allowed length (4000 characters)."})
			return
		}

		userID := validated.User.ID
		hasOwn := hasAnyWhatsApp(userID)
		preStats, err := database.GetUserStats(userID, hasOwn)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to check quota."})
			return
		}
		if !wsMgr.UsesOwnAIKey(userID) && !preStats.IsUnlimited && preStats.RemainingToday <= 0 {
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

		var metaPayload *workspace.MetaCloudSendPayload
		if hasInteractive {
			mType := strings.ToLower(strings.TrimSpace(body.Type))
			if mType == "" {
				if len(body.Buttons) > 0 {
					mType = "buttons"
				} else if len(body.ListItems) > 0 {
					mType = "list"
				} else if body.CTAUrl != "" {
					mType = "cta_url"
				} else if body.TemplateName != "" {
					mType = "template"
				} else if body.MediaURL != "" {
					mType = "media"
				}
			}
			metaPayload = &workspace.MetaCloudSendPayload{
				Type:         mType,
				Text:         strings.TrimSpace(msg),
				Header:       body.Header,
				Footer:       body.Footer,
				ButtonLabel:  body.ButtonLabel,
				CTAUrl:       body.CTAUrl,
				Buttons:      body.Buttons,
				ListItems:    body.ListItems,
				TemplateName: body.TemplateName,
				TemplateLang: body.TemplateLang,
				MediaType:    body.MediaType,
				MediaURL:     body.MediaURL,
				Caption:      body.Caption,
			}
		}

		isChannel := forceChannel || body.ChannelID != "" || body.Channel != "" || strings.HasSuffix(target, "@newsletter")
		var receipt *db.QuotaResult
		msgID, disp, deliveryMode, sendErr := sendReservedMetaOrQR(userID, target, strings.TrimSpace(msg), isChannel, metaPayload, &receipt)
		if sendErr != nil {
			if sendErr.Error() == "Daily message limit reached" {
				writeJSON(w, 429, map[string]any{"success": false, "error": sendErr.Error()})
				return
			}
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
				"success":    false,
				"errorCode":  errCode,
				"code":       code,
				"error":      sendErr.Error(),
				"contactUrl": contactURL,
				"supportUrl": "https://whape.5araang.in/contact",
				"quota": map[string]any{
					"plan":           preStats.Profile.Plan,
					"dailyLimit":     preStats.Limit,
					"usedToday":      preStats.UsedToday,
					"remainingToday": preStats.RemainingToday,
				},
			})
			return
		}

		database.LogMessage(userID, disp, msg, "delivered", msgID, "")
		writeJSON(w, 200, map[string]any{
			"success":      true,
			"status":       "delivered",
			"deliveryMode": deliveryMode,
			"recipient":    disp,
			"isChannel":    isChannel,
			"messageId":    msgID,
			"timestamp":    time.Now().UTC().Format(time.RFC3339),
			"quota": map[string]any{
				"plan":           preStats.Profile.Plan,
				"dailyLimit":     preStats.Limit,
				"usedToday":      receipt.Used,
				"remainingToday": receipt.Remaining,
			},
		})
	}

	mux.HandleFunc("POST /api/v1/send", func(w http.ResponseWriter, r *http.Request) { handleSend(w, r, false) })
	mux.HandleFunc("POST /api/v1/channel/send", func(w http.ResponseWriter, r *http.Request) { handleSend(w, r, true) })

	// Dedicated AI API Key endpoint (strictly requires salted wh_ai_... key; WhatsApp send keys are rejected)
	mux.HandleFunc("POST /api/v1/ai/chat", func(w http.ResponseWriter, r *http.Request) {
		clientIP := extractClientIP(r)
		if !allowRate("v1_ai_ip:"+clientIP, 60, time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many AI requests from this IP. Slow down."})
			return
		}
		rawKey := strings.TrimSpace(r.Header.Get("X-API-Key"))
		if rawKey == "" {
			rawKey = strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
		}
		validated, err := database.ValidateApiKey(rawKey)
		if err != nil || validated == nil {
			writeJSON(w, 401, map[string]any{"success": false, "error": "Invalid or revoked API key."})
			return
		}
		if validated.Scope != "ai" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "WhatsApp API keys are send-only and cannot access AI completions. Create an AI API key (wh_ai_...) in API Keys."})
			return
		}
		if !allowRate("v1_ai_key:"+validated.KeyID, 90, time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Rate limit exceeded for this AI API key."})
			return
		}
		if validated.User.Role == "banned" {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Account suspended by administrator."})
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, 32<<10)
		var body struct {
			Message      string `json:"message"`
			Prompt       string `json:"prompt"`
			SystemPrompt string `json:"systemPrompt"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		msg := strings.TrimSpace(body.Message)
		if msg == "" {
			msg = strings.TrimSpace(body.Prompt)
		}
		if msg == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "message (or prompt) is required."})
			return
		}
		if len(msg) > 4000 {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Message exceeds 4000 characters."})
			return
		}

		uid := validated.User.ID
		aiRes, aiErr := wsMgr.GenerateAIReply(uid, msg, nil, strings.TrimSpace(body.SystemPrompt), serverAIKeys, true)
		if aiErr != nil {
			writeJSON(w, 502, map[string]any{"success": false, "error": aiErr.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":    true,
			"reply":      aiRes.Reply,
			"model":      aiRes.Model,
			"provider":   aiRes.Provider,
			"durationMs": aiRes.DurationMs,
			"chargeINR":  aiRes.ChargeINR,
			"timestamp":  time.Now().UTC().Format(time.RFC3339),
		})
	})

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
		record := &otpRecord{Phone: phone, SentAt: now, ExpiresAt: now.Add(10 * time.Minute)}
		otpStore[email] = record
		otpMu.Unlock()
		defer func() {
			otpMu.Lock()
			defer otpMu.Unlock()
			if otpStore[email] == record && record.Code == "" {
				delete(otpStore, email)
			}
		}()
		if cfg.ResendAPIKey == "" {
			writeJSON(w, 503, map[string]any{"success": false, "error": "Email verification is unavailable."})
			return
		}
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
		if err == nil {
			defer resp.Body.Close()
		}
		if err != nil || resp.StatusCode >= 400 {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Failed to send verification email."})
			return
		}

		otpMu.Lock()
		record.Code = code
		otpMu.Unlock()

		msg := "Verification code sent to " + workspace.MaskEmail(email)
		writeJSON(w, 200, map[string]any{
			"success":         true,
			"email":           email,
			"maskedEmail":     workspace.MaskEmail(email),
			"phone":           phone,
			"phoneOtpSent":    false,
			"requirePhoneOtp": false,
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

		otpMu.Lock()
		rec := otpStore[email]
		if rec != nil && rec.Code == "" {
			otpMu.Unlock()
			writeJSON(w, 400, map[string]any{"error": "Verification code is pending"})
			return
		}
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

		if !safeEq(rec.Code, otp) {
			rec.Attempts++
			if rec.Attempts >= 5 {
				delete(otpStore, email)
			}
			otpMu.Unlock()
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid or expired verification code."})
			return
		}
		verifiedPhone := rec.Phone
		phoneWasVerified := false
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

		finalPhone := verifiedPhone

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
		metaConnected := wsMgr.HasMetaCloudConnected(uid)
		qrConnected := waMgr.GetUserStatus(uid)["ready"] == true
		stats, err := database.GetUserStats(uid, qrConnected || metaConnected)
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
			"metaConnected":  metaConnected,
			"qrConnected":    qrConnected,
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
		uid := fmt.Sprint(c["id"])
		if !allowRate("create_key:"+uid, 12, time.Hour) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Key creation rate limit reached. Try again later."})
			return
		}
		existing, _ := database.GetUserKeys(uid)
		if len(existing) >= 25 {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Maximum of 25 active API keys reached. Revoke unused keys first."})
			return
		}
		var body struct {
			Name  string `json:"name"`
			Scope string `json:"scope"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		raw, rec, err := database.CreateApiKeyWithScope(uid, body.Name, body.Scope)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		eventBroker.Publish(uid, "api_key_changed", map[string]any{"action": "created", "keyId": rec.ID})
		writeJSON(w, 200, map[string]any{"success": true, "apiKey": raw, "keyRecord": rec})
	}))

	mux.HandleFunc("PUT /api/user/keys/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Name           string `json:"name"`
			AllowedOrigins string `json:"allowed_origins"`
			AllowedDomains string `json:"allowed_domains"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		origins := body.AllowedOrigins
		if origins == "" {
			origins = body.AllowedDomains
		}
		if err := database.UpdateApiKey(uid, r.PathValue("id"), body.Name, origins); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		eventBroker.Publish(uid, "api_key_changed", map[string]any{"action": "updated", "keyId": r.PathValue("id")})
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	mux.HandleFunc("DELETE /api/user/keys/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		_ = database.RevokeApiKey(uid, r.PathValue("id"))
		eventBroker.Publish(uid, "api_key_changed", map[string]any{"action": "revoked", "keyId": r.PathValue("id")})
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// Real-Time Server-Sent Events (SSE) push stream — replaces 3s/8s polling loops!
	mux.HandleFunc("GET /api/workspace/events", func(w http.ResponseWriter, r *http.Request) {
		// Support Authorization header OR ?token= query param for native browser EventSource
		tok := strings.TrimSpace(r.URL.Query().Get("token"))
		if tok != "" && r.Header.Get("Authorization") == "" {
			r.Header.Set("Authorization", "Bearer "+tok)
		}
		claims, err := verifyJWT(r, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 401, map[string]any{"success": false, "error": "Unauthorized"})
			return
		}
		flusher, ok := w.(http.Flusher)
		if !ok {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Streaming unsupported"})
			return
		}
		uid := fmt.Sprint(claims["id"])
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Connection", "keep-alive")
		w.Header().Set("X-Accel-Buffering", "no")

		ch, cancel := eventBroker.Subscribe(uid)
		defer cancel()

		_, _ = fmt.Fprintf(w, "data: {\"type\":\"connected\",\"timestamp\":\"%s\"}\n\n", time.Now().UTC().Format(time.RFC3339))
		flusher.Flush()

		heartbeat := time.NewTicker(25 * time.Second)
		defer heartbeat.Stop()

		ctx := r.Context()
		for {
			select {
			case <-ctx.Done():
				return
			case msg := <-ch:
				_, _ = fmt.Fprintf(w, "data: %s\n\n", string(msg))
				flusher.Flush()
			case <-heartbeat.C:
				_, _ = fmt.Fprintf(w, ": keepalive\n\n")
				flusher.Flush()
			}
		}
	})

	// Admin runtime AI key pool management (hot-reload OpenRouter & backup API keys without restarting!)
	checkAdminKeyPoolAuth := func(w http.ResponseWriter, r *http.Request) bool {
		if cfg.AdminSecret == "" {
			writeJSON(w, 503, map[string]any{"success": false, "error": "Admin access not configured."})
			return false
		}
		key := r.Header.Get("X-Admin-Secret")
		if key == "" {
			key = r.Header.Get("X-Admin-Key")
		}
		if !safeEq(key, cfg.AdminSecret) {
			ip := extractClientIP(r)
			if !allowRate("admin_fail:"+ip, 10, 15*time.Minute) {
				writeJSON(w, 429, map[string]any{"success": false, "error": "Too many failed attempts."})
				return false
			}
			writeJSON(w, 403, map[string]any{"success": false, "error": "Forbidden"})
			return false
		}
		return true
	}

	mux.HandleFunc("GET /api/admin/ai-keys", func(w http.ResponseWriter, r *http.Request) {
		if !checkAdminKeyPoolAuth(w, r) {
			return
		}
		writeJSON(w, 200, map[string]any{
			"success": true,
			"pool":    wsMgr.SafeRuntimeKeyPoolSummary(serverAIKeys),
		})
	})

	mux.HandleFunc("PUT /api/admin/ai-keys", func(w http.ResponseWriter, r *http.Request) {
		if !checkAdminKeyPoolAuth(w, r) {
			return
		}
		var body workspace.StoredKeyPool
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		if err := wsMgr.SaveRuntimeServerKeys(body); err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success": true,
			"pool":    wsMgr.SafeRuntimeKeyPoolSummary(serverAIKeys),
		})
	})

	// ---------------- MERCHANT RAZORPAY AUTOMATION PAYMENTS (ZERO-SCREENSHOT CAPTURE) ----------------
	publicAPIBase := "https://wapi.5araang.in"

	finalizeCapturedOrder := func(uid string, rec workspace.PaymentOrderRecord) {
		confirmMsg := workspace.FormatOrderConfirmMessage(rec)
		dest := rec.ChatJID
		if strings.TrimSpace(dest) == "" {
			dest = wsMgr.ResolveReplyTarget(uid, rec.Phone)
		}
		if dest != "" && hasAnyWhatsApp(uid) {
			if msgID, disp, _, sendErr := sendReservedMetaOrQR(uid, dest, confirmMsg, false, nil, nil); sendErr == nil {
				_, _, _ = wsMgr.AppendChatMessageWithJID(uid, rec.ChatJID, rec.Phone, rec.CustomerName, "auto", confirmMsg)
				database.LogMessage(uid, disp, "[Razorpay Paid: "+rec.OrderID+"] "+confirmMsg, "delivered", msgID, "")
			} else {
				log.Printf("[RZP-PAY %s] WhatsApp confirm send failed for %s: %v", uid, rec.OrderID, sendErr)
			}
		}

		// Sync paid order directly to connected Google Sheet + send optional Owner Alert
		go func(u string, o workspace.PaymentOrderRecord) {
			amtStr := strings.TrimSuffix(fmt.Sprintf("%.2f", o.AmountINR), ".00")
			if connCfg, cErr := wsMgr.GetConnectors(u); cErr == nil {
				if connCfg.GoogleSheet.Connected {
					_ = wsMgr.PushRowToGoogleSheet(u, workspace.SheetRowPayload{
						Type:      "order",
						Workflow:  o.WorkflowName,
						Customer:  o.CustomerName,
						Phone:     o.Phone,
						Field:     fmt.Sprintf("%s · %s", o.OrderID, o.Description),
						Answer:    fmt.Sprintf("₹%s Paid (Razorpay ID: %s)", amtStr, o.RazorpayPaymentID),
						Status:    "Paid",
						TargetTab: o.SheetTab,
					}, cfg.GoogleClientID, cfg.GoogleClientSecret)
				}
				if connCfg.WhatsAppAlert.Enabled && connCfg.WhatsAppAlert.OwnerPhone != "" {
					alert := fmt.Sprintf("*Payment Captured!* 💰\nOrder: %s\nCustomer: %s (%s)\nAmount: ₹%s\nItem: %s\nPayment ID: %s",
						o.OrderID, o.CustomerName, o.Phone, amtStr, o.Description, o.RazorpayPaymentID)
					_, _, _, _ = sendReserved(u, connCfg.WhatsAppAlert.OwnerPhone, alert, false, nil)
				}
			}
			eventBroker.Publish(u, "payment_captured", map[string]any{
				"orderId":   o.OrderID,
				"amountINR": o.AmountINR,
				"customer":  o.CustomerName,
				"paymentId": o.RazorpayPaymentID,
			})
		}(uid, rec)
	}

	mux.HandleFunc("GET /api/workspace/payments/razorpay", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		rzpCfg, err := wsMgr.GetMerchantRazorpay(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		orders, _ := wsMgr.ListPaymentOrders(uid)
		if len(orders) > 25 {
			orders = orders[:25]
		}
		writeJSON(w, 200, map[string]any{
			"success":  true,
			"razorpay": rzpCfg.Safe(uid, publicAPIBase),
			"orders":   orders,
		})
	}))

	mux.HandleFunc("POST /api/workspace/payments/razorpay/connect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			KeyID         string `json:"keyId"`
			KeySecret     string `json:"keySecret"`
			WebhookSecret string `json:"webhookSecret"`
			BusinessLabel string `json:"businessLabel"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.ConnectMerchantRazorpay(uid, body.KeyID, body.KeySecret, body.WebhookSecret, body.BusinessLabel)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":  true,
			"razorpay": saved.Safe(uid, publicAPIBase),
		})
	}))

	mux.HandleFunc("POST /api/workspace/payments/razorpay/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		saved, err := wsMgr.DisconnectMerchantRazorpay(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":  true,
			"razorpay": saved.Safe(uid, publicAPIBase),
		})
	}))

	// Public Hosted Checkout Order Fetch: GET /api/pay/order/{orderId} (powers https://whape.5araang.in/rzp/pay/{orderId})
	mux.HandleFunc("GET /api/pay/order/{orderId}", func(w http.ResponseWriter, r *http.Request) {
		orderID := strings.TrimSpace(r.PathValue("orderId"))
		uid, rec, found := wsMgr.FindPaymentOrderGlobal(orderID)
		if !found {
			writeJSON(w, 404, map[string]any{"success": false, "error": "Payment order not found or expired."})
			return
		}
		mcCfg, err := wsMgr.GetMerchantRazorpay(uid)
		if err != nil || !mcCfg.Connected {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Merchant payment gateway is currently unavailable."})
			return
		}
		// If still pending, opportunistically check Razorpay Orders API in case customer already paid
		if rec.Status != "paid" && rec.RazorpayOrderID != "" {
			if paid, apiPayID, vErr := wsMgr.VerifyOrderPaidWithRazorpay(uid, rec.RazorpayOrderID); vErr == nil && paid {
				if updated, alreadyPaid, mErr := wsMgr.MarkPaymentOrderPaid(uid, rec.OrderID, rec.RazorpayOrderID, apiPayID); mErr == nil {
					rec = updated
					if !alreadyPaid {
						go finalizeCapturedOrder(uid, updated)
					}
				}
			}
		}
		paise := rec.AmountPaise
		if paise <= 0 {
			paise = int64(rec.AmountINR * 100)
		}
		writeJSON(w, 200, map[string]any{
			"success": true,
			"order": map[string]any{
				"orderId":           rec.OrderID,
				"razorpayOrderId":   rec.RazorpayOrderID,
				"razorpayKeyId":     mcCfg.KeyID, // publishable key ID only (never secret!)
				"amountINR":         rec.AmountINR,
				"amountPaise":       paise,
				"currency":          "INR",
				"businessName":      rec.BusinessName,
				"description":       rec.Description,
				"customerName":      rec.CustomerName,
				"phone":             rec.Phone,
				"status":            rec.Status,
				"razorpayPaymentId": rec.RazorpayPaymentID,
				"paidAt":            rec.PaidAt,
			},
		})
	})

	// Instant Cryptographic Capture Verify: POST /api/pay/order/{orderId}/verify
	mux.HandleFunc("POST /api/pay/order/{orderId}/verify", func(w http.ResponseWriter, r *http.Request) {
		orderID := strings.TrimSpace(r.PathValue("orderId"))
		var body struct {
			RazorpayOrderID   string `json:"razorpay_order_id"`
			RazorpayPaymentID string `json:"razorpay_payment_id"`
			RazorpaySignature string `json:"razorpay_signature"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid verification payload."})
			return
		}
		uid, rec, found := wsMgr.FindPaymentOrderGlobal(orderID)
		if !found {
			writeJSON(w, 404, map[string]any{"success": false, "error": "Payment order not found."})
			return
		}
		mcCfg, err := wsMgr.GetMerchantRazorpay(uid)
		if err != nil || !mcCfg.Connected {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Merchant gateway unavailable."})
			return
		}
		expectedOrderID := rec.RazorpayOrderID
		if expectedOrderID == "" || body.RazorpayOrderID != expectedOrderID {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Order ID mismatch."})
			return
		}
		if !workspace.VerifyCheckoutOrderSignature(expectedOrderID, body.RazorpayPaymentID, body.RazorpaySignature, mcCfg.KeySecret) {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Invalid payment signature."})
			return
		}
		updated, alreadyPaid, mErr := wsMgr.MarkPaymentOrderPaid(uid, rec.OrderID, expectedOrderID, body.RazorpayPaymentID)
		if mErr != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not record payment."})
			return
		}
		if !alreadyPaid {
			go finalizeCapturedOrder(uid, updated)
		}
		paise := updated.AmountPaise
		if paise <= 0 {
			paise = int64(updated.AmountINR * 100)
		}
		writeJSON(w, 200, map[string]any{
			"success": true,
			"order": map[string]any{
				"orderId":           updated.OrderID,
				"razorpayOrderId":   updated.RazorpayOrderID,
				"razorpayKeyId":     mcCfg.KeyID,
				"amountINR":         updated.AmountINR,
				"amountPaise":       paise,
				"currency":          "INR",
				"businessName":      updated.BusinessName,
				"description":       updated.Description,
				"customerName":      updated.CustomerName,
				"phone":             updated.Phone,
				"status":            updated.Status,
				"razorpayPaymentId": updated.RazorpayPaymentID,
				"paidAt":            updated.PaidAt,
			},
		})
	})

	// Razorpay Webhook backup receiver for per-merchant automated payment capture (payment.captured / order.paid)
	mux.HandleFunc("POST /api/webhooks/razorpay/{userId}", func(w http.ResponseWriter, r *http.Request) {
		uid := workspace.SanitizeUserID(r.PathValue("userId"))
		if uid == "" {
			w.WriteHeader(400)
			return
		}
		rawBody, err := io.ReadAll(io.LimitReader(r.Body, 512*1024))
		if err != nil {
			w.WriteHeader(400)
			return
		}
		mcCfg, cErr := wsMgr.GetMerchantRazorpay(uid)
		if cErr != nil || !mcCfg.Connected {
			w.WriteHeader(200)
			return
		}

		sig := r.Header.Get("X-Razorpay-Signature")
		sigVerified := false
		if strings.TrimSpace(mcCfg.WebhookSecret) != "" {
			if !workspace.VerifyRazorpayWebhookSig(rawBody, sig, mcCfg.WebhookSecret) {
				log.Printf("[RZP-WH %s] Rejected invalid Razorpay webhook signature", uid)
				w.WriteHeader(403)
				return
			}
			sigVerified = true
		}

		var ev struct {
			Event   string `json:"event"`
			Payload struct {
				Order struct {
					Entity struct {
						ID      string            `json:"id"`
						Receipt string            `json:"receipt"`
						Status  string            `json:"status"`
						Notes   map[string]string `json:"notes"`
					} `json:"entity"`
				} `json:"order"`
				Payment struct {
					Entity struct {
						ID      string            `json:"id"`
						OrderID string            `json:"order_id"`
						Status  string            `json:"status"`
						Notes   map[string]string `json:"notes"`
					} `json:"entity"`
				} `json:"payment"`
			} `json:"payload"`
		}
		if json.Unmarshal(rawBody, &ev) != nil {
			w.WriteHeader(200)
			return
		}

		isPaidEvent := ev.Event == "payment.captured" || ev.Event == "order.paid" || strings.EqualFold(ev.Payload.Payment.Entity.Status, "captured")
		if !isPaidEvent {
			w.WriteHeader(200)
			return
		}

		rzpOrderID := strings.TrimSpace(ev.Payload.Payment.Entity.OrderID)
		if rzpOrderID == "" {
			rzpOrderID = strings.TrimSpace(ev.Payload.Order.Entity.ID)
		}
		orderID := strings.TrimSpace(ev.Payload.Order.Entity.Receipt)
		if orderID == "" {
			orderID = strings.TrimSpace(ev.Payload.Payment.Entity.Notes["whape_order_id"])
		}
		if orderID == "" {
			orderID = strings.TrimSpace(ev.Payload.Order.Entity.Notes["whape_order_id"])
		}
		payID := strings.TrimSpace(ev.Payload.Payment.Entity.ID)

		foundOrder, ok := wsMgr.FindPaymentOrder(uid, orderID, rzpOrderID)
		if !ok {
			w.WriteHeader(200)
			return
		}
		if rzpOrderID == "" {
			rzpOrderID = foundOrder.RazorpayOrderID
		}

		// If merchant didn't set WebhookSecret, cross-verify live against Razorpay Orders API so spoofed webhooks can never fake payment!
		if !sigVerified {
			paid, verifiedPayID, vErr := wsMgr.VerifyOrderPaidWithRazorpay(uid, rzpOrderID)
			if vErr != nil || !paid {
				log.Printf("[RZP-WH %s] Unverified order %s ignored", uid, rzpOrderID)
				w.WriteHeader(200)
				return
			}
			if payID == "" {
				payID = verifiedPayID
			}
		}

		updatedRec, alreadyPaid, mErr := wsMgr.MarkPaymentOrderPaid(uid, foundOrder.OrderID, rzpOrderID, payID)
		if mErr == nil && !alreadyPaid {
			go finalizeCapturedOrder(uid, updatedRec)
		}
		w.WriteHeader(200)
		_, _ = w.Write([]byte(`{"ok":true}`))
	})

	// ---------------- PRO-ONLY CLIENT MEDIA UPLOAD (COMPRESSED JPEG <= 1 MB IN CLIENT FOLDER) ----------------
	mux.HandleFunc("POST /api/workspace/media/upload", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		stats, statsErr := database.GetUserStats(uid, hasAnyWhatsApp(uid))
		if statsErr != nil || !strings.EqualFold(stats.Profile.Plan, "pro") {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "PRO_REQUIRED",
				"error":   "Direct image upload is available on the Pro plan (₹299/mo). Free and ₹99 plans can paste an image URL.",
			})
			return
		}
		if !allowRate("media_upload:"+uid, 30, 10*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Upload rate limit reached. Please wait a minute."})
			return
		}

		var rawBytes []byte
		var fileName, contentType, sheetContext string
		var syncToSheet bool

		ct := strings.ToLower(r.Header.Get("Content-Type"))
		if strings.HasPrefix(ct, "multipart/form-data") {
			if err := r.ParseMultipartForm(workspace.MaxMediaUploadRawBytes); err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Image payload too large or invalid form."})
				return
			}
			f, fh, err := r.FormFile("file")
			if err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Image file is required."})
				return
			}
			defer f.Close()
			rawBytes, _ = io.ReadAll(io.LimitReader(f, workspace.MaxMediaUploadRawBytes+1))
			fileName = fh.Filename
			contentType = fh.Header.Get("Content-Type")
			syncToSheet = r.FormValue("syncToSheet") != "false"
			sheetContext = r.FormValue("context")
		} else {
			var body struct {
				DataURL     string `json:"dataUrl"`
				FileName    string `json:"fileName"`
				SyncToSheet *bool  `json:"syncToSheet"`
				Context     string `json:"context"`
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid upload payload."})
				return
			}
			decoded, mime, err := workspace.DecodeBase64ImagePayload(body.DataURL)
			if err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
				return
			}
			rawBytes = decoded
			fileName = body.FileName
			contentType = mime
			syncToSheet = body.SyncToSheet == nil || *body.SyncToSheet
			sheetContext = body.Context
		}

		saved, err := wsMgr.SaveClientImageJPEG(uid, rawBytes, fileName, contentType, publicAPIBase)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}

		// Optionally store the public JPEG URL in the client's connected Google Sheet (Automations & Media tab)
		if syncToSheet {
			go func(u, ctxLabel, imgURL string, sz int) {
				if connCfg, cErr := wsMgr.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected {
					label := strings.TrimSpace(ctxLabel)
					if label == "" {
						label = "Client Media Upload"
					}
					_ = wsMgr.PushRowToGoogleSheet(u, workspace.SheetRowPayload{
						Type:     "media",
						Workflow: "Media Library",
						Customer: label,
						Phone:    "-",
						Field:    "Compressed JPEG",
						Answer:   fmt.Sprintf("%d KB", (sz+512)/1024),
						ImageURL: imgURL,
						Status:   "Stored",
					}, cfg.GoogleClientID, cfg.GoogleClientSecret)
				}
			}(uid, sheetContext, saved.URL, saved.SizeBytes)
		}

		writeJSON(w, 200, map[string]any{
			"success": true,
			"media":   saved,
			"url":     saved.URL,
		})
	}))

	// Public Read-Only Client Media Endpoint (JPEG only, strict filename regex, immutable cache)
	mux.HandleFunc("GET /api/media/{uid}/{file}", func(w http.ResponseWriter, r *http.Request) {
		p, err := wsMgr.ResolveClientMediaPath(r.PathValue("uid"), r.PathValue("file"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/jpeg")
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeFile(w, r, p)
	})

	// ---------------- META VERIFIED WHATSAPP CLOUD API ----------------
	metaWebhookURL := "https://wapi.5araang.in/api/webhooks/whatsapp-cloud"

	mux.HandleFunc("GET /api/workspace/meta-cloud", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		mc, err := wsMgr.GetMetaCloud(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"metaCloud": mc.Safe(metaWebhookURL),
			"logs":      wsMgr.GetMetaCloudLogs(uid),
		})
	}))

	mux.HandleFunc("DELETE /api/workspace/meta-cloud/logs", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		wsMgr.ClearMetaCloudLogs(fmt.Sprint(c["id"]))
		writeJSON(w, 200, map[string]any{"success": true, "logs": []any{}})
	}))

	mux.HandleFunc("POST /api/workspace/meta-cloud/connect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		writeJSON(w, 403, map[string]any{
			"success": false,
			"code":    "META_LOCKED",
			"error":   "Official Meta Verified Cloud API is currently locked. Please connect your personal or business WhatsApp using QR Code.",
		})
	}))

	mux.HandleFunc("POST /api/workspace/meta-cloud/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		saved, err := wsMgr.DisconnectMetaCloud(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		eventBroker.Publish(uid, "meta_cloud_status", map[string]any{"connected": false})
		writeJSON(w, 200, map[string]any{"success": true, "metaCloud": saved.Safe(metaWebhookURL)})
	}))

	mux.HandleFunc("POST /api/workspace/meta-cloud/test", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body workspace.MetaCloudSendPayload
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		msgID, disp, err := wsMgr.SendMetaCloudMessage(uid, body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		database.LogMessage(uid, disp, "[Meta Cloud Test] "+body.Text, "delivered", msgID, "")
		writeJSON(w, 200, map[string]any{"success": true, "messageId": msgID, "recipient": disp})
	}))

	// Meta Cloud Webhook Verification (GET)
	mux.HandleFunc("GET /api/webhooks/whatsapp-cloud", func(w http.ResponseWriter, r *http.Request) {
		mode := r.URL.Query().Get("hub.mode")
		token := r.URL.Query().Get("hub.verify_token")
		challenge := r.URL.Query().Get("hub.challenge")
		if mode == "subscribe" && challenge != "" {
			if uid, ok := wsMgr.FindUserByMetaWebhookVerifyToken(token); ok {
				wsMgr.AppendMetaCloudLog(uid, "webhook_verify", "ok", 200, "Meta Webhook", "Webhook verification challenge succeeded")
				w.Header().Set("Content-Type", "text/plain")
				w.WriteHeader(200)
				_, _ = w.Write([]byte(challenge))
				return
			}
		}
		w.WriteHeader(403)
		_, _ = w.Write([]byte("Forbidden"))
	})

	// Meta Cloud Webhook Incoming Messages & Button/List Clicks (POST)
	mux.HandleFunc("POST /api/webhooks/whatsapp-cloud", func(w http.ResponseWriter, r *http.Request) {
		rawBody, err := io.ReadAll(io.LimitReader(r.Body, 512*1024))
		if err != nil {
			w.WriteHeader(400)
			return
		}
		var payload struct {
			Entry []struct {
				Changes []struct {
					Value struct {
						Metadata struct {
							PhoneNumberID string `json:"phone_number_id"`
						} `json:"metadata"`
						Contacts []struct {
							Profile struct {
								Name string `json:"name"`
							} `json:"profile"`
							WaID string `json:"wa_id"`
						} `json:"contacts"`
						Messages []struct {
							From string `json:"from"`
							Type string `json:"type"`
							Text *struct {
								Body string `json:"body"`
							} `json:"text"`
							Interactive *struct {
								Type        string `json:"type"`
								ButtonReply *struct {
									ID    string `json:"id"`
									Title string `json:"title"`
								} `json:"button_reply"`
								ListReply *struct {
									ID    string `json:"id"`
									Title string `json:"title"`
								} `json:"list_reply"`
							} `json:"interactive"`
						} `json:"messages"`
					} `json:"value"`
				} `json:"changes"`
			} `json:"entry"`
		}
		if json.Unmarshal(rawBody, &payload) != nil {
			w.WriteHeader(200)
			return
		}
		sigHeader := r.Header.Get("X-Hub-Signature-256")
		for _, entry := range payload.Entry {
			for _, ch := range entry.Changes {
				pid := ch.Value.Metadata.PhoneNumberID
				uid, mcCfg, ok := wsMgr.FindUserByMetaPhoneNumberID(pid)
				if !ok {
					continue
				}
				if !workspace.VerifyMetaCloudSignature(rawBody, sigHeader, mcCfg.AppSecret) {
					log.Printf("[Meta Cloud %s] Rejected webhook with invalid signature", uid)
					wsMgr.AppendMetaCloudLog(uid, "webhook_err", "error", 403, pid, "Rejected incoming webhook: invalid X-Hub-Signature-256")
					continue
				}
				nameByWa := map[string]string{}
				for _, ct := range ch.Value.Contacts {
					nameByWa[ct.WaID] = ct.Profile.Name
				}
				for _, msg := range ch.Value.Messages {
					text := ""
					if msg.Type == "text" && msg.Text != nil {
						text = msg.Text.Body
					} else if msg.Type == "interactive" && msg.Interactive != nil {
						if msg.Interactive.ButtonReply != nil {
							text = msg.Interactive.ButtonReply.ID
							if text == "" {
								text = msg.Interactive.ButtonReply.Title
							}
						} else if msg.Interactive.ListReply != nil {
							text = msg.Interactive.ListReply.ID
							if text == "" {
								text = msg.Interactive.ListReply.Title
							}
						}
					}
					if strings.TrimSpace(text) == "" {
						continue
					}
					wsMgr.IncrementMetaCloudReceived(uid)
					pushName := nameByWa[msg.From]
					wsMgr.AppendMetaCloudLog(uid, "webhook_in", "ok", 200, "+"+msg.From, fmt.Sprintf("Inbound %s from %s: %s", msg.Type, pushName, text))
					go waMgr.OnIncomingMessage(uid, msg.From+"@s.whatsapp.net", msg.From, pushName, text)
				}
			}
		}
		w.WriteHeader(200)
		_, _ = w.Write([]byte("EVENT_RECEIVED"))
	})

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
		var body struct {
			Plan string `json:"plan"`
		}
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

	// Direct message send from Workspace Home (Personal / Business WhatsApp only; does NOT deduct API Key quota)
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
		if !hasAnyWhatsApp(uid) {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "OWN_WHATSAPP_REQUIRED",
				"error":   "Connect WhatsApp (QR or Meta Cloud API) first.",
			})
			return
		}
		sendTarget := wsMgr.ResolveReplyTarget(uid, target)
		msgID, disp, mode, sendErr := sendReserved(uid, sendTarget, msg, body.IsChannel, nil)
		if sendErr != nil {
			database.LogMessage(uid, target, msg, "failed", "", sendErr.Error())
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		database.LogMessage(uid, disp, msg, "delivered", msgID, "")
		if !body.IsChannel {
			_, _, _ = wsMgr.AppendChatMessage(uid, disp, body.Name, "out", msg)
		}
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"messageId": msgID,
			"recipient": disp,
			"mode":      mode,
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
		uid := fmt.Sprint(c["id"])
		var body workspace.Automation
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		ch := strings.ToLower(strings.TrimSpace(body.Channels))
		if ch == "whatsapp" || ch == "telegram" {
			stats, sErr := database.GetUserStats(uid, hasAnyWhatsApp(uid))
			if sErr != nil || stats == nil || !strings.EqualFold(stats.Profile.Plan, "pro") {
				writeJSON(w, 403, map[string]any{
					"success": false,
					"code":    "PRO_REQUIRED",
					"error":   "Separate WhatsApp-only or Telegram-only automations require the Pro plan (₹299/mo). Standard plans run automations combined across both WhatsApp & Telegram.",
				})
				return
			}
		} else {
			body.Channels = "both"
		}
		saved, err := wsMgr.SaveAutomation(uid, body)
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

	mux.HandleFunc("GET /api/workspace/business-readme", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		content, updatedAt, err := wsMgr.GetBusinessReadme(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "content": content, "updatedAt": updatedAt})
	}))

	mux.HandleFunc("PUT /api/workspace/business-readme", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Content string `json:"content"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		updatedAt, err := wsMgr.SaveBusinessReadme(uid, body.Content)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "updatedAt": updatedAt})
	}))

	mux.HandleFunc("POST /api/workspace/crm/products", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body workspace.Product
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		saved, err := wsMgr.SaveProduct(uid, body)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		// Auto-sync catalog product to Google Sheets ("Catalog" tab) when connected
		go func(u string, prod workspace.Product) {
			if conn, cErr := wsMgr.GetConnectors(u); cErr == nil && conn.GoogleSheet.Connected {
				statusLabel := "In Stock"
				if !prod.InStock {
					statusLabel = "Out of Stock"
				}
				details := strings.TrimSpace(prod.Description)
				if prod.ImageURL != "" {
					if details != "" {
						details += " | " + prod.ImageURL
					} else {
						details = prod.ImageURL
					}
				}
				_ = wsMgr.PushRowToGoogleSheet(u, workspace.SheetRowPayload{
					Type:      "automation",
					Workflow:  "Product Catalog",
					Customer:  prod.Name,
					Phone:     prod.Price,
					Field:     prod.Keyword,
					Answer:    details,
					ImageURL:  prod.ImageURL,
					Status:    statusLabel,
					TargetTab: "Catalog",
				}, cfg.GoogleClientID, cfg.GoogleClientSecret)
			}
		}(uid, saved)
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
			ChatJID string `json:"chatJid"`
			Name    string `json:"name"`
			Message string `json:"message"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		msg := strings.TrimSpace(body.Message)
		chatJID := strings.TrimSpace(body.ChatJID)
		if (strings.TrimSpace(body.Phone) == "" && chatJID == "") || msg == "" || len(msg) > workspace.MaxMessageLength {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Valid contact and message required"})
			return
		}
		// Route Telegram CRM contacts cleanly via Telegram Bot
		if strings.HasPrefix(chatJID, "tg:") {
			if err := wsMgr.SendTelegramDirectReply(uid, chatJID, msg, cfg.JwtSecret); err != nil {
				writeJSON(w, 503, map[string]any{"success": false, "error": err.Error()})
				return
			}
			contact, _, _ := wsMgr.AppendChatMessageWithJID(uid, chatJID, body.Phone, body.Name, "out", msg)
			writeJSON(w, 200, map[string]any{"success": true, "contact": contact, "messageId": "tg"})
			return
		}
		if !hasAnyWhatsApp(uid) {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "OWN_WHATSAPP_REQUIRED",
				"error":   "Connect WhatsApp (QR) to send CRM replies.",
			})
			return
		}
		replyTarget := chatJID
		if replyTarget == "" {
			replyTarget = wsMgr.ResolveReplyTarget(uid, body.Phone)
		}
		isGhost := wsMgr.IsContactGhostMode(uid, replyTarget, body.Phone)
		var msgID, disp string
		var sendErr error
		if isGhost {
			// Ghost Mode: skip typing presence & read receipts completely
			msgID, disp, _, sendErr = waMgr.SendMessageSilent(uid, replyTarget, msg, false, true, true)
		} else {
			msgID, disp, _, sendErr = sendReserved(uid, replyTarget, msg, false, nil)
		}
		if sendErr != nil {
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		logPhone := strings.TrimSpace(body.Phone)
		if logPhone == "" || strings.HasSuffix(logPhone, "@lid") {
			logPhone = disp
		}
		database.LogMessage(uid, logPhone, msg, "delivered", msgID, "")
		// Always append using original chatJID + body.Phone so @lid never creates a duplicate phantom contact!
		contact, _, _ := wsMgr.AppendChatMessageWithJID(uid, replyTarget, body.Phone, body.Name, "out", msg)
		writeJSON(w, 200, map[string]any{"success": true, "contact": contact, "messageId": msgID, "ghostMode": isGhost})
	}))

	// Save / Bookmark a chat or message (persists on contact + logs to Google Sheet if connected)
	mux.HandleFunc("POST /api/workspace/crm/save-item", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			ContactName string `json:"contactName"`
			Phone       string `json:"phone"`
			Text        string `json:"text"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		go func(u, cname, ph, txt string) {
			if connCfg, cErr := wsMgr.GetConnectors(u); cErr == nil && connCfg.GoogleSheet.Connected {
				_ = wsMgr.PushRowToGoogleSheet(u, workspace.SheetRowPayload{
					Type:     "automation",
					Workflow: "Saved Chat",
					Customer: cname,
					Phone:    ph,
					Field:    "Saved Note",
					Answer:   txt,
					Status:   "Saved",
				}, cfg.GoogleClientID, cfg.GoogleClientSecret)
			}
		}(uid, strings.TrimSpace(body.ContactName), strings.TrimSpace(body.Phone), strings.TrimSpace(body.Text))
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// Wapp AI Smart Context Reply directly inside CRM Chat (reads full conversation + replies or drafts)
	mux.HandleFunc("POST /api/workspace/crm/ai-reply", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Phone    string `json:"phone"`
			ChatJID  string `json:"chatJid"`
			Name     string `json:"name"`
			AutoSend bool   `json:"autoSend"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		chatJID := strings.TrimSpace(body.ChatJID)
		history, _ := wsMgr.GetContactHistoryAndHandover(uid, chatJID, body.Phone)
		lastCustomerMsg := ""
		for i := len(history) - 1; i >= 0; i-- {
			if history[i].Direction == "in" && strings.TrimSpace(history[i].Text) != "" {
				lastCustomerMsg = strings.TrimSpace(history[i].Text)
				break
			}
		}
		if lastCustomerMsg == "" && len(history) > 0 {
			lastCustomerMsg = strings.TrimSpace(history[len(history)-1].Text)
		}
		if lastCustomerMsg == "" {
			lastCustomerMsg = "Hi"
		}
		extraCtx := "Read the conversation context carefully. If the customer asked a question, answer concisely using our business model, FAQs, and catalog. If they said thanks, ok, or no, send a brief warm polite closing."
		aiRes, aiErr := wsMgr.GenerateAIReply(uid, lastCustomerMsg, history, extraCtx, serverAIKeys, body.AutoSend)
		if aiErr != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": aiErr.Error()})
			return
		}
		replyText := strings.TrimSpace(aiRes.Reply)
		if !body.AutoSend {
			writeJSON(w, 200, map[string]any{"success": true, "reply": replyText, "model": aiRes.Model, "sent": false})
			return
		}
		if strings.HasPrefix(chatJID, "tg:") {
			if err := wsMgr.SendTelegramDirectReply(uid, chatJID, replyText, cfg.JwtSecret); err != nil {
				writeJSON(w, 503, map[string]any{"success": false, "error": err.Error()})
				return
			}
			contact, _, _ := wsMgr.AppendChatMessageWithSource(uid, chatJID, body.Phone, body.Name, "ai", "Wapp AI", replyText)
			writeJSON(w, 200, map[string]any{"success": true, "reply": replyText, "model": aiRes.Model, "sent": true, "contact": contact})
			return
		}
		if !hasAnyWhatsApp(uid) {
			writeJSON(w, 403, map[string]any{"success": false, "error": "Connect WhatsApp to send Wapp AI reply."})
			return
		}
		replyTarget := chatJID
		if replyTarget == "" {
			replyTarget = wsMgr.ResolveReplyTarget(uid, body.Phone)
		}
		msgID, disp, _, sendErr := sendReserved(uid, replyTarget, replyText, false, nil)
		if sendErr != nil {
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		logPhone := strings.TrimSpace(body.Phone)
		if logPhone == "" || strings.HasSuffix(logPhone, "@lid") {
			logPhone = disp
		}
		database.LogMessage(uid, logPhone, replyText, "delivered", msgID, "")
		contact, _, _ := wsMgr.AppendChatMessageWithSource(uid, replyTarget, body.Phone, body.Name, "ai", "Wapp AI", replyText)
		writeJSON(w, 200, map[string]any{"success": true, "reply": replyText, "model": aiRes.Model, "sent": true, "contact": contact, "messageId": msgID})
	}))

	// WhatsApp Channels (Newsletters): List, Create & Broadcast Post
	mux.HandleFunc("GET /api/workspace/channels", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		list, err := waMgr.ListUserChannels(uid)
		if err != nil {
			writeJSON(w, 200, map[string]any{"success": true, "channels": []any{}, "warning": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "channels": list})
	}))

	mux.HandleFunc("POST /api/workspace/channels", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Name        string `json:"name"`
			Description string `json:"description"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		if strings.TrimSpace(body.Name) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Channel name is required."})
			return
		}
		ch, err := waMgr.CreateUserChannel(uid, body.Name, body.Description)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "channel": ch})
	}))

	mux.HandleFunc("POST /api/workspace/channels/post", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			ChannelJID string `json:"channelJid"`
			Message    string `json:"message"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		if strings.TrimSpace(body.ChannelJID) == "" || strings.TrimSpace(body.Message) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Channel and message are required."})
			return
		}
		msgID, _, _, sendErr := sendReserved(uid, strings.TrimSpace(body.ChannelJID), strings.TrimSpace(body.Message), true, nil)
		if sendErr != nil {
			writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "messageId": msgID})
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
			Name              string   `json:"name"`
			Message           string   `json:"message"`
			AudienceTag       string   `json:"audienceTag"`
			CustomPhones      []string `json:"customPhones"`
			IncludeStopFooter bool     `json:"includeStopFooter"`
			DailyLimit        int      `json:"dailyLimit"`
			SendNow           bool     `json:"sendNow"`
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
		maxAllowed := body.DailyLimit
		if body.SendNow && !hasAnyWhatsApp(uid) {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "OWN_WHATSAPP_REQUIRED",
				"error":   "Connect WhatsApp (QR or Meta Cloud API) to send broadcasts.",
			})
			return
		}
		crm, _ := wsMgr.GetCRM(uid)
		var recipients []workspace.CRMContact
		seenPhone := map[string]bool{}
		if body.AudienceTag != "custom" {
			for _, ct := range crm.Contacts {
				if ct.Unsubscribed {
					continue
				}
				if body.AudienceTag != "all" && !strings.EqualFold(ct.Tag, body.AudienceTag) {
					continue
				}
				norm := workspace.NormalizePhone(ct.Phone)
				if norm == "" || seenPhone[norm] {
					continue
				}
				seenPhone[norm] = true
				recipients = append(recipients, ct)
				if len(recipients) >= maxAllowed {
					break
				}
			}
		}
		for _, rawP := range body.CustomPhones {
			if len(recipients) >= maxAllowed {
				break
			}
			norm := workspace.NormalizePhone(rawP)
			if norm == "" || seenPhone[norm] {
				continue
			}
			seenPhone[norm] = true
			recipients = append(recipients, workspace.CRMContact{
				Name:    norm,
				Phone:   norm,
				OptedIn: true,
			})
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
				sent, failed := 0, 0
				for _, ct := range targets {
					if strings.HasPrefix(ct.ChatJID, "tg:") {
						if tErr := wsMgr.SendTelegramDirectReply(uid, ct.ChatJID, bc.Message, cfg.JwtSecret); tErr != nil {
							failed++
						} else {
							sent++
							_, _, _ = wsMgr.AppendChatMessageWithJID(uid, ct.ChatJID, ct.Phone, ct.Name, "out", bc.Message)
						}
						continue
					}
					if !hasAnyWhatsApp(uid) {
						failed++
						continue
					}
					dest := ct.ChatJID
					if dest == "" {
						dest = wsMgr.ResolveReplyTarget(uid, ct.Phone)
					}
					msgID, disp, _, sendErr := sendReserved(uid, dest, bc.Message, false, nil)
					if sendErr != nil {
						failed++
						database.LogMessage(uid, ct.Phone, bc.Message, "failed", "", sendErr.Error())
					} else {
						sent++
						logP := ct.Phone
						if logP == "" || strings.HasSuffix(logP, "@lid") {
							logP = disp
						}
						database.LogMessage(uid, logP, bc.Message, "delivered", msgID, "")
						_, _, _ = wsMgr.AppendChatMessageWithJID(uid, dest, ct.Phone, ct.Name, "out", bc.Message)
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
				eventBroker.Publish(uid, "broadcast_updated", map[string]any{
					"id":     bc.ID,
					"status": bc.Status,
					"sent":   sent,
					"failed": failed,
				})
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

	// Communities + Live WhatsApp Groups
	mux.HandleFunc("GET /api/workspace/whatsapp/groups", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		groups, err := waMgr.ListUserGroups(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 200, map[string]any{"success": false, "groups": []any{}, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "groups": groups})
	}))

	mux.HandleFunc("GET /api/workspace/community", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.ListCommunities(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "communities": items})
	}))

	mux.HandleFunc("POST /api/workspace/community", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			workspace.Community
			ParticipantPhones []string `json:"participantPhones"`
			CreateOnWhatsApp  bool     `json:"createOnWhatsApp"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		if strings.TrimSpace(body.Name) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Community name is required."})
			return
		}
		comm := body.Community
		warning := ""
		// If creating a new community without an existing GroupJID and QR WhatsApp is connected, create a real WhatsApp Group!
		if comm.ID == "" && strings.TrimSpace(comm.GroupJID) == "" && (body.CreateOnWhatsApp || len(body.ParticipantPhones) > 0) {
			if grp, gErr := waMgr.CreateUserGroup(uid, comm.Name, comm.Description, body.ParticipantPhones); gErr == nil {
				comm.GroupJID = grp.JID
				if grp.InviteLink != "" {
					comm.InviteLink = grp.InviteLink
				}
				if grp.MemberCount > 0 {
					comm.MemberCount = grp.MemberCount
				}
			} else {
				warning = "Saved in Whape, but WhatsApp group creation failed: " + gErr.Error()
			}
		}
		saved, err := wsMgr.SaveCommunity(uid, comm)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "community": saved, "warning": warning})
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
			if !hasAnyWhatsApp(uid) {
				writeJSON(w, 403, map[string]any{
					"success": false,
					"code":    "OWN_WHATSAPP_REQUIRED",
					"error":   "Connect WhatsApp (QR session) to post to a WhatsApp group.",
				})
				return
			}
			if _, _, _, sendErr := sendReserved(uid, body.GroupJID, body.Text, strings.HasSuffix(body.GroupJID, "@newsletter"), nil); sendErr != nil {
				writeJSON(w, 503, map[string]any{"success": false, "error": sendErr.Error()})
				return
			}
			reached = 1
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

	// Sandboxed AI Automation Builder Copilot (creates unlimited WA/TG/IG automations from chat; zero server/internal access)
	mux.HandleFunc("POST /api/workspace/ai/copilot", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		if !allowRate("copilot:"+uid, 40, 10*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many AI Builder requests. Please wait a minute."})
			return
		}
		var body struct {
			Message string                  `json:"message"`
			History []workspace.CopilotTurn `json:"history"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Message) == "" {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Type what automation you want to create."})
			return
		}
		res, err := wsMgr.RunAICopilot(uid, body.Message, body.History, serverAIKeys, cfg.GoogleClientID, cfg.GoogleClientSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "copilot": res})
	}))

	// Universal ₹0.10 AI Billing Ledger across WhatsApp, Telegram, Instagram & App AI Builder
	mux.HandleFunc("GET /api/workspace/billing/ai", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		ledger, err := wsMgr.GetAIBilling(fmt.Sprint(c["id"]), serverAIKeys)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load AI billing."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "billing": ledger})
	}))

	// Pro-only Daily AI Business Learning & Lead Chat Summarizer (auto-updates BUSINESS.md)
	mux.HandleFunc("GET /api/workspace/ai/learning", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		stats, _ := database.GetUserStats(uid, true)
		isProUser := stats != nil && strings.EqualFold(stats.Profile.Plan, "pro")
		st, err := wsMgr.GetDailyLearning(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load daily learning."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "isPro": isProUser, "learning": st})
	}))

	mux.HandleFunc("PUT /api/workspace/ai/learning", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		stats, sErr := database.GetUserStats(uid, true)
		if sErr != nil || stats == nil || !strings.EqualFold(stats.Profile.Plan, "pro") {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "PRO_REQUIRED",
				"error":   "Daily AI Self-Learning is available exclusively on the Pro plan (₹299/mo).",
			})
			return
		}
		var body struct {
			Enabled bool `json:"enabled"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON"})
			return
		}
		st, err := wsMgr.SetDailyLearningEnabled(uid, body.Enabled)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "learning": st})
	}))

	mux.HandleFunc("POST /api/workspace/ai/learning/run", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		if !allowRate("learn:"+uid, 12, 10*time.Minute) {
			writeJSON(w, 429, map[string]any{"success": false, "error": "Too many learning runs. Please wait a few minutes."})
			return
		}
		stats, sErr := database.GetUserStats(uid, true)
		if sErr != nil || stats == nil || !strings.EqualFold(stats.Profile.Plan, "pro") {
			writeJSON(w, 403, map[string]any{
				"success": false,
				"code":    "PRO_REQUIRED",
				"error":   "Daily AI Self-Learning is available exclusively on the Pro plan (₹299/mo).",
			})
			return
		}
		entry, st, err := wsMgr.RunDailyBusinessLearning(uid, serverAIKeys, true)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		readme, _, _ := wsMgr.GetBusinessReadme(uid)
		writeJSON(w, 200, map[string]any{
			"success":        true,
			"entry":          entry,
			"learning":       st,
			"businessReadme": readme,
		})
	}))

	// 1 MB Persistent AI Builder Memory (remembers what the user built across chat sessions)
	mux.HandleFunc("GET /api/workspace/ai/memory", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		mem, err := wsMgr.GetAIMemory(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load AI memory."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "memory": mem})
	}))

	mux.HandleFunc("DELETE /api/workspace/ai/memory", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		mem, err := wsMgr.ClearAIMemory(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not clear AI memory."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "memory": mem})
	}))

	// Connectors (Google Console OAuth Sheets + Organized 1-Click Creator + WhatsApp Owner Alerts)
	mux.HandleFunc("GET /api/workspace/connectors", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		conn, err := wsMgr.GetConnectors(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load connectors."})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":               true,
			"connectors":            conn.Safe(),
			"googleOAuthConfigured": cfg.GoogleClientID != "" && cfg.GoogleClientSecret != "",
			"googleRedirectUri":     cfg.GoogleRedirectURI,
		})
	}))

	mux.HandleFunc("PUT /api/workspace/connectors", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.ConnectorsConfig
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid request body."})
			return
		}
		saved, err := wsMgr.SaveConnectors(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "connectors": saved.Safe()})
	}))

	mux.HandleFunc("GET /api/workspace/connectors/google/auth-url", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if cfg.GoogleClientID == "" || cfg.GoogleClientSecret == "" {
			writeJSON(w, 400, map[string]any{
				"success":     false,
				"configured":  false,
				"redirectUri": cfg.GoogleRedirectURI,
				"error":       "Google Console OAuth credentials (GOOGLE_OAUTH_CLIENT_ID & GOOGLE_OAUTH_CLIENT_SECRET) are not configured on the server yet.",
			})
			return
		}
		redirectURI := resolveRedirectURI(r, cfg.GoogleRedirectURI, "/api/workspace/connectors/google/callback")
		returnOrigin := pickSafeReturnOrigin(r, cfg.FrontendURL)
		authURL, err := wsMgr.BuildGoogleAuthURL(fmt.Sprint(c["id"]), cfg.JwtSecret, cfg.GoogleClientID, redirectURI, returnOrigin)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "authUrl": authURL})
	}))

	mux.HandleFunc("GET /api/workspace/connectors/google/callback", func(w http.ResponseWriter, r *http.Request) {
		returnBase := cfg.FrontendURL
		renderCallback := func(ok bool, email, errMsg string) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			safeEmail := html.EscapeString(email)
			safeErr := html.EscapeString(errMsg)
			statusParam := "error"
			if ok {
				statusParam = "connected"
			}
			redirectTarget := strings.TrimRight(returnBase, "/") + "/workspace?tab=connectors&google=" + statusParam
			payloadJSON, _ := json.Marshal(map[string]any{
				"type":    "whape_google_oauth",
				"success": ok,
				"email":   email,
				"error":   errMsg,
			})
			title := "Google Connected!"
			subtitle := "Linked " + safeEmail + " to Whape. You can close this window."
			if !ok {
				title = "Could not connect Google"
				subtitle = safeErr
			}
			fmt.Fprintf(w, `<!DOCTYPE html><html><head><meta charset="utf-8"><title>%s</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#F1F0EB;color:#171614;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;}
.card{background:#fff;border:1px solid #EAE8E1;border-radius:16px;padding:28px 32px;max-width:420px;text-align:center;}
h2{margin:0 0 8px;font-size:18px;}p{margin:0 0 18px;font-size:13px;color:#66635B;line-height:1.5;}
a{display:inline-block;padding:10px 18px;border-radius:10px;background:#128C4A;color:#fff;text-decoration:none;font-size:13px;font-weight:600;}</style></head>
<body><div class="card"><h2>%s</h2><p>%s</p><a href="%s">Back to Whape</a></div>
<script>
try {
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage(%s, "*");
    setTimeout(function(){ window.close(); }, 600);
  } else {
    setTimeout(function(){ window.location.href = %q; }, 1200);
  }
} catch(e) {
  window.location.href = %q;
}
</script></body></html>`, title, title, subtitle, html.EscapeString(redirectTarget), string(payloadJSON), redirectTarget, redirectTarget)
		}

		if gErr := strings.TrimSpace(r.URL.Query().Get("error")); gErr != "" {
			renderCallback(false, "", "Google sign-in was cancelled ("+gErr+").")
			return
		}
		code := strings.TrimSpace(r.URL.Query().Get("code"))
		state := strings.TrimSpace(r.URL.Query().Get("state"))
		if code == "" || state == "" {
			renderCallback(false, "", "Missing authorization code from Google.")
			return
		}
		uid, stOrigin, err := workspace.VerifyGoogleState(state, cfg.JwtSecret)
		if err != nil {
			renderCallback(false, "", err.Error())
			return
		}
		if stOrigin != "" && isAllowedOrigin(stOrigin) {
			returnBase = stOrigin
		}
		redirectURI := resolveRedirectURI(r, cfg.GoogleRedirectURI, "/api/workspace/connectors/google/callback")
		saved, err := wsMgr.ExchangeGoogleCode(uid, code, cfg.GoogleClientID, cfg.GoogleClientSecret, redirectURI)
		if err != nil {
			renderCallback(false, "", err.Error())
			return
		}
		// Automatically create & organize the Google Sheet database immediately upon connecting!
		if saved.GoogleSheet.SpreadsheetID == "" {
			if createdCfg, createErr := wsMgr.CreateOrganizedGoogleSheet(uid, "", cfg.GoogleClientID, cfg.GoogleClientSecret); createErr == nil {
				saved = createdCfg
			} else {
				log.Printf("[Google OAuth %s] Auto-create sheet failed (user can retry in Connectors): %v", uid, createErr)
			}
		}
		renderCallback(true, saved.GoogleSheet.GoogleEmail, "")
	})

	mux.HandleFunc("POST /api/workspace/connectors/google/create-sheet", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			Title string `json:"title"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		saved, err := wsMgr.CreateOrganizedGoogleSheet(uid, body.Title, cfg.GoogleClientID, cfg.GoogleClientSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":        true,
			"connectors":     saved.Safe(),
			"spreadsheetUrl": saved.GoogleSheet.SpreadsheetURL,
		})
	}))

	mux.HandleFunc("POST /api/workspace/connectors/google/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		saved, err := wsMgr.DisconnectGoogle(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "connectors": saved.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/connectors/sheet/test", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		if err := wsMgr.PushRowToGoogleSheet(uid, workspace.SheetRowPayload{
			Type:     "test",
			Workflow: "Whape Connection Test",
			Customer: "Sample Customer",
			Phone:    "+919876543210",
			Field:    "Booking Slot",
			Answer:   "4:00 PM · Confirmed",
			Status:   "Connected",
		}, cfg.GoogleClientID, cfg.GoogleClientSecret); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{"success": true, "connectors": conn.Safe()})
	}))

	// Early Access / Testing-Only Database Connectors (Supabase, Cloudflare, Neon DB ONLY)
	mux.HandleFunc("GET /api/workspace/connectors/databases", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		conn, err := wsMgr.GetConnectors(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load database connectors."})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":     true,
			"earlyAccess": true,
			"testingOnly": true,
			"databases":   conn.Databases.Safe(),
		})
	}))

	mux.HandleFunc("PUT /api/workspace/connectors/databases/{provider}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		var body workspace.DBConnectorSaveRequest
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		saved, err := wsMgr.SaveDatabaseConnector(uid, provider, cfg.JwtSecret, body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"database":  saved,
			"databases": conn.Databases.Safe(),
		})
	}))

	mux.HandleFunc("POST /api/workspace/connectors/databases/{provider}/test", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		res, err := wsMgr.TestDatabaseConnector(uid, provider, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error(), "database": res})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{
			"success":   res.Connected,
			"database":  res,
			"databases": conn.Databases.Safe(),
			"error": func() string {
				if !res.Connected {
					return res.StatusMessage
				}
				return ""
			}(),
		})
	}))

	mux.HandleFunc("GET /api/workspace/connectors/databases/{provider}/status", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		if r.URL.Query().Get("live") == "1" {
			res, err := wsMgr.TestDatabaseConnector(uid, provider, cfg.JwtSecret)
			if err != nil {
				writeJSON(w, 400, map[string]any{"success": false, "error": err.Error(), "database": res})
				return
			}
			writeJSON(w, 200, map[string]any{"success": true, "database": res})
			return
		}
		conn, err := wsMgr.GetConnectors(uid)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load database status."})
			return
		}
		safe := conn.Databases.Safe()
		var target workspace.ExternalDBConfig
		switch strings.ToLower(strings.TrimSpace(provider)) {
		case "supabase":
			target = safe.Supabase
		case "cloudflare":
			target = safe.Cloudflare
		case "neon":
			target = safe.Neon
		default:
			writeJSON(w, 400, map[string]any{"success": false, "error": "Unsupported database provider. Only supabase, cloudflare, and neon are supported."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "database": target})
	}))

	mux.HandleFunc("DELETE /api/workspace/connectors/databases/{provider}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		res, err := wsMgr.DisconnectDatabaseConnector(uid, provider)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{
			"success":   true,
			"database":  res,
			"databases": conn.Databases.Safe(),
		})
	}))

	// Early Access (Text Only) AI Model Connectors (OpenAI/ChatGPT, Anthropic, DeepSeek, OpenRouter, Gemini, Groq)
	mux.HandleFunc("PUT /api/workspace/connectors/ai-models/{provider}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		var body workspace.AIModelSaveRequest
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		saved, err := wsMgr.SaveAIModelConnector(uid, provider, cfg.JwtSecret, body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{
			"success":  true,
			"model":    saved,
			"aiModels": conn.AIModels.Safe(),
		})
	}))

	mux.HandleFunc("POST /api/workspace/connectors/ai-models/{provider}/test", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		res, err := wsMgr.TestAIModelConnector(uid, provider, cfg.JwtSecret)
		conn, _ := wsMgr.GetConnectors(uid)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error(), "model": res, "aiModels": conn.AIModels.Safe()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "model": res, "aiModels": conn.AIModels.Safe()})
	}))

	mux.HandleFunc("DELETE /api/workspace/connectors/ai-models/{provider}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		provider := r.PathValue("provider")
		res, err := wsMgr.DisconnectAIModelConnector(uid, provider)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		conn, _ := wsMgr.GetConnectors(uid)
		writeJSON(w, 200, map[string]any{"success": true, "model": res, "aiModels": conn.AIModels.Safe()})
	}))

	// ---------------- INSTAGRAM AUTOMATION (Meta Unified Login + Official Webhooks) ----------------
	mux.HandleFunc("GET /api/workspace/instagram", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		ig, err := wsMgr.GetInstagram(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load Instagram settings."})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":                 true,
			"instagram":               ig.Safe(),
			"metaConfigured":          cfg.InstagramAppID != "" && cfg.InstagramAppSecret != "",
			"metaAppId":               cfg.InstagramAppID,
			"metaConfigId":            cfg.MetaConfigID,
			"metaRedirectUri":         cfg.MetaRedirectURI,
			"webhookCallbackUrl":      "https://wapi.5araang.in/api/webhooks/instagram",
			"dataDeletionUrl":         "https://wapi.5araang.in/api/instagram/data-deletion",
			"webhookVerifyConfigured": cfg.MetaWebhookVerifyToken != "",
		})
	}))

	mux.HandleFunc("GET /api/workspace/instagram/auth-url", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if cfg.InstagramAppID == "" || cfg.InstagramAppSecret == "" {
			writeJSON(w, 400, map[string]any{
				"success":     false,
				"configured":  false,
				"redirectUri": cfg.MetaRedirectURI,
				"error":       "Add INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET to your VPS .env to enable 1-click Instagram Login.",
			})
			return
		}
		redirectURI := resolveRedirectURI(r, cfg.MetaRedirectURI, "/api/workspace/instagram/callback")
		returnOrigin := pickSafeReturnOrigin(r, cfg.FrontendURL)
		authURL, err := wsMgr.BuildInstagramAuthURL(
			fmt.Sprint(c["id"]),
			cfg.JwtSecret,
			cfg.MetaAppID,
			cfg.MetaConfigID,
			redirectURI,
			cfg.MetaGraphVersion,
			returnOrigin,
		)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "authUrl": authURL})
	}))

	mux.HandleFunc("GET /api/workspace/instagram/callback", func(w http.ResponseWriter, r *http.Request) {
		returnBase := cfg.FrontendURL
		renderIGCallback := func(ok bool, username, errMsg string) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			safeUser := html.EscapeString(username)
			safeErr := html.EscapeString(errMsg)
			statusParam := "error"
			if ok {
				statusParam = "connected"
			}
			redirectTarget := strings.TrimRight(returnBase, "/") + "/workspace?tab=instagram&ig=" + statusParam
			payloadJSON, _ := json.Marshal(map[string]any{
				"type":     "whape_ig_oauth",
				"success":  ok,
				"username": username,
				"error":    errMsg,
			})
			title := "Instagram Connected!"
			subtitle := "Linked @" + safeUser + " to Whape. You can close this window."
			if !ok {
				title = "Could not connect Instagram"
				subtitle = safeErr
			}
			fmt.Fprintf(w, `<!DOCTYPE html><html><head><meta charset="utf-8"><title>%s</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#F1F0EB;color:#171614;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;}
.card{background:#fff;border:1px solid #EAE8E1;border-radius:16px;padding:28px 32px;max-width:420px;text-align:center;}
h2{margin:0 0 8px;font-size:18px;}p{margin:0 0 18px;font-size:13px;color:#66635B;line-height:1.5;}
a{display:inline-block;padding:10px 18px;border-radius:10px;background:#171614;color:#fff;text-decoration:none;font-size:13px;font-weight:600;}</style></head>
<body><div class="card"><h2>%s</h2><p>%s</p><a href="%s">Back to Whape</a></div>
<script>
try {
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage(%s, "*");
    setTimeout(function(){ window.close(); }, 600);
  } else {
    setTimeout(function(){ window.location.href = %q; }, 1200);
  }
} catch(e) {
  window.location.href = %q;
}
</script></body></html>`, title, title, subtitle, html.EscapeString(redirectTarget), string(payloadJSON), redirectTarget, redirectTarget)
		}

		if mErr := strings.TrimSpace(r.URL.Query().Get("error_message")); mErr != "" {
			renderIGCallback(false, "", mErr)
			return
		}
		if mErr := strings.TrimSpace(r.URL.Query().Get("error")); mErr != "" {
			renderIGCallback(false, "", "Instagram login was cancelled ("+mErr+").")
			return
		}
		code := strings.TrimSpace(r.URL.Query().Get("code"))
		state := strings.TrimSpace(r.URL.Query().Get("state"))
		if code == "" || state == "" {
			renderIGCallback(false, "", "Missing authorization code from Meta.")
			return
		}
		uid, stOrigin, err := workspace.VerifyInstagramState(state, cfg.JwtSecret)
		if err != nil {
			renderIGCallback(false, "", err.Error())
			return
		}
		if stOrigin != "" && isAllowedOrigin(stOrigin) {
			returnBase = stOrigin
		}
		redirectURI := resolveRedirectURI(r, cfg.MetaRedirectURI, "/api/workspace/instagram/callback")
		saved, err := wsMgr.ExchangeInstagramCode(uid, code, cfg.MetaAppID, cfg.MetaAppSecret, redirectURI, cfg.MetaGraphVersion, cfg.JwtSecret)
		if err != nil {
			renderIGCallback(false, "", err.Error())
			return
		}
		renderIGCallback(true, saved.Username, "")
	})

	// Direct Tester / SUAT Token Connect (ideal for Standard Access testing before App Review)
	mux.HandleFunc("POST /api/workspace/instagram/connect-token", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			AccessToken string `json:"accessToken"`
			IGAccountID string `json:"igAccountId"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		saved, err := wsMgr.ConnectInstagramWithToken(uid, body.AccessToken, body.IGAccountID, 0, cfg.MetaGraphVersion, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "instagram": saved.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/instagram/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			DeleteAllData bool `json:"deleteAllData"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		saved, err := wsMgr.DisconnectInstagram(uid, body.DeleteAllData, cfg.MetaGraphVersion, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "instagram": saved.Safe()})
	}))

	mux.HandleFunc("GET /api/workspace/instagram/media", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		items, err := wsMgr.FetchInstagramMedia(fmt.Sprint(c["id"]), cfg.MetaGraphVersion, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "media": items})
	}))

	mux.HandleFunc("POST /api/workspace/instagram/rules", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.InstagramRule
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid rule payload."})
			return
		}
		savedCfg, savedRule, err := wsMgr.SaveInstagramRule(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "rule": savedRule, "instagram": savedCfg.Safe()})
	}))

	mux.HandleFunc("PUT /api/workspace/instagram/rules/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.InstagramRule
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid rule payload."})
			return
		}
		body.ID = r.PathValue("id")
		savedCfg, savedRule, err := wsMgr.SaveInstagramRule(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "rule": savedRule, "instagram": savedCfg.Safe()})
	}))

	mux.HandleFunc("DELETE /api/workspace/instagram/rules/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		savedCfg, err := wsMgr.DeleteInstagramRule(fmt.Sprint(c["id"]), r.PathValue("id"))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "instagram": savedCfg.Safe()})
	}))

	// Meta Official Webhook Endpoint (GET handshake + POST HMAC-SHA256 verified events)
	mux.HandleFunc("GET /api/webhooks/instagram", func(w http.ResponseWriter, r *http.Request) {
		mode := r.URL.Query().Get("hub.mode")
		token := r.URL.Query().Get("hub.verify_token")
		challenge := r.URL.Query().Get("hub.challenge")
		if mode == "subscribe" && cfg.MetaWebhookVerifyToken != "" && safeEq(token, cfg.MetaWebhookVerifyToken) {
			w.Header().Set("Content-Type", "text/plain")
			w.WriteHeader(200)
			_, _ = w.Write([]byte(challenge))
			return
		}
		http.Error(w, "verification failed", 403)
	})

	mux.HandleFunc("POST /api/webhooks/instagram", func(w http.ResponseWriter, r *http.Request) {
		raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
		if err != nil {
			http.Error(w, "bad body", 400)
			return
		}
		sigHeader := r.Header.Get("X-Hub-Signature-256")
		validSig := workspace.VerifyMetaSignature(raw, sigHeader, cfg.MetaAppSecret) ||
			(cfg.InstagramAppSecret != "" && workspace.VerifyMetaSignature(raw, sigHeader, cfg.InstagramAppSecret))
		if !validSig {
			http.Error(w, "bad signature", 401)
			return
		}
		// Acknowledge fast per Meta requirements, then process asynchronously
		w.WriteHeader(200)
		_, _ = w.Write([]byte("EVENT_RECEIVED"))
		go wsMgr.ProcessInstagramWebhook(raw, cfg.MetaGraphVersion, cfg.JwtSecret)
	})

	// Meta App Review Public Data Deletion & Deauthorize Endpoints
	mux.HandleFunc("GET /api/instagram/data-deletion", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		code := html.EscapeString(r.URL.Query().Get("code"))
		statusBlock := ""
		if code != "" {
			statusBlock = fmt.Sprintf(`<div class="box"><strong>Deletion Request Confirmed</strong><br>Confirmation Code: <code>%s</code><br>All Instagram access tokens, webhook subscriptions, automation rules, and comment/DM logs linked to your account have been scheduled for deletion.</div>`, code)
		}
		fmt.Fprintf(w, `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Whape — Instagram Data Deletion</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#F1F0EB;color:#171614;margin:0;padding:40px 20px;line-height:1.6;}
.wrap{max-width:680px;margin:0 auto;background:#fff;border:1px solid #EAE8E1;border-radius:18px;padding:32px;}
h1{font-size:22px;margin:0 0 12px;}h2{font-size:15px;margin:22px 0 8px;}p,li{font-size:14px;color:#55524B;}
.box{background:#EDF9F2;border:1px solid #CBEFD9;color:#128C4A;padding:14px 16px;border-radius:12px;font-size:13px;margin:16px 0;}
code{background:#F5F4EF;padding:2px 6px;border-radius:6px;font-size:12px;}</style></head>
<body><div class="wrap">
<h1>Whape — Instagram Data Deletion Instructions</h1>
<p>Whape uses the official Meta Instagram API only to run comment replies and comment-to-DM automations that you explicitly configure for your own Instagram Business or Creator account.</p>
%s
<h2>How to disconnect and delete your Instagram data immediately</h2>
<ol>
  <li>Sign in to your Whape Workspace at <a href="%s/workspace">%s/workspace</a>.</li>
  <li>Open the <strong>Instagram</strong> tab in the left sidebar.</li>
  <li>Click <strong>Disconnect &amp; Delete Data</strong>. This immediately revokes our webhook subscription and permanently deletes your encrypted Instagram access token, automation rules, and activity logs from our server.</li>
</ol>
<h2>Remove access from Instagram / Facebook</h2>
<p>You can also remove Whape anytime inside Instagram → <strong>Settings → Apps and websites</strong>. To request manual verification of deletion, email <strong>support@5araang.in</strong> with your Instagram username.</p>
</div></body></html>`, statusBlock, html.EscapeString(cfg.FrontendURL), html.EscapeString(cfg.FrontendURL))
	})

	mux.HandleFunc("POST /api/instagram/data-deletion", func(w http.ResponseWriter, r *http.Request) {
		b := make([]byte, 6)
		_, _ = rand.Read(b)
		code := "whape_del_" + hex.EncodeToString(b)
		writeJSON(w, 200, map[string]any{
			"url":               "https://wapi.5araang.in/api/instagram/data-deletion?code=" + code,
			"confirmation_code": code,
		})
	})

	mux.HandleFunc("POST /api/instagram/deauthorize", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"success": true})
	})

	// ---------------- TELEGRAM BOT AUTOMATION (Official Bot API + Webhooks) ----------------
	mux.HandleFunc("GET /api/workspace/telegram", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		tg, err := wsMgr.GetTelegram(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load Telegram settings."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "telegram": tg.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/telegram/bot/connect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			BotToken string `json:"botToken"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		saved, err := wsMgr.ConnectTelegramBot(uid, body.BotToken, "https://wapi.5araang.in", cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "telegram": saved.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/telegram/bot/disconnect", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		saved, err := wsMgr.DisconnectTelegramBot(fmt.Sprint(c["id"]), cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "telegram": saved.Safe()})
	}))

	mux.HandleFunc("PUT /api/workspace/telegram/settings", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body struct {
			WelcomeEnabled     bool                       `json:"welcomeEnabled"`
			WelcomeText        string                     `json:"welcomeText"`
			WelcomeButtons     []workspace.TelegramButton `json:"welcomeButtons"`
			AIAutoReplyEnabled bool                       `json:"aiAutoReplyEnabled"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		saved, err := wsMgr.SaveTelegramSettings(fmt.Sprint(c["id"]), body.WelcomeEnabled, body.WelcomeText, body.WelcomeButtons, body.AIAutoReplyEnabled)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "telegram": saved.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/telegram/rules", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.TelegramRule
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid rule payload."})
			return
		}
		savedCfg, savedRule, err := wsMgr.SaveTelegramRule(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "rule": savedRule, "telegram": savedCfg.Safe()})
	}))

	mux.HandleFunc("PUT /api/workspace/telegram/rules/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body workspace.TelegramRule
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid rule payload."})
			return
		}
		body.ID = r.PathValue("id")
		savedCfg, savedRule, err := wsMgr.SaveTelegramRule(fmt.Sprint(c["id"]), body)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "rule": savedRule, "telegram": savedCfg.Safe()})
	}))

	mux.HandleFunc("DELETE /api/workspace/telegram/rules/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		savedCfg, err := wsMgr.DeleteTelegramRule(fmt.Sprint(c["id"]), r.PathValue("id"))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "telegram": savedCfg.Safe()})
	}))

	mux.HandleFunc("POST /api/workspace/telegram/broadcast", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		uid := fmt.Sprint(c["id"])
		var body struct {
			TargetMode    string                    `json:"targetMode"` // "subscribers" | "channel"
			ChannelChatID string                    `json:"channelChatId"`
			Text          string                    `json:"text"`
			Button        *workspace.TelegramButton `json:"button"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": "Invalid JSON body."})
			return
		}
		sent, failed, savedCfg, err := wsMgr.SendTelegramBroadcast(uid, body.TargetMode, body.ChannelChatID, body.Text, body.Button, cfg.JwtSecret)
		if err != nil {
			writeJSON(w, 400, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{
			"success":  true,
			"sent":     sent,
			"failed":   failed,
			"telegram": savedCfg.Safe(),
		})
	}))

	// Per-User Structured Records (Bookings, Orders, Custom Flow Submissions)
	mux.HandleFunc("GET /api/workspace/records", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		collections, err := wsMgr.ListAllRecords(fmt.Sprint(c["id"]))
		if err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": "Could not load records."})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "collections": collections})
	}))

	mux.HandleFunc("DELETE /api/workspace/records/{collection}/{id}", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if err := wsMgr.DeleteRecord(fmt.Sprint(c["id"]), r.PathValue("collection"), r.PathValue("id")); err != nil {
			writeJSON(w, 500, map[string]any{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true})
	}))

	// Public Official Telegram Bot Webhook (verified per-bot with X-Telegram-Bot-Api-Secret-Token)
	mux.HandleFunc("POST /api/webhooks/telegram/{botId}", func(w http.ResponseWriter, r *http.Request) {
		botID := strings.TrimSpace(r.PathValue("botId"))
		uid, ok := wsMgr.VerifyTelegramWebhookSecret(botID, r.Header.Get("X-Telegram-Bot-Api-Secret-Token"))
		if !ok {
			http.Error(w, "unauthorized", 401)
			return
		}
		raw, err := io.ReadAll(io.LimitReader(r.Body, 2<<20))
		if err != nil {
			http.Error(w, "bad body", 400)
			return
		}
		w.WriteHeader(200)
		_, _ = w.Write([]byte(`{"ok":true}`))
		go func(u string, body []byte) {
			st, _ := database.GetUserStats(u, hasAnyWhatsApp(u))
			isPro := st != nil && strings.EqualFold(st.Profile.Plan, "pro")
			wsMgr.ProcessTelegramWebhook(u, body, cfg.JwtSecret, serverAIKeys, cfg.GoogleClientID, cfg.GoogleClientSecret, isPro, cfg.FrontendURL)
		}(uid, raw)
	})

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

	goneAdminWA := requireAdmin(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 410, map[string]any{"error": "Connect your account from the workspace"})
	})
	mux.HandleFunc("GET /api/admin/whatsapp/", goneAdminWA)
	mux.HandleFunc("POST /api/admin/whatsapp/", goneAdminWA)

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

	createRazorpayResource := func(path string, body map[string]any) (string, error) {
		data, err := json.Marshal(body)
		if err != nil {
			return "", err
		}
		req, err := http.NewRequest("POST", "https://api.razorpay.com/v1/"+path, bytes.NewReader(data))
		if err != nil {
			return "", err
		}
		req.SetBasicAuth(cfg.RazorpayKeyID, cfg.RazorpayKeySecret)
		req.Header.Set("Content-Type", "application/json")
		resp, err := (&http.Client{Timeout: 8 * time.Second}).Do(req)
		if err != nil {
			return "", err
		}
		defer resp.Body.Close()
		var result struct {
			ID string `json:"id"`
		}
		if resp.StatusCode >= 300 || json.NewDecoder(resp.Body).Decode(&result) != nil || result.ID == "" {
			return "", fmt.Errorf("Checkout is unavailable")
		}
		return result.ID, nil
	}
	mux.HandleFunc("POST /api/payments/razorpay/create-subscription", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		var body struct {
			Plan string `json:"plan"`
		}
		if json.NewDecoder(r.Body).Decode(&body) != nil || (body.Plan != "basic" && body.Plan != "pro") {
			writeJSON(w, 400, map[string]any{"error": "Choose Basic or Pro"})
			return
		}
		if cfg.RazorpayKeyID == "" || cfg.RazorpayKeySecret == "" {
			writeJSON(w, 503, map[string]any{"error": "Payments are not configured"})
			return
		}
		amount := cfg.BasicPriceINR
		if body.Plan == "pro" {
			amount = cfg.ProPriceINR
		}
		planID, err := createRazorpayResource("plans", map[string]any{
			"period": "monthly", "interval": 1,
			"item": map[string]any{"name": "Whape " + body.Plan, "currency": "INR", "amount": int(amount * 100)},
		})
		if err != nil {
			writeJSON(w, 502, map[string]any{"error": "Could not prepare checkout"})
			return
		}
		subID, err := createRazorpayResource("subscriptions", map[string]any{
			"plan_id": planID, "total_count": 12, "customer_notify": 1,
			"notes": map[string]string{"userId": fmt.Sprint(c["id"]), "plan": body.Plan},
		})
		if err != nil {
			writeJSON(w, 502, map[string]any{"error": "Could not start subscription"})
			return
		}
		writeJSON(w, 200, map[string]any{"success": true, "subscriptionId": subID, "keyId": cfg.RazorpayKeyID})
	}))

	mux.HandleFunc("POST /api/payments/razorpay/verify-subscription", requireUser(func(w http.ResponseWriter, r *http.Request, c jwt.MapClaims) {
		if cfg.RazorpayKeySecret == "" || cfg.RazorpayKeyID == "" {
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

		subReq, _ := http.NewRequest("GET", "https://api.razorpay.com/v1/subscriptions/"+url.PathEscape(body.SubID), nil)
		subReq.SetBasicAuth(cfg.RazorpayKeyID, cfg.RazorpayKeySecret)
		subResp, subErr := (&http.Client{Timeout: 8 * time.Second}).Do(subReq)
		if subErr != nil {
			writeJSON(w, 503, map[string]any{"error": "Subscription verification unavailable"})
			return
		}
		defer subResp.Body.Close()
		var sub struct {
			Notes map[string]string `json:"notes"`
		}
		if subResp.StatusCode != 200 || json.NewDecoder(subResp.Body).Decode(&sub) != nil || sub.Notes["userId"] != fmt.Sprint(c["id"]) {
			writeJSON(w, 403, map[string]any{"error": "Subscription owner mismatch"})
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
		activated := false
		defer func() {
			if !activated {
				paymentMu.Lock()
				delete(usedPaymentIDs, body.PaymentID)
				paymentMu.Unlock()
			}
		}()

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
				Status   string `json:"status"`
				Currency string `json:"currency"`
				Amount   int    `json:"amount"` // in paise
			}
			if json.NewDecoder(resp.Body).Decode(&payInfo) != nil || (payInfo.Status != "captured" || payInfo.Currency != "INR") {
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
		activated = true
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
			if isAllowedOrigin(origin) || cfg.NodeEnv != "production" {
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
		// Cap incoming request bodies (4 MB for Pro compressed media upload endpoint, 1 MB everywhere else)
		maxBody := int64(1 << 20)
		if r.URL.Path == "/api/workspace/media/upload" {
			maxBody = 4 << 20
		}
		r.Body = http.MaxBytesReader(w, r.Body, maxBody)
		mux.ServeHTTP(w, r)
	})

	addr := ":" + cfg.Port
	srv := &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	log.Printf("Whape Go Gateway running on %s", addr)
	if err := srv.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
