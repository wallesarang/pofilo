package workspace

import (
	"strings"
	"testing"
)

func TestDatabaseConnectorsSaveMaskingAndTables(t *testing.T) {
	mgr := NewManager(t.TempDir())
	secret := "test-jwt-secret-key-2026"
	uid := "user-db-test"

	// 1. Unsupported provider rejected
	if _, err := mgr.SaveDatabaseConnector(uid, "mysql", secret, DBConnectorSaveRequest{URL: "https://example.com"}); err == nil {
		t.Fatalf("expected unsupported provider mysql to fail")
	}

	// 2. Private/local SSRF host rejected
	if _, err := mgr.SaveDatabaseConnector(uid, "supabase", secret, DBConnectorSaveRequest{URL: "https://127.0.0.1:5432"}); err == nil {
		t.Fatalf("expected loopback URL to be rejected")
	}

	// 3. Save Supabase with secret API key + password + custom table assignments
	saved, err := mgr.SaveDatabaseConnector(uid, "supabase", secret, DBConnectorSaveRequest{
		URL:      "https://demo1234.supabase.co",
		APIKey:   "sb_secret_1234567890abcdef",
		Password: "superSecretDbPassword99",
		Tables: &DBTableMapping{
			Leads:    "crm_leads",
			Bookings: "slot_bookings",
			Orders:   "store_orders",
			Messages: "wa_messages",
			Catalog:  "store_catalog",
		},
	})
	if err != nil {
		t.Fatalf("SaveDatabaseConnector failed: %v", err)
	}
	if !saved.EarlyAccess || !saved.TestingOnly {
		t.Fatalf("expected EarlyAccess & TestingOnly to be true")
	}
	if !saved.HasAPIKey || !saved.HasPassword {
		t.Fatalf("expected HasAPIKey and HasPassword to be true")
	}
	if saved.EncryptedAPIKey != "" || saved.EncryptedPassword != "" {
		t.Fatalf("Safe() must scrub encrypted secrets before returning")
	}
	if strings.Contains(saved.APIKeyMask, "1234567890") {
		t.Fatalf("APIKeyMask leaked raw secret: %q", saved.APIKeyMask)
	}
	if saved.Tables.Leads != "crm_leads" || saved.Tables.Orders != "store_orders" {
		t.Fatalf("unexpected table mapping: %+v", saved.Tables)
	}

	// 4. Updating tables without re-entering API key preserves encrypted credentials
	updated, err := mgr.SaveDatabaseConnector(uid, "supabase", secret, DBConnectorSaveRequest{
		Tables: &DBTableMapping{
			Leads:    "whatsapp_leads",
			Bookings: "slot_bookings",
			Orders:   "store_orders",
			Messages: "wa_messages",
			Catalog:  "store_catalog",
		},
	})
	if err != nil {
		t.Fatalf("table update failed: %v", err)
	}
	if !updated.HasAPIKey || updated.Tables.Leads != "whatsapp_leads" {
		t.Fatalf("expected API key preserved and table updated, got %+v", updated)
	}

	// 5. Disconnect clears secrets
	disc, err := mgr.DisconnectDatabaseConnector(uid, "supabase")
	if err != nil {
		t.Fatalf("disconnect failed: %v", err)
	}
	if disc.HasAPIKey || disc.URL != "" || disc.Connected {
		t.Fatalf("expected disconnected clean state, got %+v", disc)
	}
}
