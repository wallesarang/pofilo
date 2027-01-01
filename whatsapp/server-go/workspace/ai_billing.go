package workspace

import (
	"path/filepath"
	"strings"
	"time"
)

// ---------------- UNIVERSAL ₹0.10 AI BILLING LEDGER ----------------
// Records EVERY AI reply generated across ALL channels & in-app AI Builder:
//   - "whatsapp"   (WhatsApp AI replies)
//   - "telegram"   (Telegram Bot AI replies & smart record agent)
//   - "instagram"  (Instagram AI replies)
//   - "ai_builder" (Floating Whape AI Builder chatbot in the app)

const DefaultAIPricePerReplyINR = 0.10

type AIBillEntry struct {
	ID        string  `json:"id"`
	Channel   string  `json:"channel"` // "whatsapp" | "telegram" | "instagram" | "ai_builder"
	ChargeINR float64 `json:"chargeINR"`
	Summary   string  `json:"summary,omitempty"`
	Timestamp string  `json:"timestamp"`
}

type AIChannelBill struct {
	Replies int     `json:"replies"`
	BillINR float64 `json:"billINR"`
}

type AIBillingLedger struct {
	PricePerReplyINR float64                  `json:"pricePerReplyINR"`
	UsageDate        string                   `json:"usageDate"`
	RepliesToday     int                      `json:"repliesToday"`
	BillTodayINR     float64                  `json:"billTodayINR"`
	TotalReplies     int                      `json:"totalReplies"`
	TotalBillINR     float64                  `json:"totalBillINR"`
	ByChannel        map[string]AIChannelBill `json:"byChannel"`
	Recent           []AIBillEntry            `json:"recent"`
	UpdatedAt        string                   `json:"updatedAt"`
}

func defaultAIBillingLedger(price float64) AIBillingLedger {
	if price <= 0 {
		price = DefaultAIPricePerReplyINR
	}
	return AIBillingLedger{
		PricePerReplyINR: price,
		UsageDate:        time.Now().UTC().Format("2006-01-02"),
		ByChannel: map[string]AIChannelBill{
			"whatsapp":   {},
			"telegram":   {},
			"instagram":  {},
			"ai_builder": {},
		},
		Recent:    []AIBillEntry{},
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	}
}

func roundINR(v float64) float64 {
	// Round cleanly to 2 decimals to avoid floating-point drift (0.30000000000000004)
	return float64(int64(v*100+0.5)) / 100.0
}

func (m *Manager) GetAIBilling(rawUID string, serverKeys ServerAIKeys) (AIBillingLedger, error) {
	basePrice := serverKeys.EffectivePrice()
	if basePrice <= 0 {
		basePrice = DefaultAIPricePerReplyINR
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultAIBillingLedger(basePrice), err
	}
	l := m.userLock(uid)
	l.RLock()
	led := readJSONFile(filepath.Join(dir, "ai_billing.json"), defaultAIBillingLedger(basePrice))
	aiCfg := readJSONFile(filepath.Join(dir, "ai.json"), defaultAIConfig())
	l.RUnlock()

	activePrice := DefaultAIPricePerReplyINR
	if aiCfg.BillingMode != "byok" {
		activePrice = ModelPriceINR(aiCfg.Provider, basePrice)
	}
	led.PricePerReplyINR = activePrice
	today := time.Now().UTC().Format("2006-01-02")
	if led.UsageDate != today {
		led.UsageDate = today
		led.RepliesToday = 0
		led.BillTodayINR = 0
	}
	if led.ByChannel == nil {
		led.ByChannel = map[string]AIChannelBill{}
	}
	for _, ch := range []string{"whatsapp", "telegram", "instagram", "ai_builder"} {
		if _, ok := led.ByChannel[ch]; !ok {
			led.ByChannel[ch] = AIChannelBill{}
		}
	}
	if led.Recent == nil {
		led.Recent = []AIBillEntry{}
	}
	return led, nil
}

// RecordAIBillCharge logs a single ₹0.10 AI reply charge to workspaces/<uid>/ai_billing.json.
func (m *Manager) RecordAIBillCharge(rawUID, channel, summary string, chargeINR float64) AIBillingLedger {
	if chargeINR < 0 {
		chargeINR = 0
	}
	ch := strings.ToLower(strings.TrimSpace(channel))
	switch ch {
	case "whatsapp", "telegram", "instagram", "ai_builder":
	default:
		ch = "whatsapp"
	}

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultAIBillingLedger(DefaultAIPricePerReplyINR)
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "ai_billing.json")
	led := readJSONFile(path, defaultAIBillingLedger(DefaultAIPricePerReplyINR))
	today := time.Now().UTC().Format("2006-01-02")
	if led.UsageDate != today {
		led.UsageDate = today
		led.RepliesToday = 0
		led.BillTodayINR = 0
	}
	if led.ByChannel == nil {
		led.ByChannel = map[string]AIChannelBill{}
	}

	led.RepliesToday++
	led.BillTodayINR = roundINR(led.BillTodayINR + chargeINR)
	led.TotalReplies++
	led.TotalBillINR = roundINR(led.TotalBillINR + chargeINR)

	cb := led.ByChannel[ch]
	cb.Replies++
	cb.BillINR = roundINR(cb.BillINR + chargeINR)
	led.ByChannel[ch] = cb

	now := time.Now().UTC().Format(time.RFC3339)
	entry := AIBillEntry{
		ID:        newID("aib"),
		Channel:   ch,
		ChargeINR: roundINR(chargeINR),
		Summary:   clipText(summary, 90),
		Timestamp: now,
	}
	led.Recent = append([]AIBillEntry{entry}, led.Recent...)
	if len(led.Recent) > 60 {
		led.Recent = led.Recent[:60]
	}
	led.UpdatedAt = now

	_ = writeJSONAtomic(path, led)
	return led
}

// UsesOwnAIKey identifies workspaces using their own third-party text model.
func (m *Manager) UsesOwnAIKey(rawUID string) bool {
	cfg, err := m.GetAIConfig(rawUID)
	return err == nil && cfg.BillingMode == "byok" && strings.TrimSpace(cfg.APIKey) != ""
}

// RecordBYOKMessageSent must be called only after the transport confirms a send.
// Draft generation, transcription, synthesis and failed sends incur no message fee.
func (m *Manager) RecordBYOKMessageSent(rawUID, channel, summary string) {
	if !m.UsesOwnAIKey(rawUID) {
		return
	}
	m.RecordAIBillCharge(rawUID, channel, summary, DefaultAIPricePerReplyINR)
	m.incrementAIUsage(rawUID, false)
}
