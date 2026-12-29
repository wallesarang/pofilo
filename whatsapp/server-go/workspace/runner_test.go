package workspace

import (
	"strings"
	"testing"
)

func TestListMenu1234Branching(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "test_user_1"
	chatKey := "919876543210@s.whatsapp.net"
	phone := "+919876543210"

	_, err := mgr.SaveAutomation(uid, Automation{
		Name:        "Menu Bot",
		TriggerType: "keyword",
		Keywords:    []string{"hi", "menu"},
		MatchMode:   "contains",
		Enabled:     true,
		Steps: []FlowStep{
			{
				ID:    "menu_1",
				Type:  "list_menu",
				Title: "Main Menu",
				Config: map[string]any{
					"header":       "Welcome {name}! Pick one:",
					"footer":       "Reply 1, 2, or 3",
					"invalidReply": "Invalid option, reply 1-3.",
					"items": []any{
						map[string]any{"id": "o1", "label": "Prices", "keywords": "price, rate"},
						map[string]any{"id": "o2", "label": "Timings", "keywords": "time", "reply": "Open 10AM-8PM."},
						map[string]any{"id": "o3", "label": "Support", "keywords": "help"},
					},
				},
			},
			{
				ID:    "reply_prices",
				Type:  "reply",
				Title: "Prices Node",
				Config: map[string]any{
					"text": "Our plan starts at ₹99!",
				},
			},
		},
		Edges: []FlowEdge{
			{ID: "e1", Source: "trigger", SourceHandle: "out", Target: "menu_1"},
			{ID: "e2", Source: "menu_1", SourceHandle: "opt-0", Target: "reply_prices"},
		},
	})
	if err != nil {
		t.Fatalf("SaveAutomation failed: %v", err)
	}

	// Step 1: Customer sends "hi" -> receives 1-2-3 numbered menu
	acts, name := mgr.RunIncomingWorkflow(uid, chatKey, phone, "Alex", "hi", true)
	if name != "Menu Bot" || len(acts) != 1 {
		t.Fatalf("expected 1 menu action, got name=%q len=%d", name, len(acts))
	}
	if !strings.Contains(acts[0].Text, "*1.* Prices") || !strings.Contains(acts[0].Text, "*2.* Timings") {
		t.Fatalf("unexpected menu text: %s", acts[0].Text)
	}

	// Step 2: Customer sends invalid input "9" -> stays in menu & gets invalidReply
	acts, _ = mgr.RunIncomingWorkflow(uid, chatKey, phone, "Alex", "9", false)
	if len(acts) != 1 || !strings.Contains(acts[0].Text, "Invalid option") {
		t.Fatalf("expected invalid option hint, got %+v", acts)
	}

	// Step 3: Customer picks "1" -> follows opt-0 graph edge to reply_prices
	acts, _ = mgr.RunIncomingWorkflow(uid, chatKey, phone, "Alex", "1", false)
	if len(acts) != 1 || !strings.Contains(acts[0].Text, "₹99") {
		t.Fatalf("expected Prices branch reply, got %+v", acts)
	}

	// Step 4: Trigger again & pick "2" -> gets inline quick reply "Open 10AM-8PM."
	_, _ = mgr.RunIncomingWorkflow(uid, chatKey, phone, "Alex", "menu", false)
	acts, _ = mgr.RunIncomingWorkflow(uid, chatKey, phone, "Alex", "2", false)
	if len(acts) != 1 || !strings.Contains(acts[0].Text, "10AM-8PM") {
		t.Fatalf("expected Timings inline reply, got %+v", acts)
	}
}

func TestRAGIndexAndDynamicModules(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "rag_user_1"

	_, err := mgr.SaveProfile(uid, BusinessProfile{
		BusinessName: "Spice Craft Catering",
		BusinessType: "catering service",
	})
	if err != nil {
		t.Fatalf("SaveProfile failed: %v", err)
	}
	mods := []SheetModuleSpec{
		{
			TabName:     "Event Bookings",
			Description: "Tracks catering event dates, guest counts, menus, and advances",
			Columns:     []string{"Timestamp", "Client Name", "Phone", "Event Date", "Guest Count", "Menu Type", "Venue", "Advance Paid", "Status"},
			AccentColor: "green",
		},
	}
	// Persist custom modules locally without live Google OAuth token
	_, _, err = mgr.ProvisionCustomSheetModules(uid, mods, "", "")
	if err != nil {
		t.Fatalf("ProvisionCustomSheetModules failed: %v", err)
	}

	ret := mgr.RetrieveRAGContext(uid, "update my catering event guest count and menu columns", 5)
	if ret.IndexedCount < 2 || ret.MatchedCount == 0 {
		t.Fatalf("expected RAG hits, got %+v", ret)
	}
	if !strings.Contains(ret.PromptBlock, "Event Bookings") || !strings.Contains(ret.PromptBlock, "Guest Count") {
		t.Fatalf("expected custom module columns in RAG prompt block, got:\n%s", ret.PromptBlock)
	}

	script := BuildModuleAppsScript("Spice Craft Catering", "catering_service", mods, []string{"Event Inquiry Flow"})
	if !strings.Contains(script, "Event Bookings") || !strings.Contains(script, "setupWhapeModules") {
		t.Fatalf("unexpected module Apps Script:\n%s", script)
	}
}
