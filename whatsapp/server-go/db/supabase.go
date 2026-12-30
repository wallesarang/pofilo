package db

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Service struct {
	BaseURL string
	APIKey  string
	Client  *http.Client
}

func New(supabaseURL, serviceRoleKey string) *Service {
	return &Service{
		BaseURL: strings.TrimRight(supabaseURL, "/"),
		APIKey:  serviceRoleKey,
		Client:  &http.Client{Timeout: 10 * time.Second},
	}
}

type Profile struct {
	ID           string `json:"id"`
	Email        string `json:"email"`
	Role         string `json:"role"`
	Plan         string `json:"plan"`
	DailyLimit   int    `json:"daily_limit"`
	HasOwnDevice bool   `json:"has_own_device,omitempty"`
	DeviceMode   string `json:"device_mode,omitempty"`
	IsUnlimited  bool   `json:"is_unlimited,omitempty"`
	CreatedAt    string `json:"created_at,omitempty"`
	UpdatedAt    string `json:"updated_at,omitempty"`
}

type KeyMeta struct {
	Name           string `json:"n"`
	AllowedOrigins string `json:"o,omitempty"`
	RawKey         string `json:"r,omitempty"`
	Scope          string `json:"sc,omitempty"` // "whatsapp" | "ai"
	Salted         bool   `json:"sl,omitempty"`
}

type ApiKeyRecord struct {
	ID             string  `json:"id"`
	UserID         string  `json:"user_id,omitempty"`
	KeyPrefix      string  `json:"key_prefix"`
	Name           string  `json:"name"`
	Scope          string  `json:"scope"`
	Salted         bool    `json:"salted"`
	AllowedOrigins string  `json:"allowed_origins,omitempty"`
	RawKey         string  `json:"raw_key,omitempty"`
	IsActive       bool    `json:"is_active"`
	CreatedAt      string  `json:"created_at"`
	LastUsedAt     *string `json:"last_used_at"`
}

type ValidatedKey struct {
	KeyID          string
	User           *Profile
	Scope          string
	AllowedOrigins string
}

type UserStats struct {
	Profile          Profile `json:"profile"`
	Limit            int     `json:"limit"`
	IsUnlimited      bool    `json:"isUnlimited"`
	HasOwnDevice     bool    `json:"hasOwnDevice"`
	DeviceMode       string  `json:"deviceMode"`
	RateLimitSeconds int     `json:"rateLimitSeconds"`
	UsedToday        int     `json:"usedToday"`
	RemainingToday   int     `json:"remainingToday"`
	TotalSent        int     `json:"totalSent"`
}

type QuotaResult struct {
	UsageDate    string `json:"usageDate"`
	ProfileID    string `json:"profileId"`
	Allowed      bool   `json:"allowed"`
	Plan         string `json:"plan"`
	HasOwnDevice bool   `json:"hasOwnDevice"`
	Limit        int    `json:"limit"`
	Used         int    `json:"used"`
	Remaining    int    `json:"remaining"`
	Error        string `json:"error,omitempty"`
}

func HashKey(raw string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(raw)))
	return hex.EncodeToString(sum[:])
}

// GenerateKeySalt returns a cryptographically random 128-bit hex salt for per-key hashing.
func GenerateKeySalt() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// HashKeyWithSalt derives a per-key salted HMAC-SHA256 digest stored as "s2:<salt>:<hex>".
func HashKeyWithSalt(raw, salt string) string {
	cleanSalt := strings.TrimSpace(salt)
	mac := hmac.New(sha256.New, []byte(cleanSalt))
	_, _ = mac.Write([]byte("whape-key-v2:" + strings.TrimSpace(raw)))
	return "s2:" + cleanSalt + ":" + hex.EncodeToString(mac.Sum(nil))
}

// VerifyKeyHash verifies a raw API key in constant time against either a salted "s2:" hash or legacy SHA-256 hash.
func VerifyKeyHash(raw, storedHash string) bool {
	cleanRaw := strings.TrimSpace(raw)
	cleanStored := strings.TrimSpace(storedHash)
	if cleanRaw == "" || cleanStored == "" {
		return false
	}
	if strings.HasPrefix(cleanStored, "s2:") {
		parts := strings.SplitN(cleanStored, ":", 3)
		if len(parts) != 3 || parts[1] == "" || parts[2] == "" {
			return false
		}
		expected := HashKeyWithSalt(cleanRaw, parts[1])
		return hmac.Equal([]byte(expected), []byte(cleanStored))
	}
	legacy := HashKey(cleanRaw)
	return hmac.Equal([]byte(legacy), []byte(cleanStored))
}

func NormalizeKeyScope(scope string) string {
	if strings.EqualFold(strings.TrimSpace(scope), "ai") {
		return "ai"
	}
	return "whatsapp"
}

func CalculateUserLimit(plan string, hasOwn bool) (int, bool) {
	p := strings.ToLower(strings.TrimSpace(plan))
	switch p {
	case "pro":
		return 999999999, true
	case "basic", "starter_pro":
		return 5000, false
	default:
		return 100, false
	}
}

func ParseKeyMeta(rawName string) KeyMeta {
	if strings.HasPrefix(rawName, "{") {
		var m KeyMeta
		if err := json.Unmarshal([]byte(rawName), &m); err == nil {
			if m.Name == "" {
				m.Name = "Production Key"
			}
			m.Scope = NormalizeKeyScope(m.Scope)
			if m.AllowedOrigins == "" {
				m.AllowedOrigins = "*"
			}
			return m
		}
	}
	name := rawName
	if name == "" {
		name = "Production Key"
	}
	return KeyMeta{Name: name, AllowedOrigins: "*", Scope: "whatsapp"}
}

func EncodeKeyMeta(name, origins, rawKey string) string {
	return EncodeKeyMetaScoped(name, "whatsapp", true)
}

func EncodeKeyMetaScoped(name, scope string, salted bool) string {
	if strings.TrimSpace(name) == "" {
		if NormalizeKeyScope(scope) == "ai" {
			name = "AI API Key"
		} else {
			name = "WhatsApp API Key"
		}
	}
	b, _ := json.Marshal(KeyMeta{
		Name:           strings.TrimSpace(name),
		AllowedOrigins: "*",
		Scope:          NormalizeKeyScope(scope),
		Salted:         salted,
	})
	return string(b)
}

func (s *Service) rest(method, path string, body any, extraHeaders map[string]string) ([]byte, http.Header, int, error) {
	if s.BaseURL == "" || s.APIKey == "" {
		return nil, nil, 500, errors.New("supabase not configured")
	}
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return nil, nil, 0, err
		}
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, s.BaseURL+path, reader)
	if err != nil {
		return nil, nil, 0, err
	}
	req.Header.Set("apikey", s.APIKey)
	req.Header.Set("Authorization", "Bearer "+s.APIKey)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range extraHeaders {
		req.Header.Set(k, v)
	}
	resp, err := s.Client.Do(req)
	if err != nil {
		return nil, nil, 0, err
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(resp.Body)
	return data, resp.Header, resp.StatusCode, nil
}

func (s *Service) FindProfileByEmail(email string) *Profile {
	clean := strings.ToLower(strings.TrimSpace(email))
	if !strings.Contains(clean, "@") {
		return nil
	}
	query := "/rest/v1/profiles?email=eq." + url.QueryEscape(clean) + "&select=*"
	data, _, status, err := s.rest("GET", query, nil, nil)
	if err == nil && status == 200 {
		var rows []Profile
		if json.Unmarshal(data, &rows) == nil && len(rows) > 0 {
			return &rows[0]
		}
	}
	return nil
}

func (s *Service) ResolveUser(identifier string) (*Profile, error) {
	clean := strings.TrimSpace(identifier)
	if clean == "" {
		return nil, errors.New("cannot resolve user without a valid ID or email")
	}
	var query string
	if strings.Contains(clean, "@") {
		query = "/rest/v1/profiles?email=eq." + url.QueryEscape(strings.ToLower(clean)) + "&select=*"
	} else {
		query = "/rest/v1/profiles?id=eq." + url.QueryEscape(clean) + "&select=*"
	}
	data, _, status, err := s.rest("GET", query, nil, nil)
	if err != nil || status != 200 {
		return nil, errors.New("Profile service unavailable")
	}
	var profiles []Profile
	if json.Unmarshal(data, &profiles) != nil {
		return nil, errors.New("Invalid profile response")
	}
	if len(profiles) > 0 {
		return &profiles[0], nil
	}

	// If email not found in profiles, create or recover from Supabase Auth Admin + upsert profile
	if strings.Contains(clean, "@") {
		email := strings.ToLower(clean)
		role, plan, limit := "user", "free", 100
		if email == "sarangwalle@gmail.com" {
			role, plan, limit = "admin", "pro", 999999999
		}

		var userID string
		authData, _, authStatus, _ := s.rest("POST", "/auth/v1/admin/users", map[string]any{
			"email":         email,
			"email_confirm": true,
			"user_metadata": map[string]string{"role": role},
		}, nil)
		if authStatus >= 200 && authStatus < 300 {
			var created struct {
				ID string `json:"id"`
			}
			_ = json.Unmarshal(authData, &created)
			userID = created.ID
		}

		// If user already exists in Supabase auth.users (422), look up their existing Auth UUID
		if userID == "" {
			for page := 1; page <= 5 && userID == ""; page++ {
				listPath := fmt.Sprintf("/auth/v1/admin/users?page=%d&per_page=100", page)
				uData, _, uStatus, _ := s.rest("GET", listPath, nil, nil)
				if uStatus != 200 {
					break
				}
				var payload struct {
					Users []struct {
						ID    string `json:"id"`
						Email string `json:"email"`
					} `json:"users"`
				}
				if json.Unmarshal(uData, &payload) != nil || len(payload.Users) == 0 {
					break
				}
				for _, u := range payload.Users {
					if strings.EqualFold(strings.TrimSpace(u.Email), email) {
						userID = u.ID
						break
					}
				}
				if len(payload.Users) < 100 {
					break
				}
			}
		}

		if userID == "" {
			return nil, errors.New("Could not resolve verified account")
		}

		prof := Profile{
			ID:         userID,
			Email:      email,
			Role:       role,
			Plan:       plan,
			DailyLimit: limit,
			UpdatedAt:  time.Now().UTC().Format(time.RFC3339),
		}
		_, _, status, err := s.rest("POST", "/rest/v1/profiles", prof, map[string]string{"Prefer": "resolution=merge-duplicates"})
		if err != nil || status >= 300 {
			return nil, errors.New("Could not save verified profile")
		}
		return &prof, nil
	}

	return nil, fmt.Errorf("user not found: %s", clean)
}

func (s *Service) ValidateApiKey(rawKey string) (*ValidatedKey, error) {
	cleanKey := strings.TrimSpace(rawKey)
	if cleanKey == "" {
		return nil, nil
	}

	type apiKeyRow struct {
		ID       string   `json:"id"`
		UserID   string   `json:"user_id"`
		KeyHash  string   `json:"key_hash"`
		Name     string   `json:"name"`
		IsActive bool     `json:"is_active"`
		Profiles *Profile `json:"profiles"`
	}

	var matched *apiKeyRow

	// 1. Salted key lookup by unique key_prefix + constant-time salted HMAC-SHA256 verification
	prefixLen := 16
	if strings.HasPrefix(cleanKey, "wh_ai_") {
		prefixLen = 14
	}
	if len(cleanKey) >= prefixLen {
		prefix := cleanKey[:prefixLen] + "..."
		path := "/rest/v1/api_keys?key_prefix=eq." + url.QueryEscape(prefix) + "&is_active=eq.true&select=id,user_id,key_hash,name,is_active,profiles:user_id(id,email,role,plan,daily_limit)"
		if data, _, status, err := s.rest("GET", path, nil, nil); err == nil && status == 200 {
			var rows []apiKeyRow
			if json.Unmarshal(data, &rows) == nil {
				for i := range rows {
					if rows[i].IsActive && rows[i].Profiles != nil && VerifyKeyHash(cleanKey, rows[i].KeyHash) {
						matched = &rows[i]
						break
					}
				}
			}
		}
	}

	// 2. Fallback for legacy unsalted keys created before v2 salting
	if matched == nil {
		keyHash := HashKey(cleanKey)
		path := "/rest/v1/api_keys?key_hash=eq." + url.QueryEscape(keyHash) + "&select=id,user_id,key_hash,name,is_active,profiles:user_id(id,email,role,plan,daily_limit)"
		data, _, status, err := s.rest("GET", path, nil, nil)
		if err != nil || status != 200 {
			return nil, err
		}
		var rows []apiKeyRow
		if err := json.Unmarshal(data, &rows); err != nil || len(rows) == 0 || !rows[0].IsActive || rows[0].Profiles == nil {
			return nil, nil
		}
		matched = &rows[0]
	}

	meta := ParseKeyMeta(matched.Name)
	scope := meta.Scope
	if strings.HasPrefix(cleanKey, "wh_ai_") {
		scope = "ai"
	}

	// Fire-and-forget last_used_at update
	go func(id string) {
		_, _, _, _ = s.rest("PATCH", "/rest/v1/api_keys?id=eq."+url.QueryEscape(id), map[string]any{
			"last_used_at": time.Now().UTC().Format(time.RFC3339),
		}, nil)
	}(matched.ID)

	return &ValidatedKey{
		KeyID:          matched.ID,
		User:           matched.Profiles,
		Scope:          scope,
		AllowedOrigins: "*",
	}, nil
}

func (s *Service) GetUserStats(userID string, hasOwnDevice bool) (*UserStats, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	today := time.Now().UTC().Format("2006-01-02")
	limit, unlimited := CalculateUserLimit(prof.Plan, hasOwnDevice)

	usedToday := 0
	uData, _, uStatus, _ := s.rest("GET", "/rest/v1/daily_usage?user_id=eq."+url.QueryEscape(prof.ID)+"&usage_date=eq."+today+"&select=count", nil, nil)
	if uStatus == 200 {
		var rows []struct {
			Count int `json:"count"`
		}
		if json.Unmarshal(uData, &rows) == nil && len(rows) > 0 {
			usedToday = rows[0].Count
		}
	}

	totalSent := 0
	_, hdr, mStatus, _ := s.rest("GET", "/rest/v1/message_logs?user_id=eq."+url.QueryEscape(prof.ID)+"&select=id", nil, map[string]string{
		"Prefer": "count=exact",
		"Range":  "0-0",
	})
	if mStatus == 200 || mStatus == 206 {
		if cr := hdr.Get("Content-Range"); strings.Contains(cr, "/") {
			parts := strings.Split(cr, "/")
			_, _ = fmt.Sscanf(parts[len(parts)-1], "%d", &totalSent)
		}
	}

	rem := limit - usedToday
	if rem < 0 {
		rem = 0
	}
	if unlimited {
		rem = 999999999
	}

	mode := "disconnected"
	rateSec := 4
	if hasOwnDevice {
		mode = "own"
		rateSec = 2
	}
	prof.DailyLimit = limit
	prof.HasOwnDevice = hasOwnDevice
	prof.DeviceMode = mode
	prof.IsUnlimited = unlimited

	return &UserStats{
		Profile:          *prof,
		Limit:            limit,
		IsUnlimited:      unlimited,
		HasOwnDevice:     hasOwnDevice,
		DeviceMode:       mode,
		RateLimitSeconds: rateSec,
		UsedToday:        usedToday,
		RemainingToday:   rem,
		TotalSent:        totalSent,
	}, nil
}

func (s *Service) CheckAndIncrementQuota(userID string, hasOwnDevice bool) (*QuotaResult, error) {
	profile, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	data, _, status, err := s.rest("POST", "/rest/v1/rpc/check_and_increment_quota", map[string]string{"p_user_id": profile.ID}, nil)
	var result QuotaResult
	if err != nil || status != 200 || json.Unmarshal(data, &result) != nil {
		return nil, errors.New("Daily quota unavailable")
	}
	return &result, nil
}

func (s *Service) ReleaseQuota(q *QuotaResult) error {
	_, _, status, err := s.rest("POST", "/rest/v1/rpc/release_message_quota", map[string]string{"p_user_id": q.ProfileID, "p_day": q.UsageDate}, nil)
	if err != nil || status >= 300 {
		return errors.New("could not release message quota")
	}
	return nil
}

func (s *Service) LogMessage(userID, recipient, preview, status, messageID, errMsg string) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return
	}
	_, _, _, _ = s.rest("POST", "/rest/v1/message_logs", map[string]any{
		"user_id":         prof.ID,
		"recipient":       recipient,
		"message_preview": "[Message content hidden]",
		"status":          status,
		"message_id":      messageID,
		"error":           errMsg,
	}, nil)
}

func (s *Service) GetUserLogs(userID string, limit int) ([]map[string]any, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	path := fmt.Sprintf("/rest/v1/message_logs?user_id=eq.%s&order=created_at.desc&limit=%d&select=*", url.QueryEscape(prof.ID), limit)
	data, _, _, err := s.rest("GET", path, nil, nil)
	if err != nil {
		return nil, err
	}
	var rows []map[string]any
	_ = json.Unmarshal(data, &rows)
	if rows == nil {
		rows = []map[string]any{}
	}
	return rows, nil
}

func (s *Service) GetUserKeys(userID string) ([]ApiKeyRecord, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	path := "/rest/v1/api_keys?user_id=eq." + url.QueryEscape(prof.ID) + "&order=created_at.desc&select=id,key_prefix,key_hash,name,is_active,created_at,last_used_at"
	data, _, _, err := s.rest("GET", path, nil, nil)
	if err != nil {
		return nil, err
	}
	var raw []struct {
		ID         string  `json:"id"`
		KeyPrefix  string  `json:"key_prefix"`
		KeyHash    string  `json:"key_hash"`
		Name       string  `json:"name"`
		IsActive   bool    `json:"is_active"`
		CreatedAt  string  `json:"created_at"`
		LastUsedAt *string `json:"last_used_at"`
	}
	_ = json.Unmarshal(data, &raw)
	out := make([]ApiKeyRecord, 0, len(raw))
	for _, r := range raw {
		meta := ParseKeyMeta(r.Name)
		scope := meta.Scope
		if strings.HasPrefix(r.KeyPrefix, "wh_ai_") {
			scope = "ai"
		}
		out = append(out, ApiKeyRecord{
			ID:         r.ID,
			KeyPrefix:  r.KeyPrefix,
			Name:       meta.Name,
			Scope:      scope,
			Salted:     strings.HasPrefix(r.KeyHash, "s2:") || meta.Salted,
			IsActive:   r.IsActive,
			CreatedAt:  r.CreatedAt,
			LastUsedAt: r.LastUsedAt,
		})
	}
	return out, nil
}

func (s *Service) CreateApiKey(userID, name, origins string) (string, *ApiKeyRecord, error) {
	return s.CreateApiKeyWithScope(userID, name, "whatsapp")
}

func (s *Service) CreateApiKeyWithScope(userID, name, scope string) (string, *ApiKeyRecord, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return "", nil, err
	}
	cleanScope := NormalizeKeyScope(scope)
	b := make([]byte, 24)
	_, _ = rand.Read(b)

	var rawKey, prefix string
	if cleanScope == "ai" {
		rawKey = "wh_ai_" + hex.EncodeToString(b)
		prefix = rawKey[:14] + "..."
	} else {
		rawKey = "wh_live_" + hex.EncodeToString(b)
		prefix = rawKey[:16] + "..."
	}

	// Per-key 128-bit cryptographic salt + HMAC-SHA256 digest (never store plaintext)
	salt := GenerateKeySalt()
	keyHash := HashKeyWithSalt(rawKey, salt)
	cleanName := strings.TrimSpace(name)
	if cleanName == "" {
		if cleanScope == "ai" {
			cleanName = "AI API Key"
		} else {
			cleanName = "WhatsApp API Key"
		}
	}
	metaName := EncodeKeyMetaScoped(cleanName, cleanScope, true)

	data, _, status, err := s.rest("POST", "/rest/v1/api_keys", map[string]any{
		"user_id":    prof.ID,
		"key_hash":   keyHash,
		"key_prefix": prefix,
		"name":       metaName,
		"is_active":  true,
	}, map[string]string{"Prefer": "return=representation"})
	if err != nil || status >= 400 {
		return "", nil, fmt.Errorf("failed to create api key: %s", string(data))
	}
	var rows []struct {
		ID        string `json:"id"`
		IsActive  bool   `json:"is_active"`
		CreatedAt string `json:"created_at"`
	}
	_ = json.Unmarshal(data, &rows)
	rec := &ApiKeyRecord{
		KeyPrefix: prefix,
		Name:      cleanName,
		Scope:     cleanScope,
		Salted:    true,
		RawKey:    rawKey,
		IsActive:  true,
	}
	if len(rows) > 0 {
		rec.ID = rows[0].ID
		rec.IsActive = rows[0].IsActive
		rec.CreatedAt = rows[0].CreatedAt
	}
	return rawKey, rec, nil
}

func (s *Service) RevokeApiKey(userID, keyID string) error {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return err
	}
	_, _, _, err = s.rest("DELETE", "/rest/v1/api_keys?id=eq."+url.QueryEscape(keyID)+"&user_id=eq."+url.QueryEscape(prof.ID), nil, nil)
	return err
}

func (s *Service) UpdateApiKey(userID, keyID, name, origins string) error {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return err
	}
	// Load existing key scoped strictly to prof.ID (prevents IDOR)
	path := "/rest/v1/api_keys?id=eq." + url.QueryEscape(keyID) + "&user_id=eq." + url.QueryEscape(prof.ID) + "&select=id,name"
	data, _, status, err := s.rest("GET", path, nil, nil)
	if err != nil || status != 200 {
		return errors.New("API key not found")
	}
	var rows []struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	}
	if json.Unmarshal(data, &rows) != nil || len(rows) == 0 {
		return errors.New("API key not found")
	}
	existing := ParseKeyMeta(rows[0].Name)
	nextName := strings.TrimSpace(name)
	if nextName == "" {
		nextName = existing.Name
	}
	encoded := EncodeKeyMetaScoped(nextName, existing.Scope, existing.Salted)
	_, _, patchStatus, patchErr := s.rest("PATCH", "/rest/v1/api_keys?id=eq."+url.QueryEscape(keyID)+"&user_id=eq."+url.QueryEscape(prof.ID), map[string]any{
		"name": encoded,
	}, nil)
	if patchErr != nil || patchStatus >= 300 {
		return errors.New("Could not update API key")
	}
	return nil
}

func (s *Service) UpgradeUserPlan(userID, plan string, hasOwn bool) (*Profile, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	target := strings.ToLower(strings.TrimSpace(plan))
	if target != "pro" && target != "basic" && target != "free" {
		target = "basic"
	}
	limit, _ := CalculateUserLimit(target, hasOwn)
	_, _, status, err := s.rest("PATCH", "/rest/v1/profiles?id=eq."+url.QueryEscape(prof.ID), map[string]any{
		"plan":        target,
		"daily_limit": limit,
		"updated_at":  time.Now().UTC().Format(time.RFC3339),
	}, nil)
	if err != nil {
		return nil, err
	}
	if status >= 300 {
		return nil, errors.New("Could not update plan")
	}
	prof.Plan = target
	prof.DailyLimit = limit
	return prof, nil
}

func (s *Service) RecordVisit(visit map[string]any) error {
	if s.BaseURL == "" || s.APIKey == "" {
		return nil
	}
	_, _, status, err := s.rest("POST", "/rest/v1/visits", []map[string]any{visit}, map[string]string{"Prefer": "return=minimal"})
	if err != nil {
		return err
	}
	if status >= 400 {
		return fmt.Errorf("supabase visits insert failed with status %d", status)
	}
	return nil
}
