package workspace

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// ---------------- PRO-ONLY DAILY AI BUSINESS LEARNING ENGINE ----------------
// Summarizes incoming lead chats each day, detects weak/low-fault replies,
// crafts high-converting closing guidelines, stores daily history in
// workspaces/<uid>/daily_learning.json, and cleanly updates BUSINESS.md + RAG.

type DailyLearningEntry struct {
	Date             string   `json:"date"`
	LeadsAnalyzed    int      `json:"leadsAnalyzed"`
	MessagesAnalyzed int      `json:"messagesAnalyzed"`
	Summary          string   `json:"summary"`
	FaultsCorrected  []string `json:"faultsCorrected"`
	CloserTips       []string `json:"closerTips"`
	ModelPatchMD     string   `json:"modelPatchMd"`
	UpdatedAt        string   `json:"updatedAt"`
}

type DailyLearningState struct {
	Enabled     bool                 `json:"enabled"`
	LastRunDate string               `json:"lastRunDate,omitempty"`
	LastRunAt   string               `json:"lastRunAt,omitempty"`
	TotalRuns   int                  `json:"totalRuns"`
	History     []DailyLearningEntry `json:"history"`
}

var (
	learningRunMu    sync.Mutex
	learningInFlight = map[string]bool{}
)

func defaultDailyLearningState() DailyLearningState {
	return DailyLearningState{
		Enabled: true,
		History: []DailyLearningEntry{},
	}
}

func (m *Manager) GetDailyLearning(rawUID string) (DailyLearningState, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultDailyLearningState(), err
	}
	l := m.userLock(uid)
	l.RLock()
	st := readJSONFile(filepath.Join(dir, "daily_learning.json"), defaultDailyLearningState())
	l.RUnlock()
	if st.History == nil {
		st.History = []DailyLearningEntry{}
	}
	return st, nil
}

func (m *Manager) SetDailyLearningEnabled(rawUID string, enabled bool) (DailyLearningState, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultDailyLearningState(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	p := filepath.Join(dir, "daily_learning.json")
	st := readJSONFile(p, defaultDailyLearningState())
	st.Enabled = enabled
	if st.History == nil {
		st.History = []DailyLearningEntry{}
	}
	return st, writeJSONAtomic(p, st)
}

// MaybeTriggerDailyLearning runs once per UTC day in the background when a Pro user
// receives lead messages and has Auto Daily Learning enabled.
func (m *Manager) MaybeTriggerDailyLearning(rawUID string, serverKeys ServerAIKeys) {
	uid := SanitizeUserID(rawUID)
	if uid == "" {
		return
	}
	st, err := m.GetDailyLearning(uid)
	if err != nil || !st.Enabled {
		return
	}
	today := time.Now().UTC().Format("2006-01-02")
	if st.LastRunDate == today {
		return
	}
	learningRunMu.Lock()
	if learningInFlight[uid] {
		learningRunMu.Unlock()
		return
	}
	learningInFlight[uid] = true
	learningRunMu.Unlock()

	go func() {
		defer func() {
			learningRunMu.Lock()
			delete(learningInFlight, uid)
			learningRunMu.Unlock()
		}()
		_, _, _ = m.RunDailyBusinessLearning(uid, serverKeys, false)
	}()
}

const dailyLearnBlockStart = "<!-- WAPP_AI_DAILY_LEARNING_START -->"
const dailyLearnBlockEnd = "<!-- WAPP_AI_DAILY_LEARNING_END -->"

func mergeDailyLearningIntoReadme(existingReadme string, history []DailyLearningEntry) string {
	base := strings.TrimSpace(existingReadme)
	if sIdx := strings.Index(base, dailyLearnBlockStart); sIdx != -1 {
		if eIdx := strings.Index(base[sIdx:], dailyLearnBlockEnd); eIdx != -1 {
			before := strings.TrimSpace(base[:sIdx])
			after := strings.TrimSpace(base[sIdx+eIdx+len(dailyLearnBlockEnd):])
			if before != "" && after != "" {
				base = before + "\n\n" + after
			} else if before != "" {
				base = before
			} else {
				base = after
			}
		} else {
			base = strings.TrimSpace(base[:sIdx])
		}
	}

	// Keep the latest 3 daily snapshots clean and high-signal inside BUSINESS.md
	keep := len(history)
	if keep > 3 {
		keep = 3
	}
	var sb strings.Builder
	sb.WriteString(dailyLearnBlockStart + "\n")
	sb.WriteString("## Wapp AI Daily Learned Intelligence (Auto-Updated)\n")
	for i := 0; i < keep; i++ {
		e := history[i]
		sb.WriteString(fmt.Sprintf("\n### %s (%d leads · %d msgs analyzed)\n", e.Date, e.LeadsAnalyzed, e.MessagesAnalyzed))
		if strings.TrimSpace(e.Summary) != "" {
			sb.WriteString("- **Lead Summary:** " + strings.TrimSpace(e.Summary) + "\n")
		}
		if len(e.FaultsCorrected) > 0 {
			sb.WriteString("- **Faults Fixed:** " + strings.Join(e.FaultsCorrected, " | ") + "\n")
		}
		if len(e.CloserTips) > 0 {
			sb.WriteString("- **High-Closer Playbook:** " + strings.Join(e.CloserTips, " | ") + "\n")
		}
		if strings.TrimSpace(e.ModelPatchMD) != "" {
			sb.WriteString("- **Updated Rule:** " + strings.TrimSpace(e.ModelPatchMD) + "\n")
		}
	}
	sb.WriteString("\n" + dailyLearnBlockEnd)

	if base == "" {
		return "# BUSINESS.md — Business Model & AI Context\n\n" + sb.String()
	}
	return base + "\n\n" + sb.String()
}

// RunDailyBusinessLearning summarizes recent lead chats, identifies low-fault gaps,
// synthesizes high-converting closer insights, saves to daily_learning.json, and
// cleanly updates BUSINESS.md + RAG index.
func (m *Manager) RunDailyBusinessLearning(rawUID string, serverKeys ServerAIKeys, force bool) (DailyLearningEntry, DailyLearningState, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return DailyLearningEntry{}, defaultDailyLearningState(), err
	}
	today := time.Now().UTC().Format("2006-01-02")
	nowISO := time.Now().UTC().Format(time.RFC3339)

	st, _ := m.GetDailyLearning(uid)
	if !force && st.LastRunDate == today && len(st.History) > 0 {
		return st.History[0], st, nil
	}

	ov, err := m.GetOverview(uid)
	if err != nil {
		return DailyLearningEntry{}, st, err
	}

	// Build compact transcript of up to 18 recent lead chats
	var chatBuf strings.Builder
	leadsCount := 0
	msgsCount := 0
	handoverCount := 0
	var sampleQuestions []string
	for _, ct := range ov.CRM.Contacts {
		if len(ct.Messages) == 0 {
			continue
		}
		leadsCount++
		if ct.HandoverActive {
			handoverCount++
		}
		if leadsCount <= 18 {
			chatBuf.WriteString(fmt.Sprintf("\nLead #%d (Tag: %s, Handover: %v):\n", leadsCount, ct.Tag, ct.HandoverActive))
			start := 0
			if len(ct.Messages) > 6 {
				start = len(ct.Messages) - 6
			}
			for _, msg := range ct.Messages[start:] {
				msgsCount++
				who := "Customer"
				if msg.Direction != "in" {
					who = "Bot"
				} else if len(sampleQuestions) < 5 {
					if t := clipText(strings.TrimSpace(msg.Text), 90); t != "" {
						sampleQuestions = append(sampleQuestions, t)
					}
				}
				chatBuf.WriteString(fmt.Sprintf("  %s: %s\n", who, clipText(msg.Text, 180)))
			}
		} else {
			msgsCount += len(ct.Messages)
		}
	}

	var parsed struct {
		Summary         string   `json:"summary"`
		FaultsCorrected []string `json:"faultsCorrected"`
		CloserTips      []string `json:"closerTips"`
		ModelPatchMD    string   `json:"modelPatchMd"`
	}

	// Attempt AI synthesis when keys are configured and there are lead chats or business context
	serverKeys = m.EffectiveServerKeys(serverKeys)
	if leadsCount > 0 || strings.TrimSpace(ov.BusinessReadme) != "" {
		sysPrompt := `You are Wapp AI's Pro Daily Business Analyst & Elite Sales Closer.
Analyze the business profile, current BUSINESS.md, catalog, and recent WhatsApp lead conversations.
Your job:
1. Summarize today's lead chats cleanly (customer needs, objections, buying intent).
2. Spot any low-fault gaps, unanswered questions, vague replies, or handover friction — and write crisp corrective rules.
3. Provide high-converting WhatsApp sales closer guidelines tailored to this exact business.
4. Output ONLY valid JSON (no markdown code fences) with exact keys:
{
  "summary": "2-3 concise sentences summarizing lead activity and buyer intent",
  "faultsCorrected": ["Concrete fix 1", "Concrete fix 2"],
  "closerTips": ["High-converting closer rule 1", "High-converting closer rule 2"],
  "modelPatchMd": "One concise paragraph of updated business knowledge & closing guidance for BUSINESS.md"
}`
		var userBuf strings.Builder
		userBuf.WriteString(fmt.Sprintf("Business Name: %s\n", ov.Profile.BusinessName))
		userBuf.WriteString(fmt.Sprintf("Products in Catalog: %d\n", len(ov.CRM.Products)))
		if strings.TrimSpace(ov.BusinessReadme) != "" {
			userBuf.WriteString("Current BUSINESS.md:\n" + clipText(ov.BusinessReadme, 1500) + "\n")
		}
		if leadsCount > 0 {
			userBuf.WriteString("Recent Lead Conversations:\n" + clipText(chatBuf.String(), 3200))
		} else {
			userBuf.WriteString("No lead chats recorded today yet. Review the current business model and suggest clean conversion improvements and closing rules.")
		}

		msgs := []chatMsgPayload{
			{Role: "system", Content: sysPrompt},
			{Role: "user", Content: userBuf.String()},
		}

		// Try available server keys cleanly
		var aiRaw string
		for _, prov := range []string{"openrouter", "gemini", "groq", "openai", "deepseek"} {
			keys := serverKeys.KeysFor(prov)
			if len(keys) == 0 {
				continue
			}
			_, mdl := providerEndpointAndDefaultModel(prov)
			if prov == "openrouter" {
				mdl = "openrouter/free"
			}
			reply, _, callErr := callOpenAICompatible(prov, mdl, keys[0], msgs)
			if callErr == nil && strings.TrimSpace(reply) != "" {
				aiRaw = strings.TrimSpace(reply)
				break
			}
		}

		if aiRaw != "" {
			cleanJSON := aiRaw
			if s := strings.Index(cleanJSON, "{"); s != -1 {
				if e := strings.LastIndex(cleanJSON, "}"); e > s {
					cleanJSON = cleanJSON[s : e+1]
				}
			}
			_ = json.Unmarshal([]byte(cleanJSON), &parsed)
		}
	}

	// Deterministic clean fallback so daily learning ALWAYS produces useful structured output
	if strings.TrimSpace(parsed.Summary) == "" {
		if leadsCount > 0 {
			qSample := ""
			if len(sampleQuestions) > 0 {
				qSample = " Top topics: " + strings.Join(sampleQuestions, "; ") + "."
			}
			parsed.Summary = fmt.Sprintf("Analyzed %d lead conversation(s) (%d messages, %d handover(s)).%s", leadsCount, msgsCount, handoverCount, qSample)
		} else {
			parsed.Summary = fmt.Sprintf("Baseline daily check completed for %s (%d catalog item(s)). Ready to summarize incoming lead chats automatically.", ov.Profile.BusinessName, len(ov.CRM.Products))
		}
	}
	if len(parsed.FaultsCorrected) == 0 {
		parsed.FaultsCorrected = []string{
			"Always quote exact prices and turnaround time upfront so buyers do not repeat questions.",
			"Keep every reply to 1-3 crisp lines ending with one clear next step (Order / Book / Pay).",
		}
		if handoverCount > 0 {
			parsed.FaultsCorrected = append(parsed.FaultsCorrected, "Capture customer name, requirement, and phone before human takeover to eliminate back-and-forth.")
		}
	}
	if len(parsed.CloserTips) == 0 {
		parsed.CloserTips = []string{
			"Acknowledge the buyer's exact need first, share the best-fit option with price, and ask a simple yes/no closing question.",
			"Offer instant UPI / Razorpay checkout or a quick 2-slot booking choice whenever purchase intent appears.",
		}
	}
	if strings.TrimSpace(parsed.ModelPatchMD) == "" {
		parsed.ModelPatchMD = "Prioritize fast, high-trust closing: confirm availability, give transparent pricing, and guide every warm lead to confirm in one reply."
	}

	entry := DailyLearningEntry{
		Date:             today,
		LeadsAnalyzed:    leadsCount,
		MessagesAnalyzed: msgsCount,
		Summary:          clipText(strings.TrimSpace(parsed.Summary), 500),
		FaultsCorrected:  parsed.FaultsCorrected,
		CloserTips:       parsed.CloserTips,
		ModelPatchMD:     clipText(strings.TrimSpace(parsed.ModelPatchMD), 400),
		UpdatedAt:        nowISO,
	}

	// Upsert into daily_learning.json (replace same-day entry cleanly, keep last 30 days)
	l := m.userLock(uid)
	l.Lock()
	p := filepath.Join(dir, "daily_learning.json")
	cur := readJSONFile(p, defaultDailyLearningState())
	replaced := false
	for i := range cur.History {
		if cur.History[i].Date == today {
			cur.History[i] = entry
			replaced = true
			break
		}
	}
	if !replaced {
		cur.History = append([]DailyLearningEntry{entry}, cur.History...)
	}
	if len(cur.History) > 30 {
		cur.History = cur.History[:30]
	}
	cur.LastRunDate = today
	cur.LastRunAt = nowISO
	cur.TotalRuns++
	_ = writeJSONAtomic(p, cur)
	l.Unlock()

	// Merge cleanly into BUSINESS.md and rebuild RAG index
	updatedReadme := mergeDailyLearningIntoReadme(ov.BusinessReadme, cur.History)
	_, _ = m.SaveBusinessReadme(uid, updatedReadme)

	return entry, cur, nil
}
