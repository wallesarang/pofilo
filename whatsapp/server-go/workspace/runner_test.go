package workspace

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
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

func TestRazorpayPaymentNodeAndIdempotentCapture(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "rzp_merchant_1"

	if got := ParseAmountINR("₹1,499.50"); got != 1499.50 {
		t.Fatalf("expected 1499.50, got %v", got)
	}

	_, err := mgr.SaveAutomation(uid, Automation{
		Name:        "Catering Advance Flow",
		TriggerType: "keyword",
		Keywords:    []string{"pay", "advance"},
		MatchMode:   "contains",
		Enabled:     true,
		Steps: []FlowStep{
			{
				ID:    "rzp_1",
				Type:  "pay_razorpay",
				Title: "Razorpay Auto-Pay Link",
				Config: map[string]any{
					"amount":         "₹500",
					"description":    "Catering Advance Deposit",
					"text":           "Pay your advance below:",
					"confirmMessage": "Confirmed {{order_id}} for ₹{{amount}} ({{payment_id}})",
					"sheetTab":       "Confirmed Events",
				},
			},
		},
		Edges: []FlowEdge{
			{ID: "e1", Source: "trigger", SourceHandle: "out", Target: "rzp_1"},
		},
	})
	if err != nil {
		t.Fatalf("SaveAutomation failed: %v", err)
	}

	acts, _ := mgr.RunIncomingWorkflow(uid, "919876543210@s.whatsapp.net", "+919876543210", "Riya", "pay", true)
	if len(acts) != 1 || acts[0].Type != "razorpay_link" || acts[0].PaymentReq == nil {
		t.Fatalf("expected razorpay_link action, got %+v", acts)
	}
	if acts[0].PaymentReq.SheetTab != "Confirmed Events" || acts[0].PaymentReq.AmountRaw != "₹500" {
		t.Fatalf("unexpected payment req: %+v", acts[0].PaymentReq)
	}

	formatted := FormatOrderConfirmMessage(PaymentOrderRecord{
		OrderID:           "WHP-123456",
		AmountINR:         500,
		BusinessName:      "Spice Craft",
		CustomerName:      "Riya",
		RazorpayPaymentID: "pay_ABC123",
		ConfirmMessage:    "Confirmed {{order_id}} for ₹{{amount}} ({{payment_id}})",
	})
	if formatted != "Confirmed WHP-123456 for ₹500 (pay_ABC123)" {
		t.Fatalf("unexpected confirm message: %s", formatted)
	}
}

func TestProMediaJPEGCompressionAndVideoReject(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "pro_user_1"

	// 1. Videos must be rejected strictly
	if _, err := mgr.SaveClientImageJPEG(uid, []byte("fake mp4 bytes"), "clip.mp4", "video/mp4", "https://wapi.5araang.in"); err == nil {
		t.Fatal("expected video upload to be rejected")
	}

	// 2. Valid PNG must convert cleanly into a compressed JPEG <= 1 MB inside user's folder
	img := image.NewRGBA(image.Rect(0, 0, 120, 80))
	for y := 0; y < 80; y++ {
		for x := 0; x < 120; x++ {
			img.Set(x, y, color.RGBA{R: 18, G: 140, B: 74, A: 255})
		}
	}
	var pngBuf bytes.Buffer
	if err := png.Encode(&pngBuf, img); err != nil {
		t.Fatalf("png encode failed: %v", err)
	}

	res, err := mgr.SaveClientImageJPEG(uid, pngBuf.Bytes(), "logo.png", "image/png", "https://wapi.5araang.in")
	if err != nil {
		t.Fatalf("SaveClientImageJPEG failed: %v", err)
	}
	if res.Format != "jpeg" || !strings.HasSuffix(res.FileName, ".jpg") || res.SizeBytes <= 0 || res.SizeBytes > MaxMediaStoredBytes {
		t.Fatalf("unexpected media result: %+v", res)
	}
	if !strings.HasPrefix(res.URL, "https://wapi.5araang.in/api/media/"+uid+"/img_") {
		t.Fatalf("unexpected public URL: %s", res.URL)
	}
	// 3. Safe resolver finds stored file and blocks traversal
	if _, err := mgr.ResolveClientMediaPath(uid, res.FileName); err != nil {
		t.Fatalf("ResolveClientMediaPath failed: %v", err)
	}
	if _, err := mgr.ResolveClientMediaPath(uid, "../ai.json"); err == nil {
		t.Fatal("expected path traversal to be blocked")
	}
}

func TestSendFullCatalogNodeAndSelection(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "catalog_test_user"
	_, _ = mgr.SaveProduct(uid, Product{
		Name:        "Standard Catering",
		Price:       "₹499",
		Description: "Full veg buffet per plate",
		ImageURL:    "https://wapi.5araang.in/api/media/demo/img_1111111111.jpg",
		InStock:     true,
	})
	_, _ = mgr.SaveProduct(uid, Product{
		Name:        "Royal Banquet",
		Price:       "₹999",
		Description: "Live counters + desserts",
		InStock:     true,
	})
	_, _ = mgr.SaveProduct(uid, Product{
		Name:    "Sold Out Item",
		Price:   "₹199",
		InStock: false,
	})

	_, err := mgr.SaveAutomation(uid, Automation{
		ID:          "auto_cat",
		Name:        "Full Catalog Bot",
		TriggerType: "keyword",
		Keywords:    []string{"catalog"},
		MatchMode:   "contains",
		Enabled:     true,
		Steps: []FlowStep{
			{
				ID:    "st_cat",
				Type:  "send_catalog",
				Title: "Send Full Catalog",
				Config: map[string]any{
					"header":            "*Our Menu*",
					"inStockOnly":       "true",
					"interactiveSelect": "true",
				},
			},
			{
				ID:    "st_done",
				Type:  "reply",
				Title: "Follow Up",
				Config: map[string]any{
					"text": "Reply ORDER to book {choice}!",
				},
			},
		},
		Edges: []FlowEdge{
			{ID: "e1", Source: "trigger", SourceHandle: "out", Target: "st_cat"},
			{ID: "e2", Source: "st_cat", SourceHandle: "out", Target: "st_done"},
		},
	})
	if err != nil {
		t.Fatalf("upsert catalog automation failed: %v", err)
	}

	acts1, _ := mgr.RunIncomingWorkflow(uid, "919900001111@s.whatsapp.net", "919900001111", "Sarang", "catalog", false)
	if len(acts1) != 1 || !strings.Contains(acts1[0].Text, "Standard Catering") || !strings.Contains(acts1[0].Text, "Royal Banquet") || strings.Contains(acts1[0].Text, "Sold Out Item") {
		t.Fatalf("unexpected catalog list reply: %+v", acts1)
	}

	acts2, _ := mgr.RunIncomingWorkflow(uid, "919900001111@s.whatsapp.net", "919900001111", "Sarang", "2", false)
	if len(acts2) < 2 || !strings.Contains(acts2[0].Text, "img_1111111111.jpg") || !strings.Contains(acts2[1].Text, "Standard Catering") {
		t.Fatalf("expected product card + follow-up reply after selecting 2, got: %+v", acts2)
	}
}

func TestBusinessReadmeModelFileAndRAG(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "readme_test_user"
	sample := "# Business Model\nWe run a specialty coffee roastery delivering across Kochi in 2 hours. Minimum order ₹399."
	updatedAt, err := mgr.SaveBusinessReadme(uid, sample)
	if err != nil || updatedAt == "" {
		t.Fatalf("SaveBusinessReadme failed: err=%v updatedAt=%q", err, updatedAt)
	}
	got, _, err := mgr.GetBusinessReadme(uid)
	if err != nil || got != sample {
		t.Fatalf("GetBusinessReadme mismatch: got=%q err=%v", got, err)
	}
	ov, err := mgr.GetOverview(uid)
	if err != nil || ov.BusinessReadme != sample {
		t.Fatalf("Overview missing BusinessReadme: %+v", ov)
	}
	hits := mgr.RetrieveRAGContext(uid, "coffee roastery kochi", 4)
	if !strings.Contains(hits.PromptBlock, "specialty coffee roastery") {
		t.Fatalf("expected BUSINESS.md content in RAG PromptBlock, got: %+v", hits)
	}
}

func TestAIModelTierPricingAndBilling(t *testing.T) {
	if got := ModelPriceINR("whape_lite", 0.10); got != 0.10 {
		t.Fatalf("expected whape_lite=0.10, got %.2f", got)
	}
	if got := ModelPriceINR("whape_pro", 0.10); got != 0.25 {
		t.Fatalf("expected whape_pro=0.25, got %.2f", got)
	}
	if got := ModelPriceINR("whape_max", 0.10); got != 0.35 {
		t.Fatalf("expected whape_max=0.35, got %.2f", got)
	}

	mgr := NewManager(t.TempDir())
	uid := "tier_bill_user"
	configuredTrue := true
	_, err := mgr.SaveAIConfig(uid, AIConfigUpdate{
		Configured:  &configuredTrue,
		Enabled:     true,
		BillingMode: "managed",
		Provider:    "whape_max",
	}, ServerAIKeys{PricePerReplyINR: 0.10})
	if err != nil {
		t.Fatalf("SaveAIConfig failed: %v", err)
	}
	mgr.RecordAIBillCharge(uid, "whatsapp", "Whape Max: price?", ModelPriceINR("whape_max", 0.10))
	led, err := mgr.GetAIBilling(uid, ServerAIKeys{PricePerReplyINR: 0.10})
	if err != nil {
		t.Fatalf("GetAIBilling failed: %v", err)
	}
	if led.PricePerReplyINR != 0.35 || led.TotalBillINR != 0.35 {
		t.Fatalf("expected active rate=0.35 and total=0.35, got rate=%.2f total=%.2f", led.PricePerReplyINR, led.TotalBillINR)
	}
}

func TestProDailyBusinessLearningAndReadmeUpdate(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "daily_learn_user"
	_, _ = mgr.SaveBusinessReadme(uid, "# My Business\nWe sell custom cakes in Kochi.")
	_, _, _ = mgr.AppendChatMessageWithJID(uid, "919900112233@s.whatsapp.net", "919900112233", "Riya", "in", "Do you deliver 1kg chocolate cake today?")

	entry1, st1, err := mgr.RunDailyBusinessLearning(uid, ServerAIKeys{}, true)
	if err != nil {
		t.Fatalf("RunDailyBusinessLearning failed: %v", err)
	}
	if entry1.LeadsAnalyzed != 1 || entry1.Summary == "" || len(entry1.CloserTips) == 0 {
		t.Fatalf("unexpected learning entry: %+v", entry1)
	}
	if st1.TotalRuns != 1 || len(st1.History) != 1 {
		t.Fatalf("unexpected learning state: %+v", st1)
	}

	readme, _, _ := mgr.GetBusinessReadme(uid)
	if !strings.Contains(readme, "# My Business") || !strings.Contains(readme, "Wapp AI Daily Learned Intelligence") {
		t.Fatalf("expected BUSINESS.md to retain user content + daily learned block, got:\n%s", readme)
	}

	// Running again same day replaces today's snapshot cleanly without duplicating markers
	_, st2, err := mgr.RunDailyBusinessLearning(uid, ServerAIKeys{}, true)
	if err != nil {
		t.Fatalf("second RunDailyBusinessLearning failed: %v", err)
	}
	if len(st2.History) != 1 {
		t.Fatalf("expected 1 deduplicated daily history entry for same day, got %d", len(st2.History))
	}
	readme2, _, _ := mgr.GetBusinessReadme(uid)
	if strings.Count(readme2, dailyLearnBlockStart) != 1 {
		t.Fatalf("expected exactly 1 daily learning block in BUSINESS.md, got %d", strings.Count(readme2, dailyLearnBlockStart))
	}
}

func TestUnifiedChannelScopingWhatsAppAndTelegram(t *testing.T) {
	mgr := NewManager(t.TempDir())
	uid := "omni_user"

	// Combined flow ("both" default) runs on BOTH WhatsApp and Telegram
	_, err := mgr.SaveAutomation(uid, Automation{
		ID:          "auto_both",
		Name:        "Combined Support",
		Channels:    "both",
		TriggerType: "keyword",
		Keywords:    []string{"help"},
		MatchMode:   "contains",
		Enabled:     true,
		Steps: []FlowStep{
			{ID: "s1", Type: "reply", Title: "Reply", Config: map[string]any{"text": "Combined help reply!"}},
		},
	})
	if err != nil {
		t.Fatalf("SaveAutomation both failed: %v", err)
	}
	// Pro Telegram-only flow runs ONLY on Telegram
	_, err = mgr.SaveAutomation(uid, Automation{
		ID:          "auto_tg",
		Name:        "Telegram VIP",
		Channels:    "telegram",
		TriggerType: "keyword",
		Keywords:    []string{"tgvip"},
		MatchMode:   "contains",
		Enabled:     true,
		Steps: []FlowStep{
			{ID: "s2", Type: "reply", Title: "TG Reply", Config: map[string]any{"text": "Telegram-only VIP!"}},
		},
	})
	if err != nil {
		t.Fatalf("SaveAutomation tg failed: %v", err)
	}

	waActs, _ := mgr.RunIncomingWorkflowForChannel(uid, "whatsapp", "9199@s.whatsapp.net", "9199", "Sam", "help", false)
	tgActs, _ := mgr.RunIncomingWorkflowForChannel(uid, "telegram", "tg:12345", "@sam", "Sam", "help", false)
	if len(waActs) != 1 || len(tgActs) != 1 || !strings.Contains(tgActs[0].Text, "Combined help reply!") {
		t.Fatalf("expected combined flow to trigger on both WA and TG: wa=%+v tg=%+v", waActs, tgActs)
	}

	waBlocked, _ := mgr.RunIncomingWorkflowForChannel(uid, "whatsapp", "9199@s.whatsapp.net", "9199", "Sam", "tgvip", false)
	tgAllowed, _ := mgr.RunIncomingWorkflowForChannel(uid, "telegram", "tg:12345", "@sam", "Sam", "tgvip", false)
	if len(waBlocked) != 0 || len(tgAllowed) != 1 {
		t.Fatalf("expected telegram-only flow to skip WA and trigger TG: wa=%+v tg=%+v", waBlocked, tgAllowed)
	}
}
