package workspace

import (
	"fmt"
	"math"
	"path/filepath"
	"sort"
	"strings"
	"time"
	"unicode"
)

// ---------------- PER-USER SYSTEM CONTEXT & RAG INDEXER ----------------
// Zero external vector DB required: indexes the user's workspace (business profile,
// dynamic Google Sheet modules & columns, WhatsApp n8n flows, catalog, and AI memory)
// into workspaces/<uid>/rag_index.json and retrieves top-K relevant context chunks
// using lightweight BM25-style TF-IDF scoring.

type SheetModuleSpec struct {
	TabName     string   `json:"tabName"`
	Description string   `json:"description,omitempty"`
	Columns     []string `json:"columns"`
	AccentColor string   `json:"accentColor,omitempty"` // "green" | "blue" | "amber" | "violet" | "rose" | "teal"
	Provisioned bool     `json:"provisioned,omitempty"`
}

type RAGDocument struct {
	ID       string   `json:"id"`
	Kind     string   `json:"kind"` // "profile" | "sheet_module" | "automation" | "product" | "memory" | "telegram"
	Title    string   `json:"title"`
	Content  string   `json:"content"`
	Tokens   []string `json:"tokens"`
	UpdatedAt string  `json:"updatedAt"`
}

type RAGIndex struct {
	Documents []RAGDocument `json:"documents"`
	UpdatedAt string        `json:"updatedAt"`
}

type RAGRetrieval struct {
	IndexedCount int      `json:"indexedCount"`
	MatchedCount int      `json:"matchedCount"`
	TopSources   []string `json:"topSources"`
	PromptBlock  string   `json:"-"`
}

var ragStopwords = map[string]bool{
	"a": true, "an": true, "the": true, "and": true, "or": true, "but": true,
	"in": true, "on": true, "at": true, "to": true, "for": true, "of": true,
	"with": true, "by": true, "from": true, "is": true, "are": true, "was": true,
	"be": true, "been": true, "have": true, "has": true, "had": true, "do": true,
	"does": true, "did": true, "i": true, "my": true, "me": true, "we": true,
	"our": true, "you": true, "your": true, "it": true, "its": true, "this": true,
	"that": true, "just": true, "want": true, "need": true, "like": true, "can": true,
	"make": true, "create": true, "build": true, "please": true, "any": true, "all": true,
}

func tokenizeRAG(text string) []string {
	var out []string
	var cur strings.Builder
	flush := func() {
		if cur.Len() == 0 {
			return
		}
		tok := cur.String()
		cur.Reset()
		if len(tok) < 2 || ragStopwords[tok] {
			return
		}
		// Lightweight plural normalization so "bookings" matches "booking"
		if len(tok) > 4 && strings.HasSuffix(tok, "ies") {
			tok = tok[:len(tok)-3] + "y"
		} else if len(tok) > 3 && strings.HasSuffix(tok, "s") && !strings.HasSuffix(tok, "ss") {
			tok = tok[:len(tok)-1]
		}
		out = append(out, tok)
	}
	for _, r := range strings.ToLower(text) {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			cur.WriteRune(r)
		} else {
			flush()
		}
	}
	flush()
	return out
}

// RebuildRAGIndex indexes the user's live workspace state (zero secrets, zero customer PII)
// into workspaces/<uid>/rag_index.json for fast retrieval during AI Builder turns.
func (m *Manager) RebuildRAGIndex(rawUID string) (RAGIndex, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return RAGIndex{}, err
	}
	now := time.Now().UTC().Format(time.RFC3339)
	docs := make([]RAGDocument, 0, 32)

	addDoc := func(id, kind, title, content string) {
		c := clipText(strings.TrimSpace(content), 900)
		if c == "" {
			return
		}
		docs = append(docs, RAGDocument{
			ID:        id,
			Kind:      kind,
			Title:     clipText(strings.TrimSpace(title), 120),
			Content:   c,
			Tokens:    tokenizeRAG(title + " " + c),
			UpdatedAt: now,
		})
	}

	// 1. Business Profile & BUSINESS.md Model File
	ov, _ := m.GetOverview(uid)
	if ov.Profile.BusinessName != "" || ov.Profile.BusinessType != "" {
		addDoc("profile", "profile", "Business Profile",
			fmt.Sprintf("Business Name: %s | Business Type: %s",
				ov.Profile.BusinessName, ov.Profile.BusinessType))
	}
	if strings.TrimSpace(ov.BusinessReadme) != "" {
		addDoc("business_readme", "business_model", "Business Model File (BUSINESS.md)", ov.BusinessReadme)
	}

	// 2. Google Sheets Schema & Custom Business Modules
	if conn, cErr := m.GetConnectors(uid); cErr == nil {
		gsStatus := "not connected"
		if conn.GoogleSheet.GoogleConnected && conn.GoogleSheet.SpreadsheetID != "" {
			gsStatus = "connected (" + conn.GoogleSheet.SheetName + ")"
		} else if conn.GoogleSheet.GoogleConnected {
			gsStatus = "google linked, sheet pending"
		}
		addDoc("gs_status", "sheet_module", "Google Sheets Database Status",
			fmt.Sprintf("Google Sheets status: %s. Default tabs: Summary, Bookings, Customer Answers, Leads, Automations & Media.", gsStatus))
		for i, mod := range conn.GoogleSheet.CustomModules {
			addDoc(fmt.Sprintf("sheet_mod_%d", i), "sheet_module", "Sheet Module: "+mod.TabName,
				fmt.Sprintf("Tab: %s | Purpose: %s | Columns: %s | Provisioned: %v",
					mod.TabName, mod.Description, strings.Join(mod.Columns, ", "), mod.Provisioned))
		}
	}

	// 3. WhatsApp Automations & Nodes
	if autos, aErr := m.ListAutomations(uid); aErr == nil {
		for i, a := range autos {
			if i >= 25 {
				break
			}
			stepDescs := make([]string, 0, len(a.Steps))
			for _, st := range a.Steps {
				stepDescs = append(stepDescs, fmt.Sprintf("%s(%s)", st.Type, st.Title))
			}
			addDoc("wa_"+a.ID, "automation", "WhatsApp Flow: "+a.Name,
				fmt.Sprintf("Trigger: %s [%s] | Steps: %s | Reply: %s",
					a.TriggerType, strings.Join(a.Keywords, ", "), strings.Join(stepDescs, " -> "), clipText(a.ReplyText, 140)))
		}
	}

	// 4. Product / Service Catalog
	if len(ov.CRM.Products) > 0 {
		var prodBuf strings.Builder
		for i, p := range ov.CRM.Products {
			if i >= 25 {
				break
			}
			prodBuf.WriteString(fmt.Sprintf("- %s (%s): %s\n", p.Name, p.Price, clipText(p.Description, 80)))
		}
		addDoc("catalog", "product", "Product & Service Catalog", prodBuf.String())
	}

	// 5. Telegram Rules (summary only)
	if tg, tgErr := m.GetTelegram(uid); tgErr == nil && len(tg.Rules) > 0 {
		for i, r := range tg.Rules {
			if i >= 10 {
				break
			}
			addDoc("tg_"+r.ID, "telegram", "Telegram Flow: "+r.Name,
				fmt.Sprintf("Triggers: %s | Mode: %s | Steps: %d", strings.Join(r.Triggers, ", "), r.ReplyMode, len(r.Steps)))
		}
	}

	// 6. Recent AI Builder Memory
	if mem, mErr := m.GetAIMemory(uid); mErr == nil {
		for i, e := range mem.Entries {
			if i >= 12 {
				break
			}
			addDoc("mem_"+e.ID, "memory", "Previous Build: "+clipText(e.UserPrompt, 60),
				fmt.Sprintf("Domain: %s | Platform: %s | Summary: %s | Items: %s",
					e.Domain, e.Platform, e.Summary, strings.Join(e.Items, "; ")))
		}
	}

	idx := RAGIndex{
		Documents: docs,
		UpdatedAt: now,
	}
	l := m.userLock(uid)
	l.Lock()
	_ = writeJSONAtomic(filepath.Join(dir, "rag_index.json"), idx)
	l.Unlock()
	return idx, nil
}

// RetrieveRAGContext rebuilds the lightweight index and scores chunks against the user's query using BM25.
func (m *Manager) RetrieveRAGContext(rawUID, query string, topK int) RAGRetrieval {
	if topK <= 0 {
		topK = 8
	}
	idx, err := m.RebuildRAGIndex(rawUID)
	if err != nil || len(idx.Documents) == 0 {
		return RAGRetrieval{}
	}

	qTokens := tokenizeRAG(query)
	nDocs := float64(len(idx.Documents))

	// Document frequency for IDF
	df := make(map[string]int, len(qTokens))
	for _, doc := range idx.Documents {
		seen := make(map[string]bool, len(doc.Tokens))
		for _, t := range doc.Tokens {
			seen[t] = true
		}
		for t := range seen {
			df[t]++
		}
	}

	avgLen := 0.0
	for _, d := range idx.Documents {
		avgLen += float64(len(d.Tokens))
	}
	if nDocs > 0 {
		avgLen /= nDocs
	}
	if avgLen < 1 {
		avgLen = 1
	}

	type scoredDoc struct {
		doc   RAGDocument
		score float64
	}
	scored := make([]scoredDoc, 0, len(idx.Documents))

	for _, d := range idx.Documents {
		tf := make(map[string]int, len(d.Tokens))
		for _, t := range d.Tokens {
			tf[t]++
		}
		docLen := float64(len(d.Tokens))
		score := 0.0
		// Always gently boost core profile & Google Sheet status so architect has grounding
		if d.Kind == "profile" || d.ID == "gs_status" {
			score += 0.65
		}
		if d.Kind == "sheet_module" {
			score += 0.35
		}
		const k1 = 1.2
		const b = 0.75
		for _, qt := range qTokens {
			freq := float64(tf[qt])
			if freq == 0 {
				// Partial prefix match (e.g. "cater" <-> "catering")
				for dt, c := range tf {
					if len(qt) >= 4 && len(dt) >= 4 && (strings.HasPrefix(dt, qt) || strings.HasPrefix(qt, dt)) {
						freq += float64(c) * 0.6
					}
				}
			}
			if freq > 0 {
				docFreq := float64(df[qt])
				idf := math.Log(1.0 + (nDocs-docFreq+0.5)/(docFreq+0.5))
				score += idf * (freq * (k1 + 1.0)) / (freq + k1*(1.0-b+b*(docLen/avgLen)))
			}
		}
		scored = append(scored, scoredDoc{doc: d, score: score})
	}

	sort.Slice(scored, func(i, j int) bool {
		return scored[i].score > scored[j].score
	})

	if len(scored) > topK {
		scored = scored[:topK]
	}

	var sb strings.Builder
	sb.WriteString("RETRIEVED WORKSPACE RAG CONTEXT (indexed live from user workspace):\n")
	sources := make([]string, 0, len(scored))
	for _, s := range scored {
		if s.score <= 0 {
			continue
		}
		sources = append(sources, s.doc.Title)
		sb.WriteString(fmt.Sprintf("- [%s] %s: %s\n", strings.ToUpper(s.doc.Kind), s.doc.Title, s.doc.Content))
	}

	return RAGRetrieval{
		IndexedCount: len(idx.Documents),
		MatchedCount: len(sources),
		TopSources:   sources,
		PromptBlock:  clipText(sb.String(), 3000),
	}
}
