package workspace

import (
	"encoding/json"
	"fmt"
	"log"
	"regexp"
	"strings"
	"time"
)

// ---------------- WHAPE AI — FAST SINGLE-PASS RAG & MODULAR BUILDER ----------------
// Zero hardcoded business domains. Uses per-user RAG context retrieval + ONE atomic
// high-reliability LLM pass (3x faster and 3x fewer free-tier rate limits than 3-call chains)
// to design custom business Google Sheet schemas, wired 2D n8n WhatsApp automations,
// catalog offerings, AI receptionist persona, and runnable Apps Script module code.

type CopilotTurn struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type CopilotAgentTrace struct {
	Agent  string `json:"agent"`
	Status string `json:"status"` // "done" | "skipped"
	Detail string `json:"detail"`
}

type CopilotCreatedItem struct {
	Kind       string `json:"kind"` // "whatsapp" | "telegram" | "sheet" | "product" | "ai"
	ItemID     string `json:"itemId,omitempty"`
	Title      string `json:"title"`
	Detail     string `json:"detail"`
	Tab        string `json:"tab"`
	StepsCount int    `json:"stepsCount,omitempty"`
	Collection string `json:"collection,omitempty"`
}

type CopilotResult struct {
	Reply          string               `json:"reply"`
	Agents         []CopilotAgentTrace  `json:"agents,omitempty"`
	Created        []CopilotCreatedItem `json:"created"`
	Modules        []SheetModuleSpec    `json:"modules,omitempty"`
	SpreadsheetURL string               `json:"spreadsheetUrl,omitempty"`
	ModuleCode     string               `json:"moduleCode,omitempty"`
	BlueprintJSON  string               `json:"blueprintJson,omitempty"`
	RAG            *RAGRetrieval        `json:"rag,omitempty"`
	ChargeINR      float64              `json:"chargeINR"`
	DurationMs     int64                `json:"durationMs"`
}

type copilotRawAction struct {
	Type string `json:"type"`

	Name        string   `json:"name"`
	Description string   `json:"description"`
	TriggerType string   `json:"triggerType"`
	Keywords    []string `json:"keywords"`
	Triggers    []string `json:"triggers"`
	MatchMode   string   `json:"matchMode"`
	ReplyText   string   `json:"replyText"`
	ReplyMode   string   `json:"replyMode"`
	Enabled     *bool    `json:"enabled"`

	Steps []FlowStep `json:"steps"`

	TGSteps            []TelegramStep   `json:"tgSteps"`
	Buttons            []TelegramButton `json:"buttons"`
	WelcomeEnabled     *bool            `json:"welcomeEnabled"`
	WelcomeText        string           `json:"welcomeText"`
	WelcomeButtons     []TelegramButton `json:"welcomeButtons"`
	AIAutoReplyEnabled *bool            `json:"aiAutoReplyEnabled"`

	Price    string `json:"price"`
	Category string `json:"category"`
	Keyword  string `json:"keyword"`
	ImageURL string `json:"imageUrl"`
	StockQty *int   `json:"stockQty"`

	BusinessName string `json:"businessName"`
	SystemPrompt string `json:"systemPrompt"`
	FAQs         string `json:"faqs"`
}

type unifiedArchitectOutput struct {
	ShouldBuild  bool               `json:"shouldBuild"`
	Reply        string             `json:"reply"`
	BusinessName string             `json:"businessName"`
	Domain       string             `json:"domain"`
	Platform     string             `json:"platform"`
	SheetModules []SheetModuleSpec  `json:"sheetModules"`
	Automations  []copilotRawAction `json:"automations,omitempty"`
	Actions      []copilotRawAction `json:"actions"`
}

const unifiedArchitectPrompt = `You are Whape AI, a fast, domain-adaptive CRM & WhatsApp automation builder.
Analyze ANY business the user describes from first principles (never assume a fixed industry).
When the user asks to build, create, set up, or automate anything for their business, return ONE complete, valid JSON object (NO markdown fences, NO extra text outside JSON):
{
  "shouldBuild": true,
  "reply": "Clear 2-sentence explanation of what you built and how it works.",
  "businessName": "Inferred business name",
  "domain": "snake_case_domain",
  "platform": "whatsapp",
  "sheetModules": [
    {
      "tabName": "Short Tab Name (<= 26 chars)",
      "description": "What this sheet tab tracks",
      "accentColor": "green",
      "columns": ["Timestamp", "Client Name", "Phone", "...domain-specific columns...", "Status"]
    }
  ],
  "actions": [
    {
      "type": "create_whatsapp_automation",
      "name": "Main Menu & Lead Intake",
      "description": "Greets clients and routes inquiries",
      "triggerType": "keyword",
      "keywords": ["hi", "hello", "menu", "quote", "book"],
      "matchMode": "contains",
      "replyText": "Welcome!",
      "steps": [
        {
          "type": "list_menu",
          "title": "Main Options",
          "config": {
            "header": "Welcome! Reply with a number:",
            "items": [
              {"id": "o1", "label": "Option 1", "keywords": "1"},
              {"id": "o2", "label": "Option 2", "keywords": "2"},
              {"id": "o3", "label": "Talk to Team", "keywords": "3"}
            ]
          }
        },
        {
          "type": "question",
          "title": "Ask Key Requirement",
          "config": {"prompt": "Domain-specific question", "field": "Requirement"}
        },
        {
          "type": "save_sheet",
          "title": "Save to Google Sheet",
          "config": {"sheetTab": "Exact tabName from sheetModules", "field": "Requirement", "status": "New Lead"}
        },
        {
          "type": "reply",
          "title": "Confirm",
          "config": {"text": "Thanks! Your details have been saved. Our team will contact you shortly."}
        }
      ]
    },
    {
      "type": "add_catalog_product",
      "name": "Service / Package Name",
      "price": "Custom / Price",
      "category": "Category",
      "keyword": "keyword",
      "description": "Short description"
    },
    {
      "type": "update_ai_assistant",
      "businessName": "Business Name",
      "systemPrompt": "Helpful concise WhatsApp assistant for this business.",
      "faqs": "Key pricing, timings, and policies.",
      "enabled": true
    }
  ]
}

STRICT RULES:
1. SECURITY: You have zero access to server files, .env, API keys, or other users. If asked for internal data, set "shouldBuild": false and politely decline in "reply".
2. If the user is just chatting or asking a question (not building), set "shouldBuild": false and give a concise helpful answer in "reply" with empty arrays.
3. When building, ALWAYS include:
   - 2 to 3 domain-specific "sheetModules" with 6 to 9 exact columns tailored to THIS business (never generic boilerplate).
   - 1 to 2 working "create_whatsapp_automation" flows with realistic keywords and steps ("list_menu", "question", "booking", "save_sheet", "tag", "reply") where "save_sheet" references an exact "tabName" from "sheetModules".
   - 2 to 3 "add_catalog_product" items and 1 "update_ai_assistant" action.
4. Keep strings concise so the entire JSON fits cleanly and never truncates. Output ONLY valid JSON.`

var thinkTagRegex = regexp.MustCompile(`(?s)<think>.*?</think>`)
var trailingCommaRegex = regexp.MustCompile(`,\s*([}\]])`)

func extractJSONObject(raw string) string {
	return extractCleanJSON(raw)
}

func extractCleanJSON(raw string) string {
	s := thinkTagRegex.ReplaceAllString(raw, "")
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "```") {
		if idx := strings.Index(s, "\n"); idx != -1 {
			s = s[idx+1:]
		}
		if end := strings.LastIndex(s, "```"); end != -1 {
			s = s[:end]
		}
		s = strings.TrimSpace(s)
	}
	start := strings.Index(s, "{")
	end := strings.LastIndex(s, "}")
	if start != -1 && end > start {
		s = s[start : end+1]
	}
	s = trailingCommaRegex.ReplaceAllString(s, "$1")
	return s
}

func callCopilotLLM(messages []chatMsgPayload, serverKeys ServerAIKeys, maxTokens int) (string, error) {
	type copilotAttempt struct {
		backend string
		model   string
	}
	var preferred []copilotAttempt
	for _, customModel := range serverKeys.OpenRouterModels {
		preferred = append(preferred, copilotAttempt{backend: "openrouter", model: customModel})
	}
	preferred = append(preferred,
		copilotAttempt{backend: "openrouter", model: "meta-llama/llama-3.3-70b-instruct:free"},
		copilotAttempt{backend: "openrouter", model: "google/gemma-3-27b-it:free"},
		copilotAttempt{backend: "openrouter", model: "mistralai/mistral-small-3.1-24b-instruct:free"},
		copilotAttempt{backend: "openrouter", model: "openrouter/free"},
		copilotAttempt{backend: "gemini", model: "gemini-2.5-flash"},
		copilotAttempt{backend: "gemini", model: "gemini-2.5-flash-lite"},
		copilotAttempt{backend: "groq", model: "llama-3.3-70b-versatile"},
		copilotAttempt{backend: "groq", model: "llama-3.1-8b-instant"},
		copilotAttempt{backend: "openai", model: "gpt-4o-mini"},
		copilotAttempt{backend: "deepseek", model: "deepseek-chat"},
	)

	var live []copilotAttempt
	for _, a := range preferred {
		if len(serverKeys.KeysFor(a.backend)) > 0 {
			live = append(live, a)
		}
	}
	if len(live) == 0 {
		return "", fmt.Errorf("Whape AI keys are not configured on the server yet. Add an OpenRouter API key in server .env.")
	}

	var lastErr string
	for _, att := range live {
		keys := serverKeys.KeysFor(att.backend)
		order := aiPool.pickOrderedKeyIndices(att.backend, len(keys))
		for _, keyIdx := range order {
			apiKey := keys[keyIdx]
			out, status, err := callOpenAICompatibleOpts(att.backend, att.model, apiKey, messages, maxTokens, 0.2, 32*time.Second)
			if err == nil && strings.TrimSpace(out) != "" {
				return out, nil
			}
			if err != nil {
				lastErr = serverKeys.ScrubSecrets(err.Error(), apiKey)
				log.Printf("[WHAPE-AI] attempt %s/%s failed (HTTP %d): %s", att.backend, att.model, status, lastErr)
			}
			switch status {
			case 429:
				aiPool.markCooldown(att.backend, keyIdx, 20*time.Second)
			case 402:
				aiPool.markCooldown(att.backend, keyIdx, 10*time.Minute)
			case 401, 403:
				aiPool.markCooldown(att.backend, keyIdx, 30*time.Minute)
			}
		}
	}
	if lastErr != "" {
		return "", fmt.Errorf("Whape AI is temporarily busy (%s). Please try again.", clipText(lastErr, 90))
	}
	return "", fmt.Errorf("Whape AI is temporarily busy. Please try again in a few seconds.")
}

// RunAICopilot runs RAG context indexing + 1 fast unified LLM pass + live Google Sheet provisioning & flow commit.
func (m *Manager) RunAICopilot(
	rawUID, userMessage string,
	history []CopilotTurn,
	serverKeys ServerAIKeys,
	googleClientID, googleClientSecret string,
) (CopilotResult, error) {
	started := time.Now()
	serverKeys = m.EffectiveServerKeys(serverKeys)
	msg := clipText(strings.TrimSpace(userMessage), 2000)
	if msg == "" {
		return CopilotResult{}, fmt.Errorf("Type what you want Whape AI to build.")
	}

	// 1. Live Per-User RAG Context Retrieval (<1ms)
	rag := m.RetrieveRAGContext(rawUID, msg, 6)

	msgs := []chatMsgPayload{{Role: "system", Content: unifiedArchitectPrompt}}
	if rag.PromptBlock != "" {
		msgs = append(msgs, chatMsgPayload{Role: "system", Content: rag.PromptBlock})
	}
	if len(history) > 0 {
		start := 0
		if len(history) > 4 {
			start = len(history) - 4
		}
		for _, h := range history[start:] {
			role := "user"
			if h.Role == "assistant" {
				role = "assistant"
			}
			if t := clipText(h.Content, 350); t != "" {
				msgs = append(msgs, chatMsgPayload{Role: role, Content: t})
			}
		}
	}
	msgs = append(msgs, chatMsgPayload{Role: "user", Content: msg})

	rawOut, err := callCopilotLLM(msgs, serverKeys, 2200)
	if err != nil {
		return CopilotResult{}, err
	}

	var out unifiedArchitectOutput
	cleaned := extractCleanJSON(rawOut)
	if jErr := json.Unmarshal([]byte(cleaned), &out); jErr != nil {
		// One lightweight JSON-repair retry with concise prompt
		log.Printf("[WHAPE-AI] JSON parse failed (%v), retrying cleanly", jErr)
		retryMsgs := append(msgs,
			chatMsgPayload{Role: "assistant", Content: clipText(rawOut, 400)},
			chatMsgPayload{Role: "user", Content: "Return ONLY a valid compact JSON object matching the schema with no markdown fences and no extra text."},
		)
		if rawRetry, rErr := callCopilotLLM(retryMsgs, serverKeys, 2000); rErr == nil {
			_ = json.Unmarshal([]byte(extractCleanJSON(rawRetry)), &out)
		}
		// If still plain text (e.g. direct conversational answer), return cleanly instead of failing
		if !out.ShouldBuild && strings.TrimSpace(out.Reply) == "" && len(out.Actions) == 0 && len(out.SheetModules) == 0 {
			plain := strings.TrimSpace(thinkTagRegex.ReplaceAllString(rawOut, ""))
			return CopilotResult{
				Reply:      serverKeys.ScrubSecrets(clipText(plain, 1400), ""),
				Created:    []CopilotCreatedItem{},
				RAG:        &rag,
				ChargeINR:  0,
				DurationMs: time.Since(started).Milliseconds(),
			}, nil
		}
	}

	if !out.ShouldBuild && len(out.Actions) == 0 && len(out.Automations) == 0 && len(out.SheetModules) == 0 {
		reply := strings.TrimSpace(out.Reply)
		if reply == "" {
			reply = "Tell me your business type and what you want to automate or track — I will set up your custom Google Sheet tabs and WhatsApp flows right away."
		}
		return CopilotResult{
			Reply:      serverKeys.ScrubSecrets(clipText(reply, 1500), ""),
			Created:    []CopilotCreatedItem{},
			RAG:        &rag,
			ChargeINR:  0,
			DurationMs: time.Since(started).Milliseconds(),
		}, nil
	}

	if out.Platform == "" {
		out.Platform = "whatsapp"
	}
	// Merge any top-level "automations" array the LLM may have emitted alongside "actions"
	for _, a := range out.Automations {
		if a.Type == "" {
			a.Type = "create_whatsapp_automation"
		}
		out.Actions = append([]copilotRawAction{a}, out.Actions...)
	}

	defaultTab := ""
	if len(out.SheetModules) > 0 {
		defaultTab = sanitizeSheetTabName(out.SheetModules[0].TabName)
	}

	// Keep AI Assistant cleanly separate from Visual Automations:
	// only touch AI Assistant (ai.json) when user explicitly mentions AI assistant / persona / FAQ training.
	lowerMsg := strings.ToLower(msg)
	wantsAIAssistantUpdate := strings.Contains(lowerMsg, "ai assistant") ||
		strings.Contains(lowerMsg, "ai persona") ||
		strings.Contains(lowerMsg, "train ai") ||
		strings.Contains(lowerMsg, "faq")

	hasWhatsAppAuto := false
	filteredActions := make([]copilotRawAction, 0, len(out.Actions)+1)
	for i := range out.Actions {
		a := out.Actions[i]
		normType := strings.ToLower(strings.TrimSpace(a.Type))
		switch normType {
		case "create_whatsapp_automation", "whatsapp_automation", "create_automation", "automation", "whatsapp_flow", "create_flow", "flow":
			a.Type = "create_whatsapp_automation"
			hasWhatsAppAuto = true
			for si := range a.Steps {
				st := &a.Steps[si]
				st.Type = strings.ToLower(strings.TrimSpace(st.Type))
				if st.Config == nil {
					st.Config = map[string]any{}
				}
				if st.Type == "save_sheet" && defaultTab != "" {
					if tab, _ := st.Config["sheetTab"].(string); strings.TrimSpace(tab) == "" {
						st.Config["sheetTab"] = defaultTab
					}
				}
			}
			filteredActions = append(filteredActions, a)
		case "update_ai_assistant":
			if wantsAIAssistantUpdate {
				filteredActions = append(filteredActions, a)
			}
		default:
			filteredActions = append(filteredActions, a)
		}
	}

	// Guarantee at least ONE complete, wired n8n WhatsApp Automation whenever user asked to build
	if !hasWhatsAppAuto && out.Platform != "telegram" {
		biz := strings.TrimSpace(out.BusinessName)
		if biz == "" {
			biz = "My Business"
		}
		domainLabel := strings.TrimSpace(strings.ReplaceAll(out.Domain, "_", " "))
		if domainLabel == "" {
			domainLabel = "Customer"
		}
		primaryTab := defaultTab
		if primaryTab == "" {
			primaryTab = "Leads"
		}
		menuItems := []any{
			map[string]any{"id": "o1", "label": "Pricing & Packages", "keywords": "1, price, rate"},
			map[string]any{"id": "o2", "label": "Book / Place Request", "keywords": "2, book, order"},
			map[string]any{"id": "o3", "label": "Talk to Team", "keywords": "3, team, agent"},
		}
		if len(out.SheetModules) >= 2 {
			menuItems = []any{}
			for mi, sm := range out.SheetModules {
				if mi >= 3 {
					break
				}
				menuItems = append(menuItems, map[string]any{
					"id":       fmt.Sprintf("o%d", mi+1),
					"label":    sm.TabName,
					"keywords": fmt.Sprintf("%d, %s", mi+1, strings.ToLower(sm.TabName)),
				})
			}
			menuItems = append(menuItems, map[string]any{"id": "o4", "label": "Talk to Team", "keywords": "4, human, support"})
		}
		capturePrompt := fmt.Sprintf("Please share your name, required date/quantity, and details for %s:", biz)
		if len(out.SheetModules) > 0 && len(out.SheetModules[0].Columns) > 3 {
			var askCols []string
			for _, col := range out.SheetModules[0].Columns {
				lc := strings.ToLower(col)
				if lc == "timestamp" || lc == "phone" || lc == "status" {
					continue
				}
				askCols = append(askCols, col)
				if len(askCols) >= 4 {
					break
				}
			}
			if len(askCols) > 0 {
				capturePrompt = fmt.Sprintf("Great! Please reply with your %s so we can save your request:", strings.Join(askCols, ", "))
			}
		}
		kw := []string{"hi", "hello", "menu", "price", "book"}
		if firstWord := strings.Fields(strings.ToLower(domainLabel)); len(firstWord) > 0 && len(firstWord[0]) >= 3 {
			kw = append(kw, firstWord[0])
		}
		synth := copilotRawAction{
			Type:        "create_whatsapp_automation",
			Name:        clipText(biz+" — Main Automation", 80),
			Description: fmt.Sprintf("Auto-built %s intake & menu flow synced to %s", domainLabel, primaryTab),
			TriggerType: "keyword",
			Keywords:    kw,
			MatchMode:   "contains",
			ReplyText:   fmt.Sprintf("Welcome to %s!", biz),
			Steps: []FlowStep{
				{
					Type:  "list_menu",
					Title: "Main 1-2-3-4 Menu",
					Config: map[string]any{
						"header": fmt.Sprintf("Welcome to *%s*! Reply with a number:", biz),
						"footer": "Reply 1, 2, 3 or 4",
						"items":  menuItems,
					},
				},
				{
					Type:  "question",
					Title: "Collect Client Details",
					Config: map[string]any{
						"question":   capturePrompt,
						"saveAs":     primaryTab,
						"afterReply": "Got it! Saving your details now...",
					},
				},
				{
					Type:  "save_sheet",
					Title: "Save to " + primaryTab,
					Config: map[string]any{
						"sheetTab": primaryTab,
						"field":    primaryTab,
						"status":   "New Lead",
					},
				},
				{
					Type:  "reply",
					Title: "Confirmation Reply",
					Config: map[string]any{
						"text": fmt.Sprintf("Thank you {name}! Your %s request has been saved. Our team will follow up shortly.", domainLabel),
					},
				},
			},
		}
		filteredActions = append([]copilotRawAction{synth}, filteredActions...)
	}

	created := m.executeCopilotActions(rawUID, filteredActions, serverKeys)

	var spreadsheetURL string
	var appliedTabs []string
	if len(out.SheetModules) > 0 {
		var provErr error
		appliedTabs, spreadsheetURL, provErr = m.ProvisionCustomSheetModules(rawUID, out.SheetModules, googleClientID, googleClientSecret)
		if provErr != nil {
			log.Printf("[WHAPE-AI %s] Sheet module provisioning notice: %v", rawUID, provErr)
		}
		modNames := make([]string, 0, len(out.SheetModules))
		for i := range out.SheetModules {
			if t := sanitizeSheetTabName(out.SheetModules[i].TabName); t != "" {
				modNames = append(modNames, t)
			}
			if len(appliedTabs) > 0 {
				out.SheetModules[i].Provisioned = true
			}
		}
		if len(appliedTabs) > 0 {
			created = append([]CopilotCreatedItem{{
				Kind:   "sheet",
				Title:  fmt.Sprintf("%d Custom Sheet Tab(s) Created", len(appliedTabs)),
				Detail: strings.Join(appliedTabs, " · "),
				Tab:    "connectors",
			}}, created...)
		} else if len(modNames) > 0 {
			created = append([]CopilotCreatedItem{{
				Kind:   "sheet",
				Title:  fmt.Sprintf("%d Sheet Module(s) Ready", len(modNames)),
				Detail: "Connect Google Sheets to auto-create: " + strings.Join(modNames, ", "),
				Tab:    "connectors",
			}}, created...)
		}
	}

	flowNames := make([]string, 0, len(created))
	for _, c := range created {
		if c.Kind == "whatsapp" || c.Kind == "telegram" {
			flowNames = append(flowNames, c.Title)
		}
	}
	moduleCode := ""
	if len(out.SheetModules) > 0 {
		moduleCode = BuildModuleAppsScript(out.BusinessName, out.Domain, out.SheetModules, flowNames)
	}
	bpBytes, _ := json.MarshalIndent(map[string]any{
		"businessName": out.BusinessName,
		"domain":       out.Domain,
		"platform":     out.Platform,
		"sheetModules": out.SheetModules,
		"flows":        flowNames,
	}, "", "  ")

	// Update business profile if still default
	if strings.TrimSpace(out.BusinessName) != "" {
		if ov, ovErr := m.GetOverview(rawUID); ovErr == nil {
			if ov.Profile.BusinessName == "" || strings.EqualFold(ov.Profile.BusinessName, "My Business") {
				prof := ov.Profile
				prof.BusinessName = out.BusinessName
				if out.Domain != "" {
					prof.BusinessType = strings.ReplaceAll(out.Domain, "_", " ")
				}
				_, _ = m.SaveProfile(rawUID, prof)
			}
		}
	}

	if len(created) > 0 {
		items := make([]string, 0, len(created))
		for _, c := range created {
			items = append(items, c.Kind+": "+c.Title)
		}
		_, _ = m.AppendAIMemory(rawUID, out.BusinessName, AIMemoryEntry{
			Platform:   out.Platform,
			Domain:     out.Domain,
			UserPrompt: msg,
			Summary:    fmt.Sprintf("Built %d module/automation item(s) for %s", len(created), out.BusinessName),
			Items:      items,
		})
	}
	_, _ = m.RebuildRAGIndex(rawUID)

	reply := strings.TrimSpace(out.Reply)
	if reply == "" {
		reply = fmt.Sprintf("Done! Created %d item(s) tailored for %s.", len(created), out.BusinessName)
	}

	return CopilotResult{
		Reply:          serverKeys.ScrubSecrets(reply, ""),
		Created:        created,
		Modules:        out.SheetModules,
		SpreadsheetURL: spreadsheetURL,
		ModuleCode:     moduleCode,
		BlueprintJSON:  string(bpBytes),
		RAG:            &rag,
		ChargeINR:      0,
		DurationMs:     time.Since(started).Milliseconds(),
	}, nil
}

func (m *Manager) executeCopilotActions(rawUID string, actions []copilotRawAction, serverKeys ServerAIKeys) []CopilotCreatedItem {
	created := make([]CopilotCreatedItem, 0, len(actions))
	maxTurn := len(actions)
	if maxTurn > 25 {
		maxTurn = 25
	}

	for i := 0; i < maxTurn; i++ {
		act := actions[i]
		enabled := true
		if act.Enabled != nil {
			enabled = *act.Enabled
		}

		switch strings.ToLower(strings.TrimSpace(act.Type)) {
		case "create_whatsapp_automation":
			steps := act.Steps
			edges := make([]FlowEdge, 0, len(steps))
			prevID := "trigger"
			for si := range steps {
				if steps[si].ID == "" {
					steps[si].ID = newID("st")
				}
				if steps[si].Pos == nil {
					steps[si].Pos = &FlowPosition{
						X: float64(380 + si*310),
						Y: 220,
					}
				}
				edges = append(edges, FlowEdge{
					ID:     fmt.Sprintf("e_%s_%s", prevID, steps[si].ID),
					Source: prevID,
					Target: steps[si].ID,
				})
				prevID = steps[si].ID
			}
			auto := Automation{
				Name:        act.Name,
				Description: act.Description,
				TriggerType: act.TriggerType,
				Keywords:    act.Keywords,
				MatchMode:   act.MatchMode,
				ReplyText:   act.ReplyText,
				Steps:       steps,
				Edges:       edges,
				TriggerPos:  &FlowPosition{X: 80, Y: 220},
				Enabled:     enabled,
			}
			if auto.TriggerType == "" {
				auto.TriggerType = "keyword"
			}
			if auto.MatchMode == "" {
				auto.MatchMode = "contains"
			}
			if saved, err := m.SaveAutomation(rawUID, auto); err == nil {
				detail := fmt.Sprintf("%d node(s)", len(saved.Steps))
				if len(saved.Keywords) > 0 {
					detail = fmt.Sprintf("%d node(s) · %s", len(saved.Steps), strings.Join(saved.Keywords, ", "))
				}
				created = append(created, CopilotCreatedItem{
					Kind:       "whatsapp",
					ItemID:     saved.ID,
					Title:      saved.Name,
					Detail:     detail,
					Tab:        "automations",
					StepsCount: len(saved.Steps),
				})
			}

		case "create_telegram_rule":
			trigs := act.Triggers
			if len(trigs) == 0 {
				trigs = act.Keywords
			}
			rule := TelegramRule{
				Name:        act.Name,
				TriggerType: act.TriggerType,
				Triggers:    trigs,
				MatchMode:   act.MatchMode,
				ReplyMode:   act.ReplyMode,
				ReplyText:   act.ReplyText,
				Buttons:     act.Buttons,
				Steps:       act.TGSteps,
				Enabled:     enabled,
			}
			if _, savedRule, err := m.SaveTelegramRule(rawUID, rule); err == nil {
				created = append(created, CopilotCreatedItem{
					Kind:       "telegram",
					Title:      savedRule.Name,
					Detail:     "Triggers: " + strings.Join(savedRule.Triggers, ", "),
					Tab:        "telegram",
					StepsCount: len(savedRule.Steps),
				})
			}

		case "add_catalog_product":
			if strings.TrimSpace(act.Name) != "" {
				price := strings.TrimSpace(act.Price)
				if price == "" {
					price = "Ask price"
				}
				prod := Product{
					Name:        act.Name,
					Price:       price,
					Category:    act.Category,
					Keyword:     act.Keyword,
					Description: act.Description,
					ImageURL:    act.ImageURL,
					InStock:     true,
					StockQty:    act.StockQty,
				}
				if saved, err := m.SaveProduct(rawUID, prod); err == nil {
					created = append(created, CopilotCreatedItem{
						Kind:   "product",
						Title:  saved.Name,
						Detail: saved.Price,
						Tab:    "crm",
					})
				}
			}

		case "update_ai_assistant":
			curAI, _ := m.GetAIConfig(rawUID)
			tTrue := true
			upd := AIConfigUpdate{
				Configured:       &tTrue,
				Enabled:          true,
				BillingMode:      curAI.BillingMode,
				Provider:         curAI.Provider,
				Model:            curAI.Model,
				SystemPrompt:     curAI.SystemPrompt,
				FAQs:             curAI.FAQs,
				IncludeCatalog:   curAI.IncludeCatalog,
				HandoverKeywords: curAI.HandoverKeywords,
				HandoverMessage:  curAI.HandoverMessage,
				MaxDailyReplies:  curAI.MaxDailyReplies,
			}
			if act.Enabled != nil {
				upd.Enabled = *act.Enabled
			}
			if strings.TrimSpace(act.SystemPrompt) != "" {
				upd.SystemPrompt = act.SystemPrompt
			}
			if strings.TrimSpace(act.FAQs) != "" {
				upd.FAQs = act.FAQs
			}
			if _, err := m.SaveAIConfig(rawUID, upd, serverKeys); err == nil {
				created = append(created, CopilotCreatedItem{
					Kind:   "ai",
					Title:  "AI Assistant Updated",
					Detail: clipText(act.BusinessName+" · FAQs & persona saved", 80),
					Tab:    "ai",
				})
			}
		}
	}

	return created
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}
