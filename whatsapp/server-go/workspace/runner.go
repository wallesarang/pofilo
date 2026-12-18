package workspace

import (
	"fmt"
	"path/filepath"
	"strings"
	"time"
)

// FlowSession tracks where a customer currently is inside a multi-step automation
// (e.g., waiting for their Booking time slot or Ask Question answer).
type FlowSession struct {
	ChatKey       string            `json:"chatKey"`
	AutomationID  string            `json:"automationId"`
	Automation    string            `json:"automationName"`
	NextStepIndex int               `json:"nextStepIndex"`
	WaitingType   string            `json:"waitingType"` // "booking" | "question"
	WaitingLabel  string            `json:"waitingLabel"`
	ConfirmText   string            `json:"confirmText"`
	Collected     map[string]string `json:"collected"`
	UpdatedAt     string            `json:"updatedAt"`
}

// ExecutionAction describes outbound side effects produced by running workflow steps.
type ExecutionAction struct {
	Type       string // "reply" | "notify_team" | "ai_reply"
	Target     string // phone or chatJID (empty = reply to current customer)
	Text       string
	AIPrompt   string // custom prompt for "ai_reply" step
	DelaySec   int
	SourceName string
}

func (m *Manager) GetContactHistoryAndHandover(rawUID, chatKey, phone string) ([]ChatMessage, bool) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, false
	}
	norm := NormalizePhone(phone)
	l := m.userLock(uid)
	l.RLock()
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{})
	l.RUnlock()
	for _, ct := range crm.Contacts {
		if (chatKey != "" && ct.ChatJID == chatKey) || (norm != "" && ct.Phone == norm) {
			return ct.Messages, ct.HandoverActive
		}
	}
	return nil, false
}

func (m *Manager) SetContactHandover(rawUID, chatKey, phone string, active bool) []TeamMember {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil
	}
	norm := NormalizePhone(phone)
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	crmPath := filepath.Join(dir, "crm.json")
	crm := readJSONFile(crmPath, CRMData{})
	for i := range crm.Contacts {
		if (chatKey != "" && crm.Contacts[i].ChatJID == chatKey) || (norm != "" && crm.Contacts[i].Phone == norm) {
			crm.Contacts[i].HandoverActive = active
			if active {
				crm.Contacts[i].Tag = "Support"
			}
			_ = writeJSONAtomic(crmPath, crm)
			break
		}
	}
	if !active {
		return nil
	}
	return readJSONFile(filepath.Join(dir, "team.json"), []TeamMember{})
}

func (m *Manager) loadSessionsLocked(dir string) map[string]FlowSession {
	raw := readJSONFile(filepath.Join(dir, "flow_sessions.json"), map[string]FlowSession{})
	if raw == nil {
		return map[string]FlowSession{}
	}
	// Prune stale sessions older than 2 hours
	cutoff := time.Now().Add(-2 * time.Hour)
	for k, s := range raw {
		if ts, err := time.Parse(time.RFC3339, s.UpdatedAt); err == nil && ts.Before(cutoff) {
			delete(raw, k)
		}
	}
	return raw
}

func (m *Manager) saveSessionsLocked(dir string, sessions map[string]FlowSession) {
	_ = writeJSONAtomic(filepath.Join(dir, "flow_sessions.json"), sessions)
}

func cfgStr(cfg map[string]any, key string) string {
	if cfg == nil {
		return ""
	}
	v, ok := cfg[key]
	if !ok || v == nil {
		return ""
	}
	return strings.TrimSpace(fmt.Sprint(v))
}

func cfgInt(cfg map[string]any, key string, fallback int) int {
	if cfg == nil {
		return fallback
	}
	switch v := cfg[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	default:
		return fallback
	}
}

func interpolateVars(tpl, pushName, phone, lastAnswer string, collected map[string]string) string {
	out := tpl
	name := strings.TrimSpace(pushName)
	if name == "" || name == "." {
		name = "there"
	}
	out = strings.ReplaceAll(out, "{name}", name)
	out = strings.ReplaceAll(out, "{phone}", phone)
	out = strings.ReplaceAll(out, "{answer}", lastAnswer)
	out = strings.ReplaceAll(out, "{slot}", lastAnswer)
	for k, v := range collected {
		out = strings.ReplaceAll(out, "{"+k+"}", v)
	}
	return out
}

// RunIncomingWorkflow evaluates either:
// (A) An active waiting FlowSession (e.g., customer just answered a Booking or Question prompt!), OR
// (B) A matching enabled Automation / Catalog Product / Welcome Message.
// It executes real side effects (CRM notes, CRM tag updates, team WhatsApp alerts, delays, conditions)
// and returns ordered outbound ExecutionActions to dispatch.
func (m *Manager) RunIncomingWorkflow(rawUID, chatKey, phone, pushName, incomingText string, isNewContact bool) ([]ExecutionAction, string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, ""
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	trimmed := strings.TrimSpace(incomingText)
	lower := strings.ToLower(trimmed)
	if lower == "" || lower == "stop" || lower == "unsubscribe" || lower == "opt out" {
		sessions := m.loadSessionsLocked(dir)
		delete(sessions, chatKey)
		m.saveSessionsLocked(dir, sessions)
		return nil, ""
	}

	autoPath := filepath.Join(dir, "automations.json")
	autos := readJSONFile(autoPath, []Automation{})
	crmPath := filepath.Join(dir, "crm.json")
	crm := readJSONFile(crmPath, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	team := readJSONFile(filepath.Join(dir, "team.json"), []TeamMember{})
	sessions := m.loadSessionsLocked(dir)
	now := time.Now().UTC().Format(time.RFC3339)

	// Helper to save a note or tag onto the customer's CRM record
	updateCRMContact := func(tag string, noteLine string) {
		norm := NormalizePhone(phone)
		for i := range crm.Contacts {
			if (chatKey != "" && crm.Contacts[i].ChatJID == chatKey) || (norm != "" && crm.Contacts[i].Phone == norm) {
				if tag != "" {
					crm.Contacts[i].Tag = tag
				}
				if noteLine != "" {
					if crm.Contacts[i].Notes == "" {
						crm.Contacts[i].Notes = noteLine
					} else {
						crm.Contacts[i].Notes = crm.Contacts[i].Notes + "\n" + noteLine
					}
					if len(crm.Contacts[i].Notes) > 800 {
						crm.Contacts[i].Notes = crm.Contacts[i].Notes[len(crm.Contacts[i].Notes)-800:]
					}
				}
				_ = writeJSONAtomic(crmPath, crm)
				return
			}
		}
	}

	// Helper to run steps starting at startIdx for a given automation
	executeSteps := func(auto *Automation, startIdx int, lastAnswer string, collected map[string]string, fallbackConfirm string) []ExecutionAction {
		if collected == nil {
			collected = map[string]string{}
		}
		steps := auto.Steps
		// Legacy / single-reply automation without steps[]
		if len(steps) == 0 {
			reply := strings.TrimSpace(auto.ReplyText)
			if auto.ProductID != "" {
				for _, p := range crm.Products {
					if p.ID == auto.ProductID {
						var sb strings.Builder
						if reply != "" {
							sb.WriteString(reply + "\n\n")
						}
						sb.WriteString(fmt.Sprintf("*%s* — %s", p.Name, p.Price))
						if p.Description != "" {
							sb.WriteString("\n" + p.Description)
						}
						if p.ImageURL != "" {
							sb.WriteString("\n" + p.ImageURL)
						}
						reply = sb.String()
						break
					}
				}
			}
			if reply == "" {
				return nil
			}
			return []ExecutionAction{{
				Type:       "reply",
				Text:       interpolateVars(reply, pushName, phone, lastAnswer, collected),
				SourceName: auto.Name,
			}}
		}

		var actions []ExecutionAction
		pendingDelay := 0
		pausedForInput := false

		for i := startIdx; i < len(steps); i++ {
			st := steps[i]
			cfg := st.Config

			switch st.Type {
			case "delay":
				amt := cfgInt(cfg, "amount", 5)
				unit := strings.ToLower(cfgStr(cfg, "unit"))
				sec := amt
				if unit == "minutes" {
					sec = amt * 60
				} else if unit == "hours" {
					sec = amt * 3600
				}
				if sec > 120 {
					sec = 120 // cap live inline wait at 2 minutes to stay safe
				}
				if sec > 0 {
					pendingDelay += sec
				}

			case "condition":
				rule := strings.ToLower(cfgStr(cfg, "rule"))
				val := strings.ToLower(cfgStr(cfg, "value"))
				checkTarget := strings.ToLower(lastAnswer)
				if checkTarget == "" {
					checkTarget = lower
				}
				matched := true
				if rule == "equals" && val != "" {
					matched = checkTarget == val
				} else if rule == "contains" && val != "" {
					matched = strings.Contains(checkTarget, val)
				} else if rule == "after_hours" {
					hr := time.Now().Hour()
					matched = hr < 9 || hr >= 20
				}
				if !matched {
					// Condition not met: stop executing further steps
					delete(sessions, chatKey)
					m.saveSessionsLocked(dir, sessions)
					return actions
				}

			case "tag":
				t := cfgStr(cfg, "tag")
				if t != "" {
					updateCRMContact(t, "")
				}

			case "notify_team":
				memberName := cfgStr(cfg, "memberName")
				alertText := cfgStr(cfg, "alertText")
				if alertText == "" {
					alertText = "New customer update from " + phone
				}
				var summaryParts []string
				for k, v := range collected {
					summaryParts = append(summaryParts, fmt.Sprintf("%s: %s", k, v))
				}
				fullAlert := fmt.Sprintf("*%s*\nCustomer: %s (%s)\n%s", auto.Name, pushName, phone, interpolateVars(alertText, pushName, phone, lastAnswer, collected))
				if len(summaryParts) > 0 {
					fullAlert += "\n\n" + strings.Join(summaryParts, "\n")
				}
				for _, tm := range team {
					if !tm.Active || tm.Phone == "" {
						continue
					}
					if memberName == "" || strings.EqualFold(tm.Name, memberName) {
						actions = append(actions, ExecutionAction{
							Type:       "notify_team",
							Target:     tm.Phone,
							Text:       fullAlert,
							DelaySec:   pendingDelay,
							SourceName: auto.Name,
						})
					}
				}
				pendingDelay = 0

			case "product":
				pid := cfgStr(cfg, "productId")
				for _, p := range crm.Products {
					if p.ID == pid {
						var sb strings.Builder
						sb.WriteString(fmt.Sprintf("*%s* — %s", p.Name, p.Price))
						if p.Description != "" {
							sb.WriteString("\n" + p.Description)
						}
						if p.ImageURL != "" {
							sb.WriteString("\n" + p.ImageURL)
						}
						actions = append(actions, ExecutionAction{
							Type:       "reply",
							Text:       sb.String(),
							DelaySec:   pendingDelay,
							SourceName: auto.Name,
						})
						pendingDelay = 0
						break
					}
				}

			case "payment":
				amount := cfgStr(cfg, "amount")
				upi := cfgStr(cfg, "upiId")
				note := cfgStr(cfg, "note")
				var lines []string
				header := "*Payment Request*"
				if amount != "" {
					header += ": " + amount
				}
				lines = append(lines, header)
				if upi != "" {
					lines = append(lines, "UPI / Link: "+upi)
				}
				if note != "" {
					lines = append(lines, interpolateVars(note, pushName, phone, lastAnswer, collected))
				}
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   pendingDelay,
					SourceName: auto.Name,
				})
				pendingDelay = 0

			case "ai_reply":
				stepPrompt := cfgStr(cfg, "prompt")
				actions = append(actions, ExecutionAction{
					Type:       "ai_reply",
					AIPrompt:   stepPrompt,
					DelaySec:   pendingDelay,
					SourceName: auto.Name,
				})
				pendingDelay = 0

			case "reply":
				txt := cfgStr(cfg, "text")
				if txt != "" {
					actions = append(actions, ExecutionAction{
						Type:       "reply",
						Text:       interpolateVars(txt, pushName, phone, lastAnswer, collected),
						DelaySec:   pendingDelay,
						SourceName: auto.Name,
					})
					pendingDelay = 0
				}

			case "booking":
				svc := cfgStr(cfg, "serviceName")
				if svc == "" {
					svc = "Booking"
				}
				dur := cfgStr(cfg, "duration")
				slots := cfgStr(cfg, "slots")
				prompt := cfgStr(cfg, "confirmText")
				if prompt == "" {
					prompt = "Reply with your preferred time slot to confirm your booking."
				}
				bookedReply := cfgStr(cfg, "bookedReply")
				if bookedReply == "" {
					bookedReply = fmt.Sprintf("Booked! Your *%s* slot ({answer}) is received. Our team will confirm shortly.", svc)
				}

				var lines []string
				title := "*" + svc + "*"
				if dur != "" {
					title += " (" + dur + ")"
				}
				lines = append(lines, title)
				if slots != "" {
					lines = append(lines, "Available slots: "+slots)
				}
				lines = append(lines, prompt)

				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   pendingDelay,
					SourceName: auto.Name,
				})
				pendingDelay = 0

				// Pause workflow here and wait for the customer's reply!
				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					NextStepIndex: i + 1,
					WaitingType:   "booking",
					WaitingLabel:  svc + " Slot",
					ConfirmText:   bookedReply,
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				pausedForInput = true

			case "question":
				q := cfgStr(cfg, "question")
				opts := cfgStr(cfg, "options")
				saveAs := cfgStr(cfg, "saveAs")
				if saveAs == "" {
					saveAs = "Customer Answer"
				}
				afterReply := cfgStr(cfg, "afterReply")
				if afterReply == "" {
					afterReply = fmt.Sprintf("Thanks! We saved your %s: *{answer}*.", saveAs)
				}
				if q != "" {
					text := interpolateVars(q, pushName, phone, lastAnswer, collected)
					if opts != "" {
						text += "\nOptions: " + opts
					}
					actions = append(actions, ExecutionAction{
						Type:       "reply",
						Text:       text,
						DelaySec:   pendingDelay,
						SourceName: auto.Name,
					})
					pendingDelay = 0

					sessions[chatKey] = FlowSession{
						ChatKey:       chatKey,
						AutomationID:  auto.ID,
						Automation:    auto.Name,
						NextStepIndex: i + 1,
						WaitingType:   "question",
						WaitingLabel:  saveAs,
						ConfirmText:   afterReply,
						Collected:     collected,
						UpdatedAt:     now,
					}
					m.saveSessionsLocked(dir, sessions)
					pausedForInput = true
				}
			}

			if pausedForInput {
				break
			}
		}

		if !pausedForInput {
			delete(sessions, chatKey)
			m.saveSessionsLocked(dir, sessions)
			// If we resumed from a Booking/Question step and no explicit reply step followed, send the confirmation!
			hasCustomerReply := false
			for _, act := range actions {
				if act.Type == "reply" {
					hasCustomerReply = true
					break
				}
			}
			if !hasCustomerReply && fallbackConfirm != "" {
				actions = append([]ExecutionAction{{
					Type:       "reply",
					Text:       interpolateVars(fallbackConfirm, pushName, phone, lastAnswer, collected),
					SourceName: auto.Name,
				}}, actions...)
			}
		}

		return actions
	}

	// -----------------------------------------------------------------------
	// A. CHECK ACTIVE WAITING SESSION FIRST (customer answering Booking/Question)
	// -----------------------------------------------------------------------
	if sess, exists := sessions[chatKey]; exists {
		var matchedAuto *Automation
		for i := range autos {
			if autos[i].ID == sess.AutomationID && autos[i].Enabled {
				matchedAuto = &autos[i]
				break
			}
		}
		if matchedAuto != nil {
			// Check if user intentionally restarted with a fresh trigger keyword instead of answering
			isRestartKeyword := false
			for _, kw := range matchedAuto.Keywords {
				if k := strings.ToLower(strings.TrimSpace(kw)); k != "" && lower == k {
					isRestartKeyword = true
					break
				}
			}
			if !isRestartKeyword {
				if sess.Collected == nil {
					sess.Collected = map[string]string{}
				}
				label := sess.WaitingLabel
				if label == "" {
					label = "Reply"
				}
				sess.Collected[label] = trimmed
				updateCRMContact("", fmt.Sprintf("[%s] %s: %s", matchedAuto.Name, label, trimmed))
				if sess.WaitingType == "booking" {
					updateCRMContact("Order", "")
				}
				matchedAuto.HitCount++
				matchedAuto.LastTriggeredAt = now
				_ = writeJSONAtomic(autoPath, autos)

				actions := executeSteps(matchedAuto, sess.NextStepIndex, trimmed, sess.Collected, sess.ConfirmText)
				return actions, matchedAuto.Name
			}
		}
		delete(sessions, chatKey)
		m.saveSessionsLocked(dir, sessions)
	}

	// -----------------------------------------------------------------------
	// B. MATCH ENABLED AUTOMATIONS BY TRIGGER
	// -----------------------------------------------------------------------
	for i := range autos {
		a := &autos[i]
		if !a.Enabled {
			continue
		}
		if a.TriggerType == "welcome" {
			if isNewContact {
				a.HitCount++
				a.LastTriggeredAt = now
				_ = writeJSONAtomic(autoPath, autos)
				return executeSteps(a, 0, trimmed, map[string]string{}, ""), a.Name
			}
			continue
		}
		matched := false
		for _, kw := range a.Keywords {
			k := strings.ToLower(strings.TrimSpace(kw))
			if k == "" {
				continue
			}
			if a.MatchMode == "exact" && lower == k {
				matched = true
				break
			}
			if a.MatchMode != "exact" && strings.Contains(lower, k) {
				matched = true
				break
			}
		}
		if matched {
			a.HitCount++
			a.LastTriggeredAt = now
			_ = writeJSONAtomic(autoPath, autos)
			return executeSteps(a, 0, trimmed, map[string]string{}, ""), a.Name
		}
	}

	// -----------------------------------------------------------------------
	// C. FALLBACK: CRM PRODUCT KEYWORD MATCH
	// -----------------------------------------------------------------------
	for _, p := range crm.Products {
		if !p.InStock {
			continue
		}
		kw := strings.ToLower(strings.TrimSpace(p.Keyword))
		if kw != "" && strings.Contains(lower, kw) {
			var sb strings.Builder
			sb.WriteString(fmt.Sprintf("*%s* — %s", p.Name, p.Price))
			if p.Description != "" {
				sb.WriteString("\n" + p.Description)
			}
			if p.ImageURL != "" {
				sb.WriteString("\n" + p.ImageURL)
			}
			return []ExecutionAction{{
				Type:       "reply",
				Text:       sb.String(),
				SourceName: "Catalog: " + p.Name,
			}}, "Catalog: " + p.Name
		}
	}

	// -----------------------------------------------------------------------
	// D. FALLBACK: BUSINESS WELCOME MESSAGE FOR FIRST-TIME CONTACTS
	// -----------------------------------------------------------------------
	if isNewContact {
		prof := readJSONFile(filepath.Join(dir, "profile.json"), defaultProfile())
		if prof.WelcomeEnabled && strings.TrimSpace(prof.WelcomeMessage) != "" {
			return []ExecutionAction{{
				Type:       "reply",
				Text:       prof.WelcomeMessage,
				SourceName: "Welcome Message",
			}}, "Welcome Message"
		}
	}

	return nil, ""
}
