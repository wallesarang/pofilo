package db

import (
	"strings"
	"testing"
)

func TestPlanLimits(t *testing.T) {
	for _, test := range []struct {
		plan      string
		limit     int
		unlimited bool
	}{
		{"free", 100, false},
		{"basic", 5000, false},
		{"starter_pro", 5000, false},
		{"pro", 999999999, true},
	} {
		for _, linked := range []bool{false, true} {
			limit, unlimited := CalculateUserLimit(test.plan, linked)
			if limit != test.limit || unlimited != test.unlimited {
				t.Errorf("plan %s, linked %v: got %d, unlimited %v", test.plan, linked, limit, unlimited)
			}
		}
	}
}

func TestSaltedAPIKeyHashingAndVerification(t *testing.T) {
	raw := "wh_live_0123456789abcdef0123456789abcdef0123456789abcdef"
	s1 := GenerateKeySalt()
	s2 := GenerateKeySalt()
	if s1 == "" || s2 == "" || s1 == s2 {
		t.Fatalf("expected unique non-empty salts, got %q and %q", s1, s2)
	}
	h1 := HashKeyWithSalt(raw, s1)
	h2 := HashKeyWithSalt(raw, s2)
	if !strings.HasPrefix(h1, "s2:") {
		t.Fatalf("expected s2: prefix, got %q", h1)
	}
	if h1 == h2 {
		t.Fatalf("expected different hashes for different salts")
	}
	if !VerifyKeyHash(raw, h1) || !VerifyKeyHash(raw, h2) {
		t.Fatalf("expected VerifyKeyHash to accept valid salted key")
	}
	if VerifyKeyHash(raw+"x", h1) {
		t.Fatalf("expected VerifyKeyHash to reject mutated key")
	}
	// Legacy unsalted compatibility
	legacy := HashKey(raw)
	if !VerifyKeyHash(raw, legacy) {
		t.Fatalf("expected legacy unsalted hash fallback to verify")
	}
	if VerifyKeyHash("wh_live_wrong", legacy) {
		t.Fatalf("expected legacy unsalted hash to reject wrong key")
	}
}
