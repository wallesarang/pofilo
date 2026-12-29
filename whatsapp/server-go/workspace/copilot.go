package workspace

import (
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"sync"
	"time"
)

// ---------------- MULTI-AGENT RAG & MODULAR AI CRM ARCHITECT ----------------
// Zero hardcoded business domains. Reasons from first principles about ANY business
// described by the user, retrieves relevant live workspace context via per-user RAG,
// designs custom business-specific CRM modules + Google Sheet schemas, builds wired
// n8n WhatsApp/Telegram automation flows, provisions custom tabs live in Google Sheets,
// and emits inspectable runnable Module Code (Apps Script + JSON Blueprint).
//
// STRICT SECURITY BOUNDARY:
//   - Zero access to server files, .env, API keys, system internals, or other users.
//   - Strictly scoped to the authenticated JWT user ID.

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

// ---------------- SUB-AGENT SCHEMAS ----------------

type plannerOutput struct {
	ShouldBuild    bool              `json:"shouldBuild"`
	DirectReply    string            `json:"directReply"`
	BusinessName   string            `json:"businessName"`
	Domain         string            `json:"domain"`         // Dynamically inferred snake_case business domain
	Platform       string            `json:"platform"`       // "whatsapp" | "telegram" | "all"
	Collection     string            `json:"collection"`     // snake_case primary record collection
	CheckConflicts bool              `json:"checkConflicts"` // true if date/slot capacity applies
	MatchFields    []string          `json:"matchFields"`
	MaxCapacity    int               `json:"maxCapacity"`
	SheetModules   []SheetModuleSpec `json:"sheetModules"` // Unique business-specific Google Sheet tabs & tailored columns
	LogicBrief     string            `json:"logicBrief"`   // Task brief handed to Flow & Automation Builder
	MenuAIBrief    string            `json:"menuAiBrief"`  // Task brief handed to Catalog & AI Persona Builder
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

	// WhatsApp n8n steps
	Steps []FlowStep `json:"steps"`

	// Telegram multi-step logic + inline buttons
	TGSteps            []TelegramStep   `json:"tgSteps"`
	Buttons            []TelegramButton `json:"buttons"`
	WelcomeEnabled     *bool            `json:"welcomeEnabled"`
	WelcomeText        string           `json:"welcomeText"`
	WelcomeButtons     []TelegramButton `json:"welcomeButtons"`
	AIAutoReplyEnabled *bool            `json:"aiAutoReplyEnabled"`

	// Product / Service Catalog
	Price    string `json:"price"`
	Category string `json:"category"`
	Keyword  string `json:"keyword"`
	ImageURL string `json:"imageUrl"`
	StockQty *int   `json:"stockQty"`

	// AI Assistant teaching
	BusinessName string `json:"businessName"`
	SystemPrompt string `json:"systemPrompt"`
	FAQs         string `json:"faqs"`
}

type subAgentActionsOutput struct {
	Summary string             `json:"summary"`
	Actions []copilotRawAction `json:"actions"`
}

// ---------------- FIRST-PRINCIPLES PROMPTS (ZERO HARDCODED DOMAINS) ----------------

const plannerSystemPrompt = `You are the System Architect & Schema Planner for a modular WhatsApp/Telegram CRM & Automation platform.
You NEVER assume a generic template. Instead, you analyze the exact business model described by the user from first principles and design:
  1. Unique, domain-specific Google Sheet CRM modules ("sheetModules") with exact columns tailored to THAT specific business's real operations (leads, intake fields, orders/events/jobs, pricing/quotes, delivery/scheduling, payments, media/images, and status tracking).
  2. Complete automation blueprints ("logicBrief") describing the exact multi-step customer conversation flows, menus, questions, and Google Sheet sync mappings.
  3. Service/product catalog and AI assistant instructions ("menuAiBrief").

SECURITY RULE:
You have ZERO access to server files, .env, API keys, source code, or other users. If asked for internal/server data or secrets, set "shouldBuild": false and politely refuse in "directReply".

ALWAYS return ONLY a single valid JSON object (no markdown fences):
{
  "shouldBuild": true,
  "directReply": "",
  "businessName": "Inferred or user-given business name",
  "domain": "inferred_snake_case_domain",
  "platform": "whatsapp" | "telegram" | "all",
  "collection": "primary_snake_case_collection",
  "checkConflicts": false,
  "matchFields": ["date", "slot"],
  "maxCapacity": 1,
  "sheetModules": [
    {
      "tabName": "Short Clean Tab Name (<= 28 chars)",
      "description": "What this module tracks for the business",
      "accentColor": "green" | "blue" | "amber" | "violet" | "teal" | "rose",
      "columns": ["Timestamp", "Client Name", "Phone", "...domain-specific columns...", "Status"]
    }
  ],
  "logicBrief": "Step-by-step specification of the exact WhatsApp/Telegram automations, trigger keywords, 1-2-3-4 numbered menus, customer intake questions, and which sheetModules tab each flow writes to.",
  "menuAiBrief": "Specification of catalog items/packages/services with realistic pricing structure, plus AI receptionist instructions & FAQs tailored to this exact business."
}

RULES:
- Default "platform" to "whatsapp" unless the user explicitly asks for Telegram or both ("all").
- ALWAYS design 2 to 4 distinct, business-specific "sheetModules" with 6 to 10 concrete, practical columns each — derived strictly from the user's business domain (never generic placeholder columns).
- Always include Timestamp, Client Name, Phone, and Status in each sheetModule, plus the unique operational columns that business actually needs (for example: quantities, dates, specifications, preferences, location/address, quote/amount, advance/payment status, reference image URL, lead temperature/stage, etc.).
- Check the retrieved RAG workspace context so you reuse or extend existing modules/flows instead of duplicating them.
- If the user is only asking a general question (not asking to build/design anything), set "shouldBuild": false and put a helpful answer in "directReply".`

const flowLogicAgentPrompt = `You are the Automation & Flow Builder Sub-Agent.
Given the Architect's domain blueprint, sheetModules, and workspace RAG context, you generate COMPLETE, PRODUCTION-READY, MULTI-STEP AUTOMATIONS tailored to that exact business.

Return ONLY a single valid JSON object (no markdown fences):
{
  "summary": "1-sentence summary of the automation modules built",
  "actions": [ ... ]
}

AVAILABLE ACTIONS:

1. WhatsApp Multi-Step n8n Automation ("create_whatsapp_automation" — primary when platform is "whatsapp" or "all"):
{
  "type": "create_whatsapp_automation",
  "name": "Descriptive Flow Name",
  "description": "What this module automates",
  "triggerType": "keyword",
  "keywords": ["relevant", "trigger", "words"],
  "matchMode": "contains",
  "replyText": "Friendly opening message for this business flow",
  "steps": [
    {
      "type": "list_menu",
      "title": "Main Service Menu",
      "config": {
        "header": "Welcome! Reply with a number:",
        "items": ["1. Option One", "2. Option Two", "3. Option Three", "4. Talk to Team"]
      }
    },
    {
      "type": "question",
      "title": "Capture Key Requirement",
      "config": {
        "prompt": "Domain-specific question for the customer",
        "field": "Exact Column/Field Name"
      }
    },
    {
      "type": "save_sheet",
      "title": "Save to Custom Google Sheet Tab",
      "config": {
        "sheetTab": "Exact tabName from planner sheetModules",
        "field": "Primary Field Summary",
        "status": "New Lead"
      }
    },
    {
      "type": "tag",
      "title": "Tag Contact",
      "config": { "tag": "Qualified Lead" }
    },
    {
      "type": "reply",
      "title": "Confirmation Message",
      "config": { "text": "Thank you! Our team has recorded your request and will share details shortly." }
    }
  ]
}
Supported WhatsApp step types: "reply", "list_menu", "question", "booking", "save_sheet", "tag", "notify_team", "delay", "ai_reply".
Build 2 to 3 modular WhatsApp automations covering the business's main workflows (e.g., Main 1-2-3-4 Entry Menu + Lead Qualification Flow, Order/Booking/Quote Intake Flow writing to the exact sheetTab, and Quick Pricing/Info Auto-Reply).

2. Telegram Multi-Step Logic Rule (ONLY when platform is "telegram" or "all"):
{
  "type": "create_telegram_rule",
  "name": "Primary Intake Flow",
  "triggerType": "command",
  "triggers": ["/start_flow", "book", "order"],
  "matchMode": "contains",
  "replyMode": "flow",
  "tgSteps": [
    { "type": "ask", "title": "Ask Name", "field": "customer_name", "prompt": "What is your full name?", "validation": "text" },
    { "type": "ask", "title": "Ask Phone", "field": "phone", "prompt": "Share your phone number:", "validation": "phone" },
    { "type": "save_record", "title": "Save Record", "collection": "primary_collection", "confirmMessage": "Saved! Reference: {{booking_id}}" }
  ]
}`

const menuAIAgentPrompt = `You are the Catalog & AI Assistant Sub-Agent.
Given the Architect's blueprint for the user's specific business, you create:
1. 3 to 5 realistic domain-specific services/packages/products ("add_catalog_product") with clear pricing format, category, trigger keyword, and concise description.
2. "update_ai_assistant" with rich business instructions & FAQs grounded in the business's actual workflow and modules so the AI assistant can answer any customer inquiry accurately.
3. ONLY if platform is "telegram" or "all", also include "update_telegram_welcome".

Return ONLY a single valid JSON object (no markdown fences):
{
  "summary": "1-sentence summary of catalog & AI assistant setup",
  "actions": [
    {
      "type": "add_catalog_product",
      "name": "Domain Package / Service Name",
      "price": "Custom / ₹...",
      "category": "Category",
      "keyword": "keyword",
      "description": "Concise offering details"
    },
    {
      "type": "update_ai_assistant",
      "businessName": "Business Name",
      "systemPrompt": "You are the helpful WhatsApp assistant for this business...",
      "faqs": "Clear business FAQs, policies, packages, and how customers submit requests.",
      "enabled": true
    }
  ]
}`

// ---------------- LLM FAILOVER CALLER ----------------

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
		copilotAttempt{backend: "openrouter", model: "openrouter/free"},
		copilotAttempt{backend: "openrouter", model: "meta-llama/llama-3.3-70b-instruct:free"},
		copilotAttempt{backend: "openrouter", model: "google/gemma-3-27b-it:free"},
		copilotAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-super-vl:free"},
		copilotAttempt{backend: "openrouter", model: "nvidia/nemotron-3.5-lightning:free"},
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
		return "", fmt.Errorf("AI Builder keys are not configured on the server yet. Add your OpenRouter, Gemini, or Groq API key on the server.")
	}

	var lastErr string
	for _, att := range live {
		keys := serverKeys.KeysFor(att.backend)
		order := aiPool.pickOrderedKeyIndices(att.backend, len(keys))
		for _, keyIdx := range order {
			apiKey := keys[keyIdx]
			out, status, err := callOpenAICompatibleOpts(att.backend, att.model, apiKey, messages, maxTokens, 0.25, 35*time.Second)
			if err == nil && strings.TrimSpace(out) != "" {
				return out, nil
			}
			if err != nil {
				lastErr = serverKeys.ScrubSecrets(err.Error(), apiKey)
				log.Printf("[COPILOT] attempt %s/%s failed (HTTP %d): %s", att.backend, att.model, status, lastErr)
			}
			switch status {
			case 429:
				aiPool.markCooldown(att.backend, keyIdx, 30*time.Second)
			case 402:
				aiPool.markCooldown(att.backend, keyIdx, 10*time.Minute)
			case 401, 403:
				aiPool.markCooldown(att.backend, keyIdx, 30*time.Minute)
			}
		}
	}
	if lastErr != "" {
		return "", fmt.Errorf("AI Builder busy (%s). Please retry in a moment.", clipText(lastErr, 90))
	}
	return "", fmt.Errorf("AI Builder is temporarily busy. Please try again in a few seconds.")
}

func extractJSONObject(raw string) string {
	s := strings.TrimSpace(raw)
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
		return s[start : end+1]
	}
	return s
}

// ---------------- QA VALIDATOR SUB-AGENT (Deterministic Self-Healing) ----------------

func validateAndHealActions(actions []copilotRawAction, plan plannerOutput) ([]copilotRawAction, string) {
	col := SanitizeCollectionName(plan.Collection)
	defaultSheetTab := ""
	if len(plan.SheetModules) > 0 {
		defaultSheetTab = sanitizeSheetTabName(plan.SheetModules[0].TabName)
	}
	healedCount := 0
	for i := range actions {
		a := &actions[i]
		if strings.EqualFold(a.Type, "create_whatsapp_automation") {
			if a.TriggerType == "" {
				a.TriggerType = "keyword"
			}
			if a.MatchMode == "" {
				a.MatchMode = "contains"
			}
			for si := range a.Steps {
				st := &a.Steps[si]
				if st.ID == "" {
					st.ID = newID("st")
				}
				st.Type = strings.ToLower(strings.TrimSpace(st.Type))
				if st.Config == nil {
					st.Config = map[string]any{}
				}
				if st.Type == "save_sheet" && defaultSheetTab != "" {
					if tab, _ := st.Config["sheetTab"].(string); strings.TrimSpace(tab) == "" {
						st.Config["sheetTab"] = defaultSheetTab
						healedCount++
					}
				}
			}
		}
		if strings.EqualFold(a.Type, "create_telegram_rule") && len(a.TGSteps) > 0 {
			a.ReplyMode = "flow"
			seenFields := map[string]bool{}
			hasCheck := false
			hasSave := false
			for si := range a.TGSteps {
				st := &a.TGSteps[si]
				if st.ID == "" {
					st.ID = newID("tgs")
				}
				st.Type = strings.ToLower(strings.TrimSpace(st.Type))
				switch st.Type {
				case "ask", "question":
					st.Type = "ask"
					if st.Field == "" {
						st.Field = fmt.Sprintf("field_%d", si+1)
						healedCount++
					}
					seenFields[st.Field] = true
				case "check_availability":
					hasCheck = true
					if st.Collection == "" {
						st.Collection = col
						healedCount++
					} else {
						st.Collection = SanitizeCollectionName(st.Collection)
					}
					if st.MaxCapacity <= 0 {
						st.MaxCapacity = plan.MaxCapacity
						if st.MaxCapacity <= 0 {
							st.MaxCapacity = 1
						}
					}
					if len(st.MatchFields) == 0 && len(plan.MatchFields) > 0 {
						st.MatchFields = plan.MatchFields
						healedCount++
					}
					if st.RetryStepField == "" && len(st.MatchFields) > 0 {
						st.RetryStepField = st.MatchFields[len(st.MatchFields)-1]
						healedCount++
					}
				case "save_record":
					hasSave = true
					if st.Collection == "" {
						st.Collection = col
						healedCount++
					} else {
						st.Collection = SanitizeCollectionName(st.Collection)
					}
					if strings.TrimSpace(st.ConfirmMessage) == "" {
						st.ConfirmMessage = "Confirmed! Your reference ID is {{booking_id}}."
						healedCount++
					}
				case "lookup_records":
					if st.Collection == "" {
						st.Collection = col
						healedCount++
					} else {
						st.Collection = SanitizeCollectionName(st.Collection)
					}
				}
			}
			if plan.CheckConflicts && hasSave && !hasCheck && len(plan.MatchFields) > 0 {
				allPresent := true
				for _, mf := range plan.MatchFields {
					if !seenFields[mf] {
						allPresent = false
						break
					}
				}
				if allPresent {
					for si := range a.TGSteps {
						if a.TGSteps[si].Type == "save_record" {
							capVal := plan.MaxCapacity
							if capVal <= 0 {
								capVal = 1
							}
							chk := TelegramStep{
								ID:             newID("tgs"),
								Type:           "check_availability",
								Title:          "Check Availability",
								Collection:     col,
								MatchFields:    plan.MatchFields,
								MaxCapacity:    capVal,
								RetryStepField: plan.MatchFields[len(plan.MatchFields)-1],
								TakenMessage:   "Sorry! That date/slot is already booked. Please choose another available slot:",
							}
							a.TGSteps = append(a.TGSteps[:si], append([]TelegramStep{chk}, a.TGSteps[si:]...)...)
							healedCount++
							break
						}
					}
				}
			}
		}
	}
	note := fmt.Sprintf("Validated %d module action(s)", len(actions))
	if healedCount > 0 {
		note += fmt.Sprintf(" (auto-wired %d schema link(s))", healedCount)
	}
	return actions, note
}

// ---------------- ORCHESTRATOR ENTRYPOINT ----------------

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
		return CopilotResult{}, fmt.Errorf("Please describe your business or automation module.")
	}

	// -------- STAGE 0: RAG CONTEXT INDEXER & RETRIEVER --------
	rag := m.RetrieveRAGContext(rawUID, msg, 8)
	traces := []CopilotAgentTrace{
		{
			Agent:  "RAG Context Indexer",
			Status: "done",
			Detail: fmt.Sprintf("Indexed %d workspace doc(s) · retrieved %d relevant chunk(s)", rag.IndexedCount, rag.MatchedCount),
		},
	}

	// -------- STAGE 1: FIRST-PRINCIPLES MODULE & SCHEMA ARCHITECT --------
	plannerMsgs := []chatMsgPayload{{Role: "system", Content: plannerSystemPrompt}}
	if rag.PromptBlock != "" {
		plannerMsgs = append(plannerMsgs, chatMsgPayload{Role: "system", Content: rag.PromptBlock})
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
			if t := clipText(h.Content, 400); t != "" {
				plannerMsgs = append(plannerMsgs, chatMsgPayload{Role: role, Content: t})
			}
		}
	}
	plannerMsgs = append(plannerMsgs, chatMsgPayload{Role: "user", Content: msg})

	rawPlan, err := callCopilotLLM(plannerMsgs, serverKeys, 1100)
	if err != nil {
		return CopilotResult{}, err
	}

	var plan plannerOutput
	if err := json.Unmarshal([]byte(extractJSONObject(rawPlan)), &plan); err != nil {
		return CopilotResult{
			Reply:      serverKeys.ScrubSecrets(clipText(rawPlan, 1500), ""),
			Agents:     traces,
			Created:    []CopilotCreatedItem{},
			RAG:        &rag,
			ChargeINR:  0,
			DurationMs: time.Since(started).Milliseconds(),
		}, nil
	}

	if !plan.ShouldBuild {
		reply := strings.TrimSpace(plan.DirectReply)
		if reply == "" {
			reply = "Tell me about your business and what you want to track or automate — I will design custom Google Sheet columns, CRM modules, and WhatsApp automation flows tailored specifically to your business."
		}
		return CopilotResult{
			Reply:      serverKeys.ScrubSecrets(clipText(reply, 1500), ""),
			Agents:     append(traces, CopilotAgentTrace{Agent: "Module Architect", Status: "done", Detail: "Answered directly"}),
			Created:    []CopilotCreatedItem{},
			RAG:        &rag,
			ChargeINR:  0,
			DurationMs: time.Since(started).Milliseconds(),
		}, nil
	}

	plan.Collection = SanitizeCollectionName(plan.Collection)
	if plan.Platform == "" {
		plan.Platform = "whatsapp"
	}
	planJSON, _ := json.Marshal(plan)

	modNames := make([]string, 0, len(plan.SheetModules))
	for _, sm := range plan.SheetModules {
		if t := sanitizeSheetTabName(sm.TabName); t != "" {
			modNames = append(modNames, t)
		}
	}
	archDetail := fmt.Sprintf("Designed %s (%s)", strings.ReplaceAll(plan.Domain, "_", " "), plan.Platform)
	if len(modNames) > 0 {
		archDetail += " · Sheet modules: " + strings.Join(modNames, ", ")
	}
	traces = append(traces, CopilotAgentTrace{
		Agent:  "Module Architect",
		Status: "done",
		Detail: archDetail,
	})

	// -------- STAGE 2A & 2B: PARALLEL EXECUTION (Flows + Catalog/AI) --------
	var wg sync.WaitGroup
	var logicOut subAgentActionsOutput
	var menuOut subAgentActionsOutput
	var logicErr, menuErr error

	wg.Add(2)
	go func() {
		defer wg.Done()
		prompt := fmt.Sprintf("USER REQUEST: %s\n\n%s\nARCHITECT BLUEPRINT:\n%s\n\nBuild complete, modular automations for platform '%s'. Map save_sheet steps to the exact sheetModules tabName values designed by the Architect.", msg, rag.PromptBlock, string(planJSON), plan.Platform)
		raw, err := callCopilotLLM([]chatMsgPayload{
			{Role: "system", Content: flowLogicAgentPrompt},
			{Role: "user", Content: prompt},
		}, serverKeys, 2400)
		if err != nil {
			logicErr = err
			return
		}
		if err := json.Unmarshal([]byte(extractJSONObject(raw)), &logicOut); err != nil {
			logicErr = err
		}
	}()

	go func() {
		defer wg.Done()
		prompt := fmt.Sprintf("USER REQUEST: %s\n\nARCHITECT BLUEPRINT:\n%s\n\nBuild realistic domain-specific catalog offerings and train the AI Assistant persona/FAQs.", msg, string(planJSON))
		raw, err := callCopilotLLM([]chatMsgPayload{
			{Role: "system", Content: menuAIAgentPrompt},
			{Role: "user", Content: prompt},
		}, serverKeys, 1600)
		if err != nil {
			menuErr = err
			return
		}
		if err := json.Unmarshal([]byte(extractJSONObject(raw)), &menuOut); err != nil {
			menuErr = err
		}
	}()

	wg.Wait()

	if logicErr == nil && len(logicOut.Actions) > 0 {
		sum := clipText(logicOut.Summary, 110)
		if sum == "" {
			sum = fmt.Sprintf("Built %d modular automation flow(s)", len(logicOut.Actions))
		}
		traces = append(traces, CopilotAgentTrace{Agent: "Automation Builder", Status: "done", Detail: sum})
	}
	if menuErr == nil && len(menuOut.Actions) > 0 {
		sum := clipText(menuOut.Summary, 110)
		if sum == "" {
			sum = fmt.Sprintf("Configured %d catalog & AI persona item(s)", len(menuOut.Actions))
		}
		traces = append(traces, CopilotAgentTrace{Agent: "Catalog & AI Agent", Status: "done", Detail: sum})
	}

	allActions := append([]copilotRawAction{}, logicOut.Actions...)
	allActions = append(allActions, menuOut.Actions...)
	if len(allActions) == 0 && len(plan.SheetModules) == 0 {
		return CopilotResult{}, fmt.Errorf("AI Architect could not generate valid modules this time. Please retry with a little more detail.")
	}

	// -------- STAGE 3: VALIDATE, COMMIT FLOWS & PROVISION LIVE GOOGLE SHEET MODULES --------
	allActions, qaNote := validateAndHealActions(allActions, plan)
	created := m.executeCopilotActions(rawUID, allActions, serverKeys)

	// Provision custom business-specific tabs & columns directly in Google Sheets!
	var spreadsheetURL string
	var appliedTabs []string
	if len(plan.SheetModules) > 0 {
		var provErr error
		appliedTabs, spreadsheetURL, provErr = m.ProvisionCustomSheetModules(rawUID, plan.SheetModules, googleClientID, googleClientSecret)
		if provErr != nil {
			log.Printf("[COPILOT %s] Sheet module provisioning notice: %v", rawUID, provErr)
		}
		if len(appliedTabs) > 0 {
			for i := range plan.SheetModules {
				plan.SheetModules[i].Provisioned = true
			}
			traces = append(traces, CopilotAgentTrace{
				Agent:  "Google Sheets Provisioner",
				Status: "done",
				Detail: fmt.Sprintf("Created %d custom business tab(s) live in Google Sheets: %s", len(appliedTabs), strings.Join(appliedTabs, ", ")),
			})
			created = append([]CopilotCreatedItem{{
				Kind:   "sheet",
				Title:  fmt.Sprintf("%d Custom Google Sheet Module(s)", len(appliedTabs)),
				Detail: strings.Join(appliedTabs, " · "),
				Tab:    "connectors",
			}}, created...)
		} else {
			traces = append(traces, CopilotAgentTrace{
				Agent:  "Google Sheets Provisioner",
				Status: "done",
				Detail: fmt.Sprintf("Saved %d custom sheet schema(s) — auto-creates tabs when Google Sheets is connected", len(plan.SheetModules)),
			})
			created = append([]CopilotCreatedItem{{
				Kind:   "sheet",
				Title:  fmt.Sprintf("%d Sheet Schema(s) Ready", len(plan.SheetModules)),
				Detail: "Connect Google Sheets to auto-create: " + strings.Join(modNames, ", "),
				Tab:    "connectors",
			}}, created...)
		}
	}
	traces = append(traces, CopilotAgentTrace{Agent: "Module Validator", Status: "done", Detail: qaNote})

	// Generate clean inspectable runnable Module Code (Apps Script + JSON Blueprint)
	flowNames := make([]string, 0, len(created))
	for _, c := range created {
		if c.Kind == "whatsapp" || c.Kind == "telegram" {
			flowNames = append(flowNames, c.Title)
		}
	}
	moduleCode := ""
	if len(plan.SheetModules) > 0 {
		moduleCode = BuildModuleAppsScript(plan.BusinessName, plan.Domain, plan.SheetModules, flowNames)
	}
	bpObj := map[string]any{
		"businessName": plan.BusinessName,
		"domain":       plan.Domain,
		"platform":     plan.Platform,
		"sheetModules": plan.SheetModules,
		"flows":        flowNames,
	}
	bpBytes, _ := json.MarshalIndent(bpObj, "", "  ")

	// Update workspace business profile if still generic default
	if strings.TrimSpace(plan.BusinessName) != "" {
		if ov, ovErr := m.GetOverview(rawUID); ovErr == nil {
			if ov.Profile.BusinessName == "" || strings.EqualFold(ov.Profile.BusinessName, "My Business") {
				prof := ov.Profile
				prof.BusinessName = plan.BusinessName
				if plan.Domain != "" {
					prof.BusinessType = strings.ReplaceAll(plan.Domain, "_", " ")
				}
				_, _ = m.SaveProfile(rawUID, prof)
			}
		}
	}

	// Persist build memory & immediately refresh per-user RAG index for next turn!
	if len(created) > 0 {
		itemSummaries := make([]string, 0, len(created))
		for _, c := range created {
			if c.StepsCount > 0 {
				itemSummaries = append(itemSummaries, fmt.Sprintf("%s: %s (%d steps)", c.Kind, c.Title, c.StepsCount))
			} else {
				itemSummaries = append(itemSummaries, fmt.Sprintf("%s: %s", c.Kind, c.Title))
			}
		}
		bizSum := strings.TrimSpace(plan.BusinessName)
		if bizSum != "" && plan.Domain != "" {
			bizSum = fmt.Sprintf("%s (%s)", bizSum, strings.ReplaceAll(plan.Domain, "_", " "))
		}
		_, _ = m.AppendAIMemory(rawUID, bizSum, AIMemoryEntry{
			Platform:   plan.Platform,
			Domain:     plan.Domain,
			Collection: plan.Collection,
			UserPrompt: msg,
			Summary:    fmt.Sprintf("Designed %d custom module(s) & %d automation item(s) for %s", len(plan.SheetModules), len(created), strings.ReplaceAll(plan.Domain, "_", " ")),
			Items:      itemSummaries,
		})
	}
	_, _ = m.RebuildRAGIndex(rawUID)

	bizTitle := strings.TrimSpace(plan.BusinessName)
	if bizTitle == "" {
		bizTitle = strings.ReplaceAll(plan.Domain, "_", " ")
	}
	sheetNote := "Connect Google Sheets once to auto-create these exact custom tabs."
	if len(appliedTabs) > 0 {
		sheetNote = fmt.Sprintf("Created %d custom tab(s) live inside your Google Sheet (%s).", len(appliedTabs), strings.Join(appliedTabs, ", "))
	}
	reply := fmt.Sprintf("Built your custom **%s** CRM & automation modules (%d item(s) created). %s You can inspect the generated Module Code below or open any flow directly in the canvas.",
		bizTitle,
		len(created),
		sheetNote,
	)

	return CopilotResult{
		Reply:          serverKeys.ScrubSecrets(reply, ""),
		Agents:         traces,
		Created:        created,
		Modules:        plan.SheetModules,
		SpreadsheetURL: spreadsheetURL,
		ModuleCode:     moduleCode,
		BlueprintJSON:  string(bpBytes),
		RAG:            &rag,
		ChargeINR:      0, // Free AI CRM & Module Builder!
		DurationMs:     time.Since(started).Milliseconds(),
	}, nil
}

func (m *Manager) executeCopilotActions(rawUID string, actions []copilotRawAction, serverKeys ServerAIKeys) []CopilotCreatedItem {
	created := make([]CopilotCreatedItem, 0, len(actions))
	maxTurn := len(actions)
	if maxTurn > 30 {
		maxTurn = 30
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
				detail := fmt.Sprintf("%d n8n node(s)", len(saved.Steps))
				if len(saved.Keywords) > 0 {
					detail = fmt.Sprintf("%d node(s) · %s", len(saved.Steps), strings.Join(saved.Keywords, ", "))
				}
				created = append(created, CopilotCreatedItem{
					Kind:       "whatsapp",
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
				colName := ""
				for _, st := range savedRule.Steps {
					if st.Collection != "" {
						colName = st.Collection
						break
					}
				}
				detail := "Triggers: " + strings.Join(savedRule.Triggers, ", ")
				if len(savedRule.Steps) > 0 {
					detail = fmt.Sprintf("%d-step logic flow · %s", len(savedRule.Steps), detail)
				}
				created = append(created, CopilotCreatedItem{
					Kind:       "telegram",
					Title:      savedRule.Name,
					Detail:     detail,
					Tab:        "telegram",
					StepsCount: len(savedRule.Steps),
					Collection: colName,
				})
			}

		case "update_telegram_welcome":
			curTG, _ := m.GetTelegram(rawUID)
			wEn := curTG.WelcomeEnabled
			if act.WelcomeEnabled != nil {
				wEn = *act.WelcomeEnabled
			}
			wTxt := curTG.WelcomeText
			if strings.TrimSpace(act.WelcomeText) != "" {
				wTxt = act.WelcomeText
			}
			wBtns := curTG.WelcomeButtons
			if len(act.WelcomeButtons) > 0 {
				wBtns = act.WelcomeButtons
			}
			aiEn := curTG.AIAutoReplyEnabled
			if act.AIAutoReplyEnabled != nil {
				aiEn = *act.AIAutoReplyEnabled
			}
			if _, err := m.SaveTelegramSettings(rawUID, wEn, wTxt, wBtns, aiEn); err == nil {
				created = append(created, CopilotCreatedItem{
					Kind:   "telegram",
					Title:  "Telegram /start Menu & AI",
					Detail: fmt.Sprintf("%d button(s) · AI Auto-Reply ON", len(wBtns)),
					Tab:    "telegram",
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
				if strings.TrimSpace(act.BusinessName) != "" {
					ov, _ := m.GetOverview(rawUID)
					prof := ov.Profile
					prof.BusinessName = act.BusinessName
					_, _ = m.SaveProfile(rawUID, prof)
				}
				created = append(created, CopilotCreatedItem{
					Kind:   "ai",
					Title:  "AI Receptionist Trained",
					Detail: clipText(act.BusinessName+" · FAQs & instructions saved", 80),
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
