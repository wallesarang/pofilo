package workspace

import (
	"strings"
	"testing"
)

func TestAIModelConnectorsSaveMaskActivateAndVoiceWaveform(t *testing.T) {
	mgr := NewManager(t.TempDir())
	secret := "test-jwt-secret-2026"
	uid := "user-ai-conn"

	// 1. Save Anthropic Claude API key & activate it for Wapp AI
	saved, err := mgr.SaveAIModelConnector(uid, "anthropic", secret, AIModelSaveRequest{
		APIKey:   "sk-ant-api03-1234567890abcdef",
		Model:    "claude-3-5-haiku-latest",
		Activate: true,
	})
	if err != nil {
		t.Fatalf("SaveAIModelConnector failed: %v", err)
	}
	if !saved.EarlyAccess || !saved.TextOnly || !saved.Active || !saved.HasAPIKey {
		t.Fatalf("unexpected saved AI connector state: %+v", saved)
	}
	if saved.EncryptedAPIKey != "" || strings.Contains(saved.APIKeyMask, "1234567890") {
		t.Fatalf("secret leaked in Safe() connector: %+v", saved)
	}
	aiCfg, _ := mgr.GetAIConfig(uid)
	if aiCfg.BillingMode != "byok" || aiCfg.Provider != "anthropic" || aiCfg.Model != "claude-3-5-haiku-latest" {
		t.Fatalf("expected Wapp AI activated with anthropic BYOK, got %+v", aiCfg)
	}

	// 2. Save OpenAI (ChatGPT) & DeepSeek keys too
	if _, err := mgr.SaveAIModelConnector(uid, "chatgpt", secret, AIModelSaveRequest{APIKey: "sk-proj-testkey12345"}); err != nil {
		t.Fatalf("chatgpt alias failed: %v", err)
	}
	if _, err := mgr.SaveAIModelConnector(uid, "deepseek", secret, AIModelSaveRequest{APIKey: "sk-deepseek-test12345"}); err != nil {
		t.Fatalf("deepseek failed: %v", err)
	}
	if got := mgr.LookupUserConnectedAIKey(uid, "openai", secret); got != "sk-proj-testkey12345" {
		t.Fatalf("expected decrypted openai key, got %q", got)
	}

	// 3. Voice note waveform & chunking sanity
	wf := buildVoiceWaveform([]byte("sample-opus-voice-note-bytes-for-waveform-test"))
	if len(wf) != 64 {
		t.Fatalf("expected 64-byte waveform, got %d", len(wf))
	}
	chunks := splitTTSChunks("Hello world this is a test of splitting long text cleanly into smaller TTS chunks.", 25)
	if len(chunks) < 3 {
		t.Fatalf("expected >= 3 chunks, got %d", len(chunks))
	}
}

func TestBYOKBillingOnlyOnSuccessfulDeliveryAndDisconnect(t *testing.T) {
	mgr := NewManager(t.TempDir())
	const uid = "billing-user"
	_, err := mgr.SaveAIModelConnector(uid, "openrouter", "test-secret", AIModelSaveRequest{APIKey: "sk-test-secret-key", Activate: true})
	if err != nil {
		t.Fatal(err)
	}
	ledger, err := mgr.GetAIBilling(uid, ServerAIKeys{PricePerReplyINR: 0.35})
	if err != nil {
		t.Fatal(err)
	}
	if ledger.TotalBillINR != 0 || ledger.PricePerReplyINR != 0.10 {
		t.Fatalf("unexpected initial billing: %+v", ledger)
	}
	mgr.RecordBYOKMessageSent(uid, "whatsapp", "sent text")
	mgr.RecordBYOKMessageSent(uid, "telegram", "sent text")
	ledger, _ = mgr.GetAIBilling(uid, ServerAIKeys{})
	if ledger.TotalBillINR != 0.20 || ledger.TotalReplies != 2 {
		t.Fatalf("unexpected sent-message billing: %+v", ledger)
	}
	cfg, _ := mgr.GetAIConfig(uid)
	if cfg.ManagedUsedToday != 0 {
		t.Fatal("BYOK delivery counted as managed AI generation")
	}
	if _, err := mgr.DisconnectAIModelConnector(uid, "openrouter"); err != nil {
		t.Fatal(err)
	}
	cfg, _ = mgr.GetAIConfig(uid)
	if cfg.APIKey != "" || cfg.Enabled || cfg.Configured {
		t.Fatal("disconnect retained an active AI key")
	}
	mgr.RecordBYOKMessageSent(uid, "whatsapp", "no longer BYOK")
	ledger, _ = mgr.GetAIBilling(uid, ServerAIKeys{})
	if ledger.TotalReplies != 2 {
		t.Fatal("charged a workspace without its own key")
	}
}

func TestAIConnectorActivationRequiresKey(t *testing.T) {
	mgr := NewManager(t.TempDir())
	if _, err := mgr.SaveAIModelConnector("user", "openai", "secret", AIModelSaveRequest{Activate: true}); err == nil {
		t.Fatal("activated an empty API key")
	}
}
