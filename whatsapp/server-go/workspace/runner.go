package workspace

import (
	"fmt"
	"path/filepath"
	"strings"
	"time"
)

// ListMenuOption defines one numbered option (1, 2, 3, 4...) in a List Menu node.
type ListMenuOption struct {
	Number   string `json:"number"`
	Label    string `json:"label"`
	Keywords string `json:"keywords,omitempty"`
	Reply    string `json:"reply,omitempty"`
	Handle   string `json:"handle"`
}

// FlowSession tracks where a customer currently is inside a multi-step automation
// (e.g., waiting for their 1-2-3-4 List Menu choice, Booking time slot, or Ask Question answer).
type FlowSession struct {
	ChatKey       string            `json:"chatKey"`
	AutomationID  string            `json:"automationId"`
	Automation    string            `json:"automationName"`
	CurrentNodeID string            `json:"currentNodeId,omitempty"`
	NextStepIndex int               `json:"nextStepIndex"`
	WaitingType   string            `json:"waitingType"` // "list_menu" | "booking" | "question"
	WaitingLabel  string            `json:"waitingLabel"`
	ConfirmText   string            `json:"confirmText"`
	ListOptions   []ListMenuOption  `json:"listOptions,omitempty"`
	Collected     map[string]string `json:"collected"`
	UpdatedAt     string            `json:"updatedAt"`
}

// ExecutionAction describes outbound side effects produced by running workflow steps.
type ExecutionAction struct {
	Type           string                  // "reply" | "notify_team" | "ai_reply" | "sheet_sync" | "webhook" | "razorpay_link"
	Target         string                  // phone or chatJID (empty = reply to current customer)
	Text           string
	MetaPayload    *MetaCloudSendPayload   // optional native Meta Cloud interactive message (buttons/list/cta/template)
	AIPrompt       string                  // custom prompt for "ai_reply" step
	SheetRow       *SheetRowPayload        // row to append to connected Google Sheet
	WebhookURL     string                  // external HTTP webhook URL for "webhook" step
	WebhookPayload map[string]any          // JSON body for "webhook" step
	PaymentReq     *MerchantPaymentLinkReq // live Razorpay auto-pay link creation request
	DelaySec       int
	SourceName     string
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

func parseListMenuOptions(cfg map[string]any) []ListMenuOption {
	if cfg == nil {
		return nil
	}
	var out []ListMenuOption
	if rawItems, ok := cfg["items"].([]any); ok {
		for idx, raw := range rawItems {
			m, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			label := cfgStr(m, "label")
			if label == "" {
				continue
			}
			num := fmt.Sprintf("%d", len(out)+1)
			handle := cfgStr(m, "handle")
			if handle == "" {
				handle = fmt.Sprintf("opt-%d", idx)
			}
			kwStr := ""
			if kwSlice, isArr := m["keywords"].([]any); isArr {
				parts := make([]string, 0, len(kwSlice))
				for _, item := range kwSlice {
					if s := strings.TrimSpace(fmt.Sprint(item)); s != "" {
						parts = append(parts, s)
					}
				}
				kwStr = strings.Join(parts, ", ")
			} else {
				kwStr = cfgStr(m, "keywords")
			}
			out = append(out, ListMenuOption{
				Number:   num,
				Label:    label,
				Keywords: kwStr,
				Reply:    cfgStr(m, "reply"),
				Handle:   handle,
			})
		}
	}
	return out
}

func matchListOption(input string, opts []ListMenuOption) (ListMenuOption, bool) {
	norm := strings.ToLower(strings.TrimSpace(input))
	if norm == "" {
		return ListMenuOption{}, false
	}
	cleanNum := strings.TrimRight(norm, ".)]: ")
	for _, opt := range opts {
		if cleanNum == opt.Number || norm == strings.ToLower(opt.Label) {
			return opt, true
		}
		if opt.Keywords != "" {
			for _, kw := range strings.Split(opt.Keywords, ",") {
				k := strings.ToLower(strings.TrimSpace(kw))
				if k != "" && (norm == k || strings.Contains(norm, k)) {
					return opt, true
				}
			}
		}
	}
	for _, opt := range opts {
		lbl := strings.ToLower(strings.TrimSpace(opt.Label))
		if lbl != "" && len(norm) >= 2 && strings.Contains(lbl, norm) {
			return opt, true
		}
	}
	return ListMenuOption{}, false
}

func automationAllowsChannel(a Automation, channel string) bool {
	target := strings.ToLower(strings.TrimSpace(channel))
	if target == "" || target == "both" {
		return true
	}
	scope := strings.ToLower(strings.TrimSpace(a.Channels))
	if scope == "" || scope == "both" {
		return true
	}
	return scope == target
}

// RunIncomingWorkflow evaluates incoming WhatsApp messages (wrapper around channel-aware runner).
func (m *Manager) RunIncomingWorkflow(rawUID, chatKey, phone, pushName, incomingText string, isNewContact bool) ([]ExecutionAction, string) {
	return m.RunIncomingWorkflowForChannel(rawUID, "whatsapp", chatKey, phone, pushName, incomingText, isNewContact)
}

// RunIncomingWorkflowForChannel evaluates either:
// (A) An active waiting FlowSession (e.g., customer just answered a 1-2-3-4 List Menu, Booking, or Question prompt!), OR
// (B) A matching enabled Automation scoped to this channel ("both" or exact channel) / Catalog Product / Welcome Message.
// It supports both linear Steps[] and full graph Edges[] branching across WhatsApp and Telegram seamlessly.
func (m *Manager) RunIncomingWorkflowForChannel(rawUID, channel, chatKey, phone, pushName, incomingText string, isNewContact bool) ([]ExecutionAction, string) {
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

	// Find next node IDs in an n8n graph from a source node + handle
	findOutgoingTargets := func(edges []FlowEdge, sourceID, handle string) []string {
		var exact, fallback []string
		for _, e := range edges {
			if e.Source != sourceID {
				continue
			}
			if handle != "" && e.SourceHandle == handle {
				exact = append(exact, e.Target)
			} else if handle == "" && (e.SourceHandle == "" || e.SourceHandle == "out" || e.SourceHandle == "default") {
				exact = append(exact, e.Target)
			} else if e.SourceHandle == "" || e.SourceHandle == "out" || e.SourceHandle == "default" {
				fallback = append(fallback, e.Target)
			}
		}
		if len(exact) > 0 {
			return exact
		}
		if handle == "" || handle == "true" || strings.HasPrefix(handle, "opt-") {
			return fallback
		}
		return nil
	}

	// Execute a single FlowStep; returns (actions, pausedForInput, conditionPassed)
	runSingleStep := func(auto *Automation, st FlowStep, stepIdx int, lastAnswer string, collected map[string]string, pendingDelay *int) ([]ExecutionAction, bool, bool) {
		cfg := st.Config
		var actions []ExecutionAction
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
				sec = 120
			}
			if sec > 0 {
				*pendingDelay += sec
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
			return actions, false, matched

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
						DelaySec:   *pendingDelay,
						SourceName: auto.Name,
					})
				}
			}
			*pendingDelay = 0

		case "send_catalog":
			inStockOnly := cfgStr(cfg, "inStockOnly") != "false"
			includeImages := cfgStr(cfg, "includeImages") == "true"
			interactiveSelect := cfgStr(cfg, "interactiveSelect") != "false"
			header := cfgStr(cfg, "header")
			if header == "" {
				header = "*Our Product Catalog*"
			}
			footer := cfgStr(cfg, "footer")
			if footer == "" && interactiveSelect {
				footer = "Reply with a product number (1, 2, 3...) to view full details & photo!"
			}
			var items []Product
			for _, p := range crm.Products {
				if inStockOnly && !p.InStock {
					continue
				}
				items = append(items, p)
			}
			if len(items) == 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       "Our catalog is being updated right now. Please check back shortly!",
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
				break
			}
			var lines []string
			lines = append(lines, interpolateVars(header, pushName, phone, lastAnswer, collected), "")
			var menuOpts []ListMenuOption
			var metaListItems []MetaInteractiveListItem
			for idx, p := range items {
				num := fmt.Sprintf("%d", idx+1)
				line := fmt.Sprintf("*%s.* %s", num, p.Name)
				if p.Price != "" {
					line += " — " + p.Price
				}
				if p.Description != "" {
					line += "\n   " + p.Description
				}
				if includeImages && p.ImageURL != "" {
					line += "\n   " + p.ImageURL
				}
				lines = append(lines, line)

				var card strings.Builder
				card.WriteString(fmt.Sprintf("*%s*", p.Name))
				if p.Price != "" {
					card.WriteString(" — " + p.Price)
				}
				if p.Description != "" {
					card.WriteString("\n" + p.Description)
				}
				if p.ImageURL != "" {
					card.WriteString("\n" + p.ImageURL)
				}
				menuOpts = append(menuOpts, ListMenuOption{
					Number:   num,
					Label:    p.Name,
					Keywords: p.Keyword,
					Reply:    card.String(),
					Handle:   fmt.Sprintf("opt-%d", idx),
				})
				if len(metaListItems) < 10 {
					metaListItems = append(metaListItems, MetaInteractiveListItem{
						ID:          num,
						Title:       p.Name,
						Description: p.Price,
					})
				}
			}
			if footer != "" {
				lines = append(lines, "", interpolateVars(footer, pushName, phone, lastAnswer, collected))
			}
			actions = append(actions, ExecutionAction{
				Type: "reply",
				Text: strings.Join(lines, "\n"),
				MetaPayload: &MetaCloudSendPayload{
					Type:        "list",
					Text:        interpolateVars(header, pushName, phone, lastAnswer, collected),
					Footer:      interpolateVars(footer, pushName, phone, lastAnswer, collected),
					ButtonLabel: "View Catalog",
					ListItems:   metaListItems,
				},
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0
			if interactiveSelect && len(menuOpts) > 0 {
				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					CurrentNodeID: st.ID,
					NextStepIndex: stepIdx + 1,
					WaitingType:   "list_menu",
					WaitingLabel:  st.Title,
					ConfirmText:   "Please reply with a product number from the catalog (e.g. 1, 2, 3).",
					ListOptions:   menuOpts,
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				return actions, true, true
			}

		case "product":
			pid := cfgStr(cfg, "productId")
			if pid == "__ALL__" {
				var lines []string
				lines = append(lines, "*Our Product Catalog*", "")
				count := 0
				for _, p := range crm.Products {
					if !p.InStock {
						continue
					}
					count++
					line := fmt.Sprintf("*%d.* %s", count, p.Name)
					if p.Price != "" {
						line += " — " + p.Price
					}
					if p.Description != "" {
						line += "\n   " + p.Description
					}
					if p.ImageURL != "" {
						line += "\n   " + p.ImageURL
					}
					lines = append(lines, line)
				}
				if count == 0 {
					lines = []string{"Our catalog is currently empty."}
				}
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
				break
			}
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
						DelaySec:   *pendingDelay,
						SourceName: auto.Name,
					})
					*pendingDelay = 0
					break
				}
			}

		case "pay_razorpay":
			amountRaw := interpolateVars(cfgStr(cfg, "amount"), pushName, phone, lastAnswer, collected)
			if strings.TrimSpace(amountRaw) == "" {
				amountRaw = "499"
			}
			descRaw := interpolateVars(cfgStr(cfg, "description"), pushName, phone, lastAnswer, collected)
			if strings.TrimSpace(descRaw) == "" {
				descRaw = auto.Name
			}
			promptRaw := interpolateVars(cfgStr(cfg, "text"), pushName, phone, lastAnswer, collected)
			confirmRaw := interpolateVars(cfgStr(cfg, "confirmMessage"), pushName, phone, lastAnswer, collected)
			sheetTab := cfgStr(cfg, "sheetTab")
			fallbackURL := safeHTTPURL(cfgStr(cfg, "url"))
			actions = append(actions, ExecutionAction{
				Type:       "razorpay_link",
				Text:       fallbackURL,
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
				PaymentReq: &MerchantPaymentLinkReq{
					AmountRaw:      amountRaw,
					Description:    descRaw,
					CustomerName:   pushName,
					Phone:          phone,
					ChatJID:        chatKey,
					WorkflowName:   auto.Name,
					PromptMessage:  promptRaw,
					ConfirmMessage: confirmRaw,
					SheetTab:       sheetTab,
				},
			})
			*pendingDelay = 0

		case "payment":
			amount := interpolateVars(cfgStr(cfg, "amount"), pushName, phone, lastAnswer, collected)
			upi := cfgStr(cfg, "upiId")
			note := cfgStr(cfg, "note")
			if strings.EqualFold(cfgStr(cfg, "provider"), "razorpay") {
				actions = append(actions, ExecutionAction{
					Type:       "razorpay_link",
					Text:       safeHTTPURL(upi),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
					PaymentReq: &MerchantPaymentLinkReq{
						AmountRaw:      amount,
						Description:    auto.Name,
						CustomerName:   pushName,
						Phone:          phone,
						ChatJID:        chatKey,
						WorkflowName:   auto.Name,
						PromptMessage:  interpolateVars(note, pushName, phone, lastAnswer, collected),
						ConfirmMessage: interpolateVars(cfgStr(cfg, "confirmMessage"), pushName, phone, lastAnswer, collected),
						SheetTab:       cfgStr(cfg, "sheetTab"),
					},
				})
				*pendingDelay = 0
				break
			}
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
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

		case "ai_reply", "ai_extract":
			stepPrompt := cfgStr(cfg, "prompt")
			if st.Type == "ai_extract" {
				fields := cfgStr(cfg, "fields")
				if fields == "" {
					fields = "intent, product or ticket topic, urgency"
				}
				stepPrompt = strings.TrimSpace(stepPrompt + "\nSummarize the customer's key details (" + fields + ") clearly and reply politely in 1-2 short sentences.")
			}
			actions = append(actions, ExecutionAction{
				Type:       "ai_reply",
				AIPrompt:   stepPrompt,
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

		case "reply":
			txt := cfgStr(cfg, "text")
			if txt != "" {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       interpolateVars(txt, pushName, phone, lastAnswer, collected),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "media":
			mediaURL := safeHTTPURL(cfgStr(cfg, "mediaUrl"))
			caption := cfgStr(cfg, "caption")
			mediaType := cfgStr(cfg, "mediaType")
			var lines []string
			if caption != "" {
				lines = append(lines, interpolateVars(caption, pushName, phone, lastAnswer, collected))
			}
			if mediaURL != "" {
				prefix := ""
				if mediaType != "" {
					prefix = "[" + strings.ToUpper(mediaType) + "] "
				}
				lines = append(lines, prefix+mediaURL)
			}
			if len(lines) > 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "link_card":
			title := cfgStr(cfg, "title")
			body := cfgStr(cfg, "body")
			linkURL := safeHTTPURL(cfgStr(cfg, "url"))
			var lines []string
			if title != "" {
				lines = append(lines, "*"+interpolateVars(title, pushName, phone, lastAnswer, collected)+"*")
			}
			if body != "" {
				lines = append(lines, interpolateVars(body, pushName, phone, lastAnswer, collected))
			}
			if linkURL != "" {
				lines = append(lines, linkURL)
			}
			if len(lines) > 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "location":
			placeName := cfgStr(cfg, "placeName")
			address := cfgStr(cfg, "address")
			mapsURL := safeHTTPURL(cfgStr(cfg, "mapsUrl"))
			var lines []string
			if placeName != "" {
				lines = append(lines, "*"+placeName+"*")
			}
			if address != "" {
				lines = append(lines, address)
			}
			if mapsURL != "" {
				lines = append(lines, "Map: "+mapsURL)
			}
			if len(lines) > 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "contact_card":
			name := cfgStr(cfg, "contactName")
			cPhone := cfgStr(cfg, "contactPhone")
			cEmail := cfgStr(cfg, "contactEmail")
			cWeb := safeHTTPURL(cfgStr(cfg, "website"))
			cHours := cfgStr(cfg, "hours")
			var lines []string
			if name != "" {
				lines = append(lines, "*"+name+"*")
			}
			if cPhone != "" {
				lines = append(lines, "Phone: "+cPhone)
			}
			if cEmail != "" {
				lines = append(lines, "Email: "+cEmail)
			}
			if cWeb != "" {
				lines = append(lines, "Web: "+cWeb)
			}
			if cHours != "" {
				lines = append(lines, "Hours: "+cHours)
			}
			if len(lines) > 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "create_ticket":
			prefix := cfgStr(cfg, "prefix")
			if prefix == "" {
				prefix = "TKT"
			}
			category := cfgStr(cfg, "category")
			if category == "" {
				category = "General Support"
			}
			priority := cfgStr(cfg, "priority")
			if priority == "" {
				priority = "Normal"
			}
			ticketID := fmt.Sprintf("#%s-%04d", strings.ToUpper(prefix), time.Now().Unix()%10000)
			collected["ticket_id"] = ticketID
			updateCRMContact("Support", fmt.Sprintf("[%s] Ticket %s (%s · %s): %s", auto.Name, ticketID, category, priority, lastAnswer))

			replyTpl := cfgStr(cfg, "confirmText")
			if replyTpl == "" {
				replyTpl = "Ticket *{ticket_id}* created under *" + category + "* (" + priority + " priority). Our team will update you shortly!"
			}
			actions = append(actions, ExecutionAction{
				Type:       "reply",
				Text:       interpolateVars(replyTpl, pushName, phone, lastAnswer, collected),
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

			custName := strings.TrimSpace(pushName)
			if custName == "" || custName == "." {
				custName = phone
			}
			actions = append(actions, ExecutionAction{
				Type:       "sheet_sync",
				SourceName: auto.Name,
				SheetRow: &SheetRowPayload{
					Type:     "ticket",
					Workflow: auto.Name,
					Customer: custName,
					Phone:    phone,
					Field:    ticketID + " · " + category,
					Answer:   lastAnswer,
					Status:   priority,
				},
			})

			if cfgStr(cfg, "alertTeam") != "false" {
				for _, tm := range team {
					if tm.Active && tm.Phone != "" {
						actions = append(actions, ExecutionAction{
							Type:       "notify_team",
							Target:     tm.Phone,
							Text:       fmt.Sprintf("*New Ticket %s*\nCategory: %s (%s)\nCustomer: %s (%s)\nDetails: %s", ticketID, category, priority, custName, phone, lastAnswer),
							SourceName: auto.Name,
						})
					}
				}
			}

		case "handover":
			msg := cfgStr(cfg, "message")
			if msg == "" {
				msg = "Connecting you to a live team member now. We have paused auto-replies and someone will reply shortly."
			}
			norm := NormalizePhone(phone)
			for i := range crm.Contacts {
				if (chatKey != "" && crm.Contacts[i].ChatJID == chatKey) || (norm != "" && crm.Contacts[i].Phone == norm) {
					crm.Contacts[i].HandoverActive = true
					crm.Contacts[i].Tag = "Support"
					_ = writeJSONAtomic(crmPath, crm)
					break
				}
			}
			actions = append(actions, ExecutionAction{
				Type:       "reply",
				Text:       interpolateVars(msg, pushName, phone, lastAnswer, collected),
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0
			hCustName := strings.TrimSpace(pushName)
			if hCustName == "" || hCustName == "." {
				hCustName = phone
			}
			actions = append(actions, ExecutionAction{
				Type:       "sheet_sync",
				SourceName: auto.Name,
				SheetRow: &SheetRowPayload{
					Type:     "ticket",
					Workflow: auto.Name,
					Customer: hCustName,
					Phone:    phone,
					Field:    "Human Handover",
					Answer:   lastAnswer,
					Status:   "Handover",
				},
			})
			for _, tm := range team {
				if tm.Active && tm.Phone != "" {
					actions = append(actions, ExecutionAction{
						Type:       "notify_team",
						Target:     tm.Phone,
						Text:       fmt.Sprintf("*Human Handover*\nWorkflow: %s\nCustomer: %s (%s)\nLast msg: %s", auto.Name, pushName, phone, lastAnswer),
						SourceName: auto.Name,
					})
				}
			}

		case "order_confirm":
			prefix := cfgStr(cfg, "prefix")
			if prefix == "" {
				prefix = "ORD"
			}
			orderID := fmt.Sprintf("#%s-%04d", strings.ToUpper(prefix), time.Now().Unix()%10000)
			collected["order_id"] = orderID
			summaryTpl := cfgStr(cfg, "summaryText")
			if summaryTpl == "" {
				summaryTpl = "Order *{order_id}* received! Thank you, {name}. We will share confirmation & updates shortly."
			}
			var details []string
			for k, v := range collected {
				if k == "order_id" || k == "ticket_id" {
					continue
				}
				details = append(details, fmt.Sprintf("• %s: %s", k, v))
			}
			out := interpolateVars(summaryTpl, pushName, phone, lastAnswer, collected)
			if len(details) > 0 {
				out += "\n\n" + strings.Join(details, "\n")
			}
			updateCRMContact("Order", fmt.Sprintf("[%s] Order %s: %s", auto.Name, orderID, lastAnswer))
			actions = append(actions, ExecutionAction{
				Type:       "reply",
				Text:       out,
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0
			oCustName := strings.TrimSpace(pushName)
			if oCustName == "" || oCustName == "." {
				oCustName = phone
			}
			orderAns := lastAnswer
			if len(details) > 0 {
				orderAns = strings.Join(details, " | ")
			}
			actions = append(actions, ExecutionAction{
				Type:       "sheet_sync",
				SourceName: auto.Name,
				SheetRow: &SheetRowPayload{
					Type:     "order",
					Workflow: auto.Name,
					Customer: oCustName,
					Phone:    phone,
					Field:    orderID,
					Answer:   orderAns,
					Status:   "Confirmed",
				},
			})

		case "coupon":
			code := cfgStr(cfg, "code")
			discount := cfgStr(cfg, "discount")
			note := cfgStr(cfg, "note")
			var lines []string
			if discount != "" {
				lines = append(lines, "*Special Offer: "+discount+"*")
			}
			if code != "" {
				lines = append(lines, "Use Code: *"+code+"*")
			}
			if note != "" {
				lines = append(lines, interpolateVars(note, pushName, phone, lastAnswer, collected))
			}
			if len(lines) > 0 {
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       strings.Join(lines, "\n"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "hours_check":
			openHr := cfgInt(cfg, "openHour", 9)
			closeHr := cfgInt(cfg, "closeHour", 20)
			hr := time.Now().Hour()
			isOpen := hr >= openHr && hr < closeHr
			return actions, false, isOpen

		case "save_sheet":
			fieldLabel := cfgStr(cfg, "field")
			if fieldLabel == "" {
				fieldLabel = "Workflow Entry"
			}
			statusVal := cfgStr(cfg, "status")
			if statusVal == "" {
				statusVal = "Saved"
			}
			custName := strings.TrimSpace(pushName)
			if custName == "" || custName == "." {
				custName = phone
			}
			sheetAnswer := strings.TrimSpace(lastAnswer)
			if choice := strings.TrimSpace(collected["choice"]); choice != "" && !strings.Contains(strings.ToLower(sheetAnswer), strings.ToLower(choice)) {
				if sheetAnswer != "" {
					sheetAnswer = "[" + choice + "] " + sheetAnswer
				} else {
					sheetAnswer = choice
				}
			}
			actions = append(actions, ExecutionAction{
				Type:       "sheet_sync",
				SourceName: auto.Name,
				SheetRow: &SheetRowPayload{
					Type:      "automation",
					Workflow:  auto.Name,
					Customer:  custName,
					Phone:     phone,
					Field:     fieldLabel,
					Answer:    sheetAnswer,
					ImageURL:  cfgStr(cfg, "imageUrl"),
					Status:    statusVal,
					TargetTab: cfgStr(cfg, "sheetTab"),
				},
			})

		case "webhook":
			hookURL := safeHTTPURL(cfgStr(cfg, "url"))
			if hookURL != "" {
				actions = append(actions, ExecutionAction{
					Type:       "webhook",
					WebhookURL: hookURL,
					WebhookPayload: map[string]any{
						"workflow":  auto.Name,
						"phone":     phone,
						"name":      pushName,
						"message":   lastAnswer,
						"collected": collected,
						"timestamp": now,
					},
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

		case "feedback":
			q := cfgStr(cfg, "question")
			if q == "" {
				q = "How would you rate your experience? Reply with a number from 1 (Poor) to 5 (Excellent) ⭐"
			}
			afterReply := cfgStr(cfg, "afterReply")
			if afterReply == "" {
				afterReply = "Thank you for rating us {answer}/5! We appreciate your feedback."
			}
			actions = append(actions, ExecutionAction{
				Type:       "reply",
				Text:       interpolateVars(q, pushName, phone, lastAnswer, collected),
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0
			sessions[chatKey] = FlowSession{
				ChatKey:       chatKey,
				AutomationID:  auto.ID,
				Automation:    auto.Name,
				CurrentNodeID: st.ID,
				NextStepIndex: stepIdx + 1,
				WaitingType:   "question",
				WaitingLabel:  "Rating (1-5)",
				ConfirmText:   afterReply,
				Collected:     collected,
				UpdatedAt:     now,
			}
			m.saveSessionsLocked(dir, sessions)
			return actions, true, true

		case "list_menu":
			header := cfgStr(cfg, "header")
			if header == "" {
				header = "Please choose an option:"
			}
			footer := cfgStr(cfg, "footer")
			invalidReply := cfgStr(cfg, "invalidReply")
			if invalidReply == "" {
				invalidReply = "Please reply with a valid option number (e.g. 1, 2, 3)."
			}
			opts := parseListMenuOptions(cfg)
			var lines []string
			lines = append(lines, interpolateVars(header, pushName, phone, lastAnswer, collected))
			var metaListItems []MetaInteractiveListItem
			if len(opts) > 0 {
				lines = append(lines, "")
				for _, opt := range opts {
					lines = append(lines, fmt.Sprintf("*%s.* %s", opt.Number, opt.Label))
					metaListItems = append(metaListItems, MetaInteractiveListItem{
						ID:    opt.Number,
						Title: opt.Label,
					})
				}
			}
			if footer != "" {
				lines = append(lines, "", interpolateVars(footer, pushName, phone, lastAnswer, collected))
			}
			actions = append(actions, ExecutionAction{
				Type: "reply",
				Text: strings.Join(lines, "\n"),
				MetaPayload: &MetaCloudSendPayload{
					Type:        "list",
					Text:        interpolateVars(header, pushName, phone, lastAnswer, collected),
					Footer:      interpolateVars(footer, pushName, phone, lastAnswer, collected),
					ButtonLabel: "Select Option",
					ListItems:   metaListItems,
				},
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

			if len(opts) > 0 {
				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					CurrentNodeID: st.ID,
					NextStepIndex: stepIdx + 1,
					WaitingType:   "list_menu",
					WaitingLabel:  st.Title,
					ConfirmText:   invalidReply,
					ListOptions:   opts,
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				return actions, true, true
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
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

			sessions[chatKey] = FlowSession{
				ChatKey:       chatKey,
				AutomationID:  auto.ID,
				Automation:    auto.Name,
				CurrentNodeID: st.ID,
				NextStepIndex: stepIdx + 1,
				WaitingType:   "booking",
				WaitingLabel:  svc + " Slot",
				ConfirmText:   bookedReply,
				Collected:     collected,
				UpdatedAt:     now,
			}
			m.saveSessionsLocked(dir, sessions)
			return actions, true, true

		case "meta_buttons":
			bodyTxt := cfgStr(cfg, "text")
			if bodyTxt == "" {
				bodyTxt = "Please choose an option:"
			}
			headerTxt := cfgStr(cfg, "header")
			footerTxt := cfgStr(cfg, "footer")
			opts := parseListMenuOptions(cfg)
			var metaBtns []MetaInteractiveButton
			var fallbackLines []string
			fallbackLines = append(fallbackLines, interpolateVars(bodyTxt, pushName, phone, lastAnswer, collected))
			if len(opts) > 0 {
				fallbackLines = append(fallbackLines, "")
				for i, opt := range opts {
					if i >= 3 {
						break
					}
					metaBtns = append(metaBtns, MetaInteractiveButton{
						ID:    opt.Number,
						Title: opt.Label,
					})
					fallbackLines = append(fallbackLines, fmt.Sprintf("*%s.* %s", opt.Number, opt.Label))
				}
			}
			actions = append(actions, ExecutionAction{
				Type: "reply",
				Text: strings.Join(fallbackLines, "\n"),
				MetaPayload: &MetaCloudSendPayload{
					Type:    "buttons",
					Header:  interpolateVars(headerTxt, pushName, phone, lastAnswer, collected),
					Text:    interpolateVars(bodyTxt, pushName, phone, lastAnswer, collected),
					Footer:  interpolateVars(footerTxt, pushName, phone, lastAnswer, collected),
					Buttons: metaBtns,
				},
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0
			if len(opts) > 0 {
				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					CurrentNodeID: st.ID,
					NextStepIndex: stepIdx + 1,
					WaitingType:   "list_menu",
					WaitingLabel:  st.Title,
					ConfirmText:   "Please tap one of the buttons or reply 1, 2, or 3.",
					ListOptions:   opts,
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				return actions, true, true
			}

		case "meta_cta":
			bodyTxt := cfgStr(cfg, "text")
			if bodyTxt == "" {
				bodyTxt = "Tap below to continue:"
			}
			btnLabel := cfgStr(cfg, "buttonLabel")
			if btnLabel == "" {
				btnLabel = "Open Link"
			}
			ctaURL := safeHTTPURL(cfgStr(cfg, "url"))
			actions = append(actions, ExecutionAction{
				Type: "reply",
				Text: interpolateVars(bodyTxt, pushName, phone, lastAnswer, collected) + "\n" + ctaURL,
				MetaPayload: &MetaCloudSendPayload{
					Type:        "cta_url",
					Header:      cfgStr(cfg, "header"),
					Text:        interpolateVars(bodyTxt, pushName, phone, lastAnswer, collected),
					Footer:      cfgStr(cfg, "footer"),
					ButtonLabel: btnLabel,
					CTAUrl:      ctaURL,
				},
				DelaySec:   *pendingDelay,
				SourceName: auto.Name,
			})
			*pendingDelay = 0

		case "meta_template":
			tplName := cfgStr(cfg, "templateName")
			tplLang := cfgStr(cfg, "templateLang")
			if tplLang == "" {
				tplLang = "en_US"
			}
			if tplName != "" {
				actions = append(actions, ExecutionAction{
					Type: "reply",
					Text: fmt.Sprintf("[Template: %s]", tplName),
					MetaPayload: &MetaCloudSendPayload{
						Type:         "template",
						TemplateName: tplName,
						TemplateLang: tplLang,
					},
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			}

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
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0

				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					CurrentNodeID: st.ID,
					NextStepIndex: stepIdx + 1,
					WaitingType:   "question",
					WaitingLabel:  saveAs,
					ConfirmText:   afterReply,
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				return actions, true, true
			}

		default:
			// Universal fallback handler for all 200+ CRM/Store/Marketing/Industry/AI catalog nodes
			if t := cfgStr(cfg, "tag"); t != "" {
				updateCRMContact(t, "")
			}
			if hookURL := safeHTTPURL(cfgStr(cfg, "url")); hookURL != "" && (strings.Contains(st.Type, "sync") || strings.Contains(st.Type, "hook") || strings.Contains(st.Type, "http") || strings.Contains(st.Type, "slack") || strings.Contains(st.Type, "discord") || strings.Contains(st.Type, "zapier") || strings.Contains(st.Type, "make") || strings.Contains(st.Type, "n8n")) {
				actions = append(actions, ExecutionAction{
					Type:       "webhook",
					WebhookURL: hookURL,
					WebhookPayload: map[string]any{
						"nodeType":  st.Type,
						"nodeTitle": st.Title,
						"workflow":  auto.Name,
						"phone":     phone,
						"name":      pushName,
						"message":   lastAnswer,
						"collected": collected,
						"timestamp": now,
					},
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			} else if strings.HasPrefix(st.Type, "ai_") {
				actions = append(actions, ExecutionAction{
					Type:       "ai_reply",
					AIPrompt:   cfgStr(cfg, "prompt"),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
			} else if q := cfgStr(cfg, "question"); q != "" {
				saveAs := cfgStr(cfg, "saveAs")
				if saveAs == "" {
					saveAs = st.Title
				}
				actions = append(actions, ExecutionAction{
					Type:       "reply",
					Text:       interpolateVars(q, pushName, phone, lastAnswer, collected),
					DelaySec:   *pendingDelay,
					SourceName: auto.Name,
				})
				*pendingDelay = 0
				sessions[chatKey] = FlowSession{
					ChatKey:       chatKey,
					AutomationID:  auto.ID,
					Automation:    auto.Name,
					CurrentNodeID: st.ID,
					NextStepIndex: stepIdx + 1,
					WaitingType:   "question",
					WaitingLabel:  saveAs,
					ConfirmText:   cfgStr(cfg, "afterReply"),
					Collected:     collected,
					UpdatedAt:     now,
				}
				m.saveSessionsLocked(dir, sessions)
				return actions, true, true
			} else {
				txt := cfgStr(cfg, "text")
				if txt == "" {
					txt = cfgStr(cfg, "message")
				}
				if txt == "" {
					txt = cfgStr(cfg, "caption")
				}
				if u := safeHTTPURL(cfgStr(cfg, "url")); u != "" {
					if txt != "" {
						txt = txt + "\n" + u
					} else {
						txt = u
					}
				}
				if txt != "" {
					actions = append(actions, ExecutionAction{
						Type:       "reply",
						Text:       interpolateVars(txt, pushName, phone, lastAnswer, collected),
						DelaySec:   *pendingDelay,
						SourceName: auto.Name,
					})
					*pendingDelay = 0
				}
			}
		}
		return actions, false, true
	}

	// Execute n8n graph starting from one or more node IDs
	executeGraph := func(auto *Automation, startNodeIDs []string, lastAnswer string, collected map[string]string, fallbackConfirm string) []ExecutionAction {
		if collected == nil {
			collected = map[string]string{}
		}
		stepByID := make(map[string]FlowStep, len(auto.Steps))
		stepIdxByID := make(map[string]int, len(auto.Steps))
		for idx, s := range auto.Steps {
			stepByID[s.ID] = s
			stepIdxByID[s.ID] = idx
		}
		queue := append([]string{}, startNodeIDs...)
		visited := map[string]bool{}
		var actions []ExecutionAction
		pendingDelay := 0
		pausedForInput := false
		hops := 0

		for len(queue) > 0 && hops < 25 {
			currID := queue[0]
			queue = queue[1:]
			if visited[currID] {
				continue
			}
			st, ok := stepByID[currID]
			if !ok {
				continue
			}
			visited[currID] = true
			hops++

			stepActions, paused, condPassed := runSingleStep(auto, st, stepIdxByID[currID], lastAnswer, collected, &pendingDelay)
			actions = append(actions, stepActions...)
			if paused {
				pausedForInput = true
				break
			}
			if st.Type == "condition" || st.Type == "hours_check" {
				branchHandle := "true"
				if !condPassed {
					branchHandle = "false"
				}
				nextIDs := findOutgoingTargets(auto.Edges, currID, branchHandle)
				queue = append(queue, nextIDs...)
			} else if st.Type == "jump_menu" {
				target := cfgStr(st.Config, "targetNodeId")
				if target == "" {
					nextIDs := findOutgoingTargets(auto.Edges, "trigger", "")
					queue = append(queue, nextIDs...)
				} else {
					delete(visited, target)
					queue = append(queue, target)
				}
			} else {
				nextIDs := findOutgoingTargets(auto.Edges, currID, "")
				queue = append(queue, nextIDs...)
			}
		}

		if !pausedForInput {
			delete(sessions, chatKey)
			m.saveSessionsLocked(dir, sessions)
			hasCustomerReply := false
			for _, act := range actions {
				if act.Type == "reply" || act.Type == "ai_reply" {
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

	// Helper to run steps starting at startIdx for a given automation (graph-aware or linear)
	executeSteps := func(auto *Automation, startIdx int, lastAnswer string, collected map[string]string, fallbackConfirm string) []ExecutionAction {
		if collected == nil {
			collected = map[string]string{}
		}
		// If n8n graph edges are defined and starting from trigger (startIdx == 0), traverse graph!
		if startIdx == 0 && len(auto.Edges) > 0 {
			targets := findOutgoingTargets(auto.Edges, "trigger", "")
			if len(targets) > 0 {
				return executeGraph(auto, targets, lastAnswer, collected, fallbackConfirm)
			}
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
			stepActions, paused, condPassed := runSingleStep(auto, steps[i], i, lastAnswer, collected, &pendingDelay)
			actions = append(actions, stepActions...)
			if steps[i].Type == "condition" && !condPassed {
				delete(sessions, chatKey)
				m.saveSessionsLocked(dir, sessions)
				return actions
			}
			if paused {
				pausedForInput = true
				break
			}
		}

		if !pausedForInput {
			delete(sessions, chatKey)
			m.saveSessionsLocked(dir, sessions)
			hasCustomerReply := false
			for _, act := range actions {
				if act.Type == "reply" || act.Type == "ai_reply" {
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
	// A. CHECK ACTIVE WAITING SESSION FIRST (customer answering List Menu / Booking / Question)
	// -----------------------------------------------------------------------
	if sess, exists := sessions[chatKey]; exists {
		var matchedAuto *Automation
		for i := range autos {
			if autos[i].ID == sess.AutomationID && autos[i].Enabled && automationAllowsChannel(autos[i], channel) {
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

				// Special handling for 1-2-3-4 Numbered List Menu selection!
				if sess.WaitingType == "list_menu" && len(sess.ListOptions) > 0 {
					opt, ok := matchListOption(trimmed, sess.ListOptions)
					if !ok {
						// Invalid choice: keep session active and send hint
						sess.UpdatedAt = now
						sessions[chatKey] = sess
						m.saveSessionsLocked(dir, sessions)
						hint := sess.ConfirmText
						if hint == "" {
							hint = "Please reply with a valid option number (1, 2, 3...)."
						}
						return []ExecutionAction{{
							Type:       "reply",
							Text:       hint,
							SourceName: matchedAuto.Name,
						}}, matchedAuto.Name
					}
					choiceText := fmt.Sprintf("%s. %s", opt.Number, opt.Label)
					sess.Collected["choice"] = opt.Label
					sess.Collected["choice_number"] = opt.Number
					updateCRMContact("", fmt.Sprintf("[%s] Picked: %s", matchedAuto.Name, choiceText))
					matchedAuto.HitCount++
					matchedAuto.LastTriggeredAt = now
					_ = writeJSONAtomic(autoPath, autos)

					var actions []ExecutionAction
					if strings.TrimSpace(opt.Reply) != "" {
						actions = append(actions, ExecutionAction{
							Type:       "reply",
							Text:       interpolateVars(opt.Reply, pushName, phone, opt.Label, sess.Collected),
							SourceName: matchedAuto.Name,
						})
					}
					// Follow connected branch edges from this numbered option handle (opt-0, opt-1, ...)
					if len(matchedAuto.Edges) > 0 && sess.CurrentNodeID != "" {
						branchTargets := findOutgoingTargets(matchedAuto.Edges, sess.CurrentNodeID, opt.Handle)
						if len(branchTargets) > 0 {
							subActions := executeGraph(matchedAuto, branchTargets, opt.Label, sess.Collected, "")
							actions = append(actions, subActions...)
							return actions, matchedAuto.Name
						}
					}
					delete(sessions, chatKey)
					m.saveSessionsLocked(dir, sessions)
					if len(actions) > 0 {
						return actions, matchedAuto.Name
					}
					return executeSteps(matchedAuto, sess.NextStepIndex, opt.Label, sess.Collected, fmt.Sprintf("You selected *%s*.", opt.Label)), matchedAuto.Name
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

				var actions []ExecutionAction
				if len(matchedAuto.Edges) > 0 && sess.CurrentNodeID != "" {
					nextTargets := findOutgoingTargets(matchedAuto.Edges, sess.CurrentNodeID, "")
					actions = executeGraph(matchedAuto, nextTargets, trimmed, sess.Collected, sess.ConfirmText)
				} else {
					actions = executeSteps(matchedAuto, sess.NextStepIndex, trimmed, sess.Collected, sess.ConfirmText)
				}

				rowType := "question"
				if sess.WaitingType == "booking" {
					rowType = "booking"
				}
				custName := strings.TrimSpace(pushName)
				if custName == "" || custName == "." {
					custName = phone
				}
				actions = append(actions, ExecutionAction{
					Type:       "sheet_sync",
					SourceName: matchedAuto.Name,
					SheetRow: &SheetRowPayload{
						Type:     rowType,
						Workflow: matchedAuto.Name,
						Customer: custName,
						Phone:    phone,
						Field:    label,
						Answer:   trimmed,
						Status:   "Confirmed",
					},
				})
				return actions, matchedAuto.Name
			}
		}
		delete(sessions, chatKey)
		m.saveSessionsLocked(dir, sessions)
	}

	// -----------------------------------------------------------------------
	// B. MATCH ENABLED AUTOMATIONS BY TRIGGER (Welcome / Keyword first, then Any)
	// -----------------------------------------------------------------------
	var anyFallbackAuto *Automation
	for i := range autos {
		a := &autos[i]
		if !a.Enabled || !automationAllowsChannel(*a, channel) {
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
		if a.TriggerType == "any" {
			if anyFallbackAuto == nil {
				anyFallbackAuto = a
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

	if anyFallbackAuto != nil {
		anyFallbackAuto.HitCount++
		anyFallbackAuto.LastTriggeredAt = now
		_ = writeJSONAtomic(autoPath, autos)
		return executeSteps(anyFallbackAuto, 0, trimmed, map[string]string{}, ""), anyFallbackAuto.Name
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
