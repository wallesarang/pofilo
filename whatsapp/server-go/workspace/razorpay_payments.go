package workspace

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// ---------------- PER-USER MERCHANT RAZORPAY CREDENTIALS & AUTO-PAY LINKS ----------------
// Allows every Whape business to connect their OWN Razorpay Key ID + Secret directly inside
// an Automation node. When a customer hits the node, Whape creates a real Razorpay Payment Link
// using the business's name & context, sends it on WhatsApp, and automatically captures payment
// via Webhook (and verified return callback) to send instant Order ID confirmation — zero
// screenshots required!

type RazorpayMerchantConfig struct {
	Connected       bool    `json:"connected"`
	Mode            string  `json:"mode"` // "live" | "test"
	KeyID           string  `json:"keyId"`
	KeySecret       string  `json:"keySecret,omitempty"`     // stripped in Safe()
	WebhookSecret   string  `json:"webhookSecret,omitempty"` // stripped in Safe()
	BusinessLabel   string  `json:"businessLabel,omitempty"`
	TotalLinks      int     `json:"totalLinks"`
	TotalPaid       int     `json:"totalPaid"`
	TotalRevenueINR float64 `json:"totalRevenueINR"`
	ConnectedAt     string  `json:"connectedAt,omitempty"`
	UpdatedAt       string  `json:"updatedAt"`
}

type SafeRazorpayMerchantConfig struct {
	Connected        bool    `json:"connected"`
	Mode             string  `json:"mode"`
	KeyID            string  `json:"keyId"`
	KeyIDMask        string  `json:"keyIdMask,omitempty"`
	HasKeySecret     bool    `json:"hasKeySecret"`
	HasWebhookSecret bool    `json:"hasWebhookSecret"`
	WebhookURL       string  `json:"webhookUrl"`
	BusinessLabel    string  `json:"businessLabel,omitempty"`
	TotalLinks       int     `json:"totalLinks"`
	TotalPaid        int     `json:"totalPaid"`
	TotalRevenueINR  float64 `json:"totalRevenueINR"`
	ConnectedAt      string  `json:"connectedAt,omitempty"`
	UpdatedAt        string  `json:"updatedAt"`
}

func (c RazorpayMerchantConfig) Safe(uid, basePublicURL string) SafeRazorpayMerchantConfig {
	whBase := strings.TrimRight(strings.TrimSpace(basePublicURL), "/")
	if whBase == "" {
		whBase = "https://wapi.5araang.in"
	}
	return SafeRazorpayMerchantConfig{
		Connected:        c.Connected && strings.TrimSpace(c.KeyID) != "" && strings.TrimSpace(c.KeySecret) != "",
		Mode:             c.Mode,
		KeyID:            c.KeyID,
		KeyIDMask:        maskSecretKey(c.KeyID),
		HasKeySecret:     strings.TrimSpace(c.KeySecret) != "",
		HasWebhookSecret: strings.TrimSpace(c.WebhookSecret) != "",
		WebhookURL:       whBase + "/api/webhooks/razorpay/" + url.PathEscape(SanitizeUserID(uid)),
		BusinessLabel:    c.BusinessLabel,
		TotalLinks:       c.TotalLinks,
		TotalPaid:        c.TotalPaid,
		TotalRevenueINR:  math.Round(c.TotalRevenueINR*100) / 100,
		ConnectedAt:      c.ConnectedAt,
		UpdatedAt:        c.UpdatedAt,
	}
}

type PaymentOrderRecord struct {
	OrderID           string  `json:"orderId"`
	UserID            string  `json:"userId"`
	PaymentLinkID     string  `json:"paymentLinkId"`
	ShortURL          string  `json:"shortUrl"`
	RazorpayPaymentID string  `json:"razorpayPaymentId,omitempty"`
	AmountINR         float64 `json:"amountINR"`
	Currency          string  `json:"currency"`
	Description       string  `json:"description"`
	BusinessName      string  `json:"businessName"`
	CustomerName      string  `json:"customerName"`
	Phone             string  `json:"phone"`
	ChatJID           string  `json:"chatJid"`
	WorkflowName      string  `json:"workflowName"`
	ConfirmMessage    string  `json:"confirmMessage"`
	SheetTab          string  `json:"sheetTab,omitempty"`
	Status            string  `json:"status"` // "pending" | "paid" | "expired"
	CreatedAt         string  `json:"createdAt"`
	PaidAt            string  `json:"paidAt,omitempty"`
}

type MerchantPaymentLinkReq struct {
	AmountRaw      string
	Description    string
	CustomerName   string
	Phone          string
	ChatJID        string
	WorkflowName   string
	PromptMessage  string
	ConfirmMessage string
	SheetTab       string
	CallbackBase   string // e.g. "https://wapi.5araang.in"
}

var amountNumRegex = regexp.MustCompile(`[0-9]+(?:\.[0-9]{1,2})?`)

func ParseAmountINR(raw string) float64 {
	clean := strings.ReplaceAll(strings.TrimSpace(raw), ",", "")
	match := amountNumRegex.FindString(clean)
	if match == "" {
		return 0
	}
	v, err := strconv.ParseFloat(match, 64)
	if err != nil || v <= 0 || math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*100) / 100
}

func (m *Manager) GetMerchantRazorpay(rawUID string) (RazorpayMerchantConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return RazorpayMerchantConfig{}, err
	}
	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "razorpay_creds.json"), RazorpayMerchantConfig{})
	l.RUnlock()
	return cfg, nil
}

func (m *Manager) ListPaymentOrders(rawUID string) ([]PaymentOrderRecord, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	list := readJSONFile(filepath.Join(dir, "payment_orders.json"), []PaymentOrderRecord{})
	l.RUnlock()
	return list, nil
}

// ConnectMerchantRazorpay live-verifies the merchant's Key ID & Key Secret against Razorpay API
// and stores them securely (0600) in the user's isolated workspace folder.
func (m *Manager) ConnectMerchantRazorpay(rawUID, keyID, keySecret, webhookSecret, businessLabel string) (RazorpayMerchantConfig, error) {
	kid := strings.TrimSpace(keyID)
	ksec := strings.TrimSpace(keySecret)
	wsec := strings.TrimSpace(webhookSecret)
	biz := clipText(strings.TrimSpace(businessLabel), 80)

	existing, _ := m.GetMerchantRazorpay(rawUID)
	if ksec == "" && existing.KeySecret != "" && kid == existing.KeyID {
		ksec = existing.KeySecret
	}
	if wsec == "" && existing.WebhookSecret != "" {
		wsec = existing.WebhookSecret
	}

	if kid == "" {
		return RazorpayMerchantConfig{}, fmt.Errorf("Razorpay Key ID is required (starts with rzp_live_ or rzp_test_)")
	}
	if !strings.HasPrefix(kid, "rzp_live_") && !strings.HasPrefix(kid, "rzp_test_") {
		return RazorpayMerchantConfig{}, fmt.Errorf("Razorpay Key ID must start with rzp_live_ or rzp_test_")
	}
	if ksec == "" {
		return RazorpayMerchantConfig{}, fmt.Errorf("Razorpay Key Secret is required")
	}

	// Verify credentials live against Razorpay API
	req, err := http.NewRequest("GET", "https://api.razorpay.com/v1/payment_links?count=1", nil)
	if err != nil {
		return RazorpayMerchantConfig{}, err
	}
	req.SetBasicAuth(kid, ksec)
	resp, err := (&http.Client{Timeout: 12 * time.Second}).Do(req)
	if err != nil {
		return RazorpayMerchantConfig{}, fmt.Errorf("could not reach Razorpay API: %v", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 16*1024))
	if resp.StatusCode == 401 || resp.StatusCode == 403 {
		return RazorpayMerchantConfig{}, fmt.Errorf("Invalid Razorpay Key ID or Key Secret (HTTP %d)", resp.StatusCode)
	}
	if resp.StatusCode >= 400 {
		var rzpErr struct {
			Error struct {
				Description string `json:"description"`
			} `json:"error"`
		}
		_ = json.Unmarshal(respBytes, &rzpErr)
		if rzpErr.Error.Description != "" {
			return RazorpayMerchantConfig{}, fmt.Errorf("Razorpay error: %s", rzpErr.Error.Description)
		}
		return RazorpayMerchantConfig{}, fmt.Errorf("Razorpay verification failed (HTTP %d)", resp.StatusCode)
	}

	mode := "test"
	if strings.HasPrefix(kid, "rzp_live_") {
		mode = "live"
	}

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return RazorpayMerchantConfig{}, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "razorpay_creds.json")
	cur := readJSONFile(path, RazorpayMerchantConfig{})
	now := time.Now().UTC().Format(time.RFC3339)
	cur.Connected = true
	cur.Mode = mode
	cur.KeyID = kid
	cur.KeySecret = ksec
	cur.WebhookSecret = wsec
	if biz != "" {
		cur.BusinessLabel = biz
	}
	if cur.ConnectedAt == "" {
		cur.ConnectedAt = now
	}
	cur.UpdatedAt = now

	return cur, writeJSONAtomic(path, cur)
}

func (m *Manager) DisconnectMerchantRazorpay(rawUID string) (RazorpayMerchantConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return RazorpayMerchantConfig{}, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	fresh := RazorpayMerchantConfig{
		Connected: false,
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	}
	return fresh, writeJSONAtomic(filepath.Join(dir, "razorpay_creds.json"), fresh)
}

// CreateMerchantPaymentLink creates a live hosted Razorpay Payment Link using the merchant's own
// Razorpay credentials and business context, storing the pending order for automatic capture.
func (m *Manager) CreateMerchantPaymentLink(rawUID string, req MerchantPaymentLinkReq) (PaymentOrderRecord, error) {
	cfg, err := m.GetMerchantRazorpay(rawUID)
	if err != nil || !cfg.Connected || cfg.KeyID == "" || cfg.KeySecret == "" {
		return PaymentOrderRecord{}, fmt.Errorf("Merchant Razorpay credentials not connected yet")
	}

	amountINR := ParseAmountINR(req.AmountRaw)
	if amountINR < 1 {
		return PaymentOrderRecord{}, fmt.Errorf("Valid payment amount (at least ₹1) is required")
	}
	amountPaise := int64(math.Round(amountINR * 100))

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return PaymentOrderRecord{}, err
	}

	// Pull business context automatically from workspace profile
	bizName := strings.TrimSpace(cfg.BusinessLabel)
	if bizName == "" {
		ov, _ := m.GetOverview(uid)
		bizName = strings.TrimSpace(ov.Profile.BusinessName)
	}
	if bizName == "" || strings.EqualFold(bizName, "My Business") {
		bizName = "Whape Merchant"
	}

	orderID := "WHP-" + strings.ToUpper(strings.TrimPrefix(newID("o"), "o_"))[:6]
	desc := clipText(strings.TrimSpace(req.Description), 140)
	if desc == "" {
		desc = "Order Payment"
	}
	fullDesc := clipText(fmt.Sprintf("%s — %s (%s)", bizName, desc, orderID), 200)

	custName := clipText(strings.TrimSpace(req.CustomerName), 80)
	if custName == "" || custName == "." {
		custName = "Customer"
	}
	normPhone := NormalizePhone(req.Phone)

	cbBase := strings.TrimRight(strings.TrimSpace(req.CallbackBase), "/")
	if cbBase == "" {
		cbBase = "https://wapi.5araang.in"
	}
	callbackURL := fmt.Sprintf("%s/api/pay/return/%s/%s", cbBase, url.PathEscape(uid), url.PathEscape(orderID))

	payload := map[string]any{
		"amount":       amountPaise,
		"currency":     "INR",
		"reference_id": orderID,
		"description":  fullDesc,
		"customer": map[string]any{
			"name":    custName,
			"contact": normPhone,
		},
		"notify": map[string]any{
			"sms":   false,
			"email": false,
		},
		"reminder_enable": false,
		"notes": map[string]any{
			"whape_user_id":  uid,
			"whape_order_id": orderID,
			"whape_phone":    normPhone,
			"whape_chat_jid": req.ChatJID,
			"whape_workflow": clipText(req.WorkflowName, 80),
		},
		"callback_url":    callbackURL,
		"callback_method": "get",
	}

	bodyBytes, _ := json.Marshal(payload)
	httpReq, err := http.NewRequest("POST", "https://api.razorpay.com/v1/payment_links", bytes.NewReader(bodyBytes))
	if err != nil {
		return PaymentOrderRecord{}, err
	}
	httpReq.SetBasicAuth(cfg.KeyID, cfg.KeySecret)
	httpReq.Header.Set("Content-Type", "application/json")

	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(httpReq)
	if err != nil {
		return PaymentOrderRecord{}, fmt.Errorf("Razorpay link creation failed: %v", err)
	}
	defer resp.Body.Close()
	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 32*1024))

	if resp.StatusCode >= 400 {
		var rzpErr struct {
			Error struct {
				Description string `json:"description"`
			} `json:"error"`
		}
		_ = json.Unmarshal(respBytes, &rzpErr)
		if rzpErr.Error.Description != "" {
			return PaymentOrderRecord{}, fmt.Errorf("Razorpay: %s", rzpErr.Error.Description)
		}
		return PaymentOrderRecord{}, fmt.Errorf("Razorpay returned HTTP %d", resp.StatusCode)
	}

	var rzpLink struct {
		ID       string `json:"id"`
		ShortURL string `json:"short_url"`
		Status   string `json:"status"`
	}
	if err := json.Unmarshal(respBytes, &rzpLink); err != nil || rzpLink.ShortURL == "" {
		return PaymentOrderRecord{}, fmt.Errorf("invalid response from Razorpay payment links API")
	}

	confirmMsg := strings.TrimSpace(req.ConfirmMessage)
	if confirmMsg == "" {
		confirmMsg = "Payment Received! ✅\n\n*Order ID:* {{order_id}}\n*Amount Paid:* ₹{{amount}}\n*Business:* {{business_name}}\n*Payment ID:* {{payment_id}}\n\nThank you! Your order is confirmed — no screenshot needed."
	}

	rec := PaymentOrderRecord{
		OrderID:        orderID,
		UserID:         uid,
		PaymentLinkID:  rzpLink.ID,
		ShortURL:       rzpLink.ShortURL,
		AmountINR:      amountINR,
		Currency:       "INR",
		Description:    desc,
		BusinessName:   bizName,
		CustomerName:   custName,
		Phone:          normPhone,
		ChatJID:        req.ChatJID,
		WorkflowName:   clipText(req.WorkflowName, 100),
		ConfirmMessage: clipText(confirmMsg, 1200),
		SheetTab:       sanitizeSheetTabName(req.SheetTab),
		Status:         "pending",
		CreatedAt:      time.Now().UTC().Format(time.RFC3339),
	}

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	ordersPath := filepath.Join(dir, "payment_orders.json")
	orders := readJSONFile(ordersPath, []PaymentOrderRecord{})
	orders = append([]PaymentOrderRecord{rec}, orders...)
	if len(orders) > 500 {
		orders = orders[:500]
	}
	_ = writeJSONAtomic(ordersPath, orders)

	credsPath := filepath.Join(dir, "razorpay_creds.json")
	curCreds := readJSONFile(credsPath, cfg)
	curCreds.TotalLinks++
	curCreds.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	_ = writeJSONAtomic(credsPath, curCreds)

	return rec, nil
}

// VerifyRazorpayWebhookSig validates X-Razorpay-Signature using constant-time HMAC-SHA256.
func VerifyRazorpayWebhookSig(rawBody []byte, sigHeader, secret string) bool {
	if strings.TrimSpace(secret) == "" || strings.TrimSpace(sigHeader) == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(strings.TrimSpace(secret)))
	_, _ = mac.Write(rawBody)
	expected := hex.EncodeToString(mac.Sum(nil))
	return subtle.ConstantTimeCompare([]byte(strings.ToLower(strings.TrimSpace(sigHeader))), []byte(strings.ToLower(expected))) == 1
}

// VerifyPaymentLinkPaidWithRazorpay cross-checks a payment link directly with Razorpay API
// using the merchant's credentials so spoofed webhooks/callbacks can never fake a payment.
func (m *Manager) VerifyPaymentLinkPaidWithRazorpay(rawUID, paymentLinkID string) (bool, string, error) {
	cfg, err := m.GetMerchantRazorpay(rawUID)
	if err != nil || !cfg.Connected || cfg.KeyID == "" || cfg.KeySecret == "" {
		return false, "", fmt.Errorf("merchant razorpay not connected")
	}
	if strings.TrimSpace(paymentLinkID) == "" {
		return false, "", fmt.Errorf("missing paymentLinkId")
	}
	endpoint := "https://api.razorpay.com/v1/payment_links/" + url.PathEscape(strings.TrimSpace(paymentLinkID))
	req, err := http.NewRequest("GET", endpoint, nil)
	if err != nil {
		return false, "", err
	}
	req.SetBasicAuth(cfg.KeyID, cfg.KeySecret)
	resp, err := (&http.Client{Timeout: 12 * time.Second}).Do(req)
	if err != nil {
		return false, "", err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 32*1024))
	if resp.StatusCode >= 400 {
		return false, "", fmt.Errorf("Razorpay HTTP %d", resp.StatusCode)
	}
	var info struct {
		Status   string `json:"status"`
		Payments []struct {
			PaymentID string `json:"payment_id"`
			Status    string `json:"status"`
		} `json:"payments"`
	}
	if err := json.Unmarshal(raw, &info); err != nil {
		return false, "", err
	}
	if strings.EqualFold(info.Status, "paid") {
		payID := ""
		for _, p := range info.Payments {
			if p.PaymentID != "" {
				payID = p.PaymentID
				break
			}
		}
		return true, payID, nil
	}
	return false, "", nil
}

// FindPaymentOrder looks up an order by orderID or paymentLinkID for a user.
func (m *Manager) FindPaymentOrder(rawUID, orderID, paymentLinkID string) (PaymentOrderRecord, bool) {
	list, err := m.ListPaymentOrders(rawUID)
	if err != nil {
		return PaymentOrderRecord{}, false
	}
	for _, o := range list {
		if (orderID != "" && strings.EqualFold(o.OrderID, orderID)) ||
			(paymentLinkID != "" && o.PaymentLinkID == paymentLinkID) {
			return o, true
		}
	}
	return PaymentOrderRecord{}, false
}

// MarkPaymentOrderPaid atomically marks an order paid (idempotent: returns alreadyPaid=true if already captured).
func (m *Manager) MarkPaymentOrderPaid(rawUID, orderID, paymentLinkID, razorpayPaymentID string) (PaymentOrderRecord, bool, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return PaymentOrderRecord{}, false, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	ordersPath := filepath.Join(dir, "payment_orders.json")
	orders := readJSONFile(ordersPath, []PaymentOrderRecord{})
	for i := range orders {
		if (orderID != "" && strings.EqualFold(orders[i].OrderID, orderID)) ||
			(paymentLinkID != "" && orders[i].PaymentLinkID == paymentLinkID) {
			if orders[i].Status == "paid" {
				return orders[i], true, nil
			}
			now := time.Now().UTC().Format(time.RFC3339)
			orders[i].Status = "paid"
			orders[i].PaidAt = now
			if strings.TrimSpace(razorpayPaymentID) != "" {
				orders[i].RazorpayPaymentID = strings.TrimSpace(razorpayPaymentID)
			}
			if err := writeJSONAtomic(ordersPath, orders); err != nil {
				return orders[i], false, err
			}
			credsPath := filepath.Join(dir, "razorpay_creds.json")
			creds := readJSONFile(credsPath, RazorpayMerchantConfig{})
			creds.TotalPaid++
			creds.TotalRevenueINR = math.Round((creds.TotalRevenueINR+orders[i].AmountINR)*100) / 100
			creds.UpdatedAt = now
			_ = writeJSONAtomic(credsPath, creds)
			return orders[i], false, nil
		}
	}
	return PaymentOrderRecord{}, false, fmt.Errorf("payment order not found")
}

// FormatOrderConfirmMessage fills placeholders for the automatic WhatsApp post-payment confirmation.
func FormatOrderConfirmMessage(rec PaymentOrderRecord) string {
	msg := strings.TrimSpace(rec.ConfirmMessage)
	if msg == "" {
		msg = "Payment Received! ✅\n\n*Order ID:* {{order_id}}\n*Amount Paid:* ₹{{amount}}\n*Business:* {{business_name}}\n*Payment ID:* {{payment_id}}\n\nThank you! Your order is confirmed."
	}
	amtStr := fmt.Sprintf("%.2f", rec.AmountINR)
	amtStr = strings.TrimSuffix(amtStr, ".00")
	payID := rec.RazorpayPaymentID
	if payID == "" {
		payID = rec.PaymentLinkID
	}
	r := strings.NewReplacer(
		"{{order_id}}", rec.OrderID,
		"{order_id}", rec.OrderID,
		"{{amount}}", amtStr,
		"{amount}", amtStr,
		"{{payment_id}}", payID,
		"{payment_id}", payID,
		"{{business_name}}", rec.BusinessName,
		"{business_name}", rec.BusinessName,
		"{{name}}", rec.CustomerName,
		"{name}", rec.CustomerName,
		"{{description}}", rec.Description,
		"{description}", rec.Description,
	)
	return r.Replace(msg)
}
