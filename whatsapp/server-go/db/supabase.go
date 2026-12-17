package db

import (
	"bytes"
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
	AllowedOrigins string `json:"o"`
	RawKey         string `json:"r"`
}

type ApiKeyRecord struct {
	ID             string  `json:"id"`
	UserID         string  `json:"user_id,omitempty"`
	KeyPrefix      string  `json:"key_prefix"`
	Name           string  `json:"name"`
	AllowedOrigins string  `json:"allowed_origins"`
	RawKey         string  `json:"raw_key,omitempty"`
	IsActive       bool    `json:"is_active"`
	CreatedAt      string  `json:"created_at"`
	LastUsedAt     *string `json:"last_used_at"`
}

type ValidatedKey struct {
	KeyID          string
	User           *Profile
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

func CalculateUserLimit(plan string, hasOwn bool) (int, bool) {
	p := strings.ToLower(strings.TrimSpace(plan))
	if p == "pro" {
		if hasOwn {
			return 999999999, true
		}
		return 5000, false
	}
	if p == "basic" || p == "starter_pro" {
		if hasOwn {
			return 5000, false
		}
		return 1000, false
	}
	if hasOwn {
		return 1000, false
	}
	return 300, false
}

func ParseKeyMeta(rawName string) KeyMeta {
	if strings.HasPrefix(rawName, "{") {
		var m KeyMeta
		if err := json.Unmarshal([]byte(rawName), &m); err == nil {
			if m.Name == "" {
				m.Name = "Production Key"
			}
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
	return KeyMeta{Name: name, AllowedOrigins: "*"}
}

func EncodeKeyMeta(name, origins, rawKey string) string {
	if name == "" {
		name = "Production Key"
	}
	if origins == "" {
		origins = "*"
	}
	b, _ := json.Marshal(KeyMeta{Name: name, AllowedOrigins: origins, RawKey: rawKey})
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
	if err == nil && status == 200 {
		var rows []Profile
		if json.Unmarshal(data, &rows) == nil && len(rows) > 0 {
			return &rows[0], nil
		}
	}

	// If email not found in profiles, create or recover from Supabase Auth Admin + upsert profile
	if strings.Contains(clean, "@") {
		email := strings.ToLower(clean)
		role, plan, limit := "user", "free", 300
		if email == "sarangwalle@gmail.com" {
			role, plan, limit = "admin", "pro", 5000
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

		// Final deterministic UUID fallback so verified OTP logins never fail on Auth Admin hiccups
		if userID == "" {
			h := sha256.Sum256([]byte("whape-user:" + email))
			userID = fmt.Sprintf("%08x-%04x-4%03x-a%03x-%012x",
				h[0:4], h[4:6], uint16(h[6])<<4|uint16(h[7]>>4), uint16(h[8])<<4|uint16(h[9]>>4), h[10:16])
		}

		prof := Profile{
			ID:         userID,
			Email:      email,
			Role:       role,
			Plan:       plan,
			DailyLimit: limit,
			UpdatedAt:  time.Now().UTC().Format(time.RFC3339),
		}
		_, _, _, _ = s.rest("POST", "/rest/v1/profiles", prof, map[string]string{"Prefer": "resolution=merge-duplicates"})
		return &prof, nil
	}

	return nil, fmt.Errorf("user not found: %s", clean)
}

func (s *Service) ValidateApiKey(rawKey string) (*ValidatedKey, error) {
	if strings.TrimSpace(rawKey) == "" {
		return nil, nil
	}
	keyHash := HashKey(rawKey)
	path := "/rest/v1/api_keys?key_hash=eq." + url.QueryEscape(keyHash) + "&select=id,user_id,name,is_active,profiles:user_id(id,email,role,plan,daily_limit)"
	data, _, status, err := s.rest("GET", path, nil, nil)
	if err != nil || status != 200 {
		return nil, err
	}
	var rows []struct {
		ID       string   `json:"id"`
		UserID   string   `json:"user_id"`
		Name     string   `json:"name"`
		IsActive bool     `json:"is_active"`
		Profiles *Profile `json:"profiles"`
	}
	if err := json.Unmarshal(data, &rows); err != nil || len(rows) == 0 || !rows[0].IsActive || rows[0].Profiles == nil {
		return nil, nil
	}
	rec := rows[0]
	meta := ParseKeyMeta(rec.Name)

	// Fire-and-forget last_used_at update
	go func(id string) {
		_, _, _, _ = s.rest("PATCH", "/rest/v1/api_keys?id=eq."+url.QueryEscape(id), map[string]any{
			"last_used_at": time.Now().UTC().Format(time.RFC3339),
		}, nil)
	}(rec.ID)

	return &ValidatedKey{
		KeyID:          rec.ID,
		User:           rec.Profiles,
		AllowedOrigins: meta.AllowedOrigins,
	}, nil
}

func (s *Service) GetUserStats(userID string, hasOwnDevice bool) (*UserStats, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return nil, err
	}
	today := time.Now().UTC().Format("2006-01-02")
	limit, unlimited := CalculateUserLimit(prof.Plan, hasOwnDevice)
	if prof.DailyLimit > limit && !unlimited {
		limit = prof.DailyLimit
	}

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

	mode := "shared"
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
	stats, err := s.GetUserStats(userID, hasOwnDevice)
	if err != nil {
		return nil, err
	}
	if !stats.IsUnlimited && stats.UsedToday >= stats.Limit {
		return &QuotaResult{
			Allowed:      false,
			Plan:         stats.Profile.Plan,
			HasOwnDevice: hasOwnDevice,
			Limit:        stats.Limit,
			Used:         stats.UsedToday,
			Remaining:    0,
			Error:        fmt.Sprintf("Daily limit of %d messages reached.", stats.Limit),
		}, nil
	}
	today := time.Now().UTC().Format("2006-01-02")
	newCount := stats.UsedToday + 1
	_, _, _, _ = s.rest("POST", "/rest/v1/daily_usage", map[string]any{
		"user_id":    stats.Profile.ID,
		"usage_date": today,
		"count":      newCount,
		"updated_at": time.Now().UTC().Format(time.RFC3339),
	}, map[string]string{"Prefer": "resolution=merge-duplicates"})

	rem := stats.Limit - newCount
	if rem < 0 {
		rem = 0
	}
	if stats.IsUnlimited {
		rem = 999999999
	}
	return &QuotaResult{
		Allowed:      true,
		Plan:         stats.Profile.Plan,
		HasOwnDevice: hasOwnDevice,
		Limit:        stats.Limit,
		Used:         newCount,
		Remaining:    rem,
	}, nil
}

func (s *Service) LogMessage(userID, recipient, preview, status, messageID, errMsg string) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return
	}
	if len(preview) > 120 {
		preview = preview[:120]
	}
	_, _, _, _ = s.rest("POST", "/rest/v1/message_logs", map[string]any{
		"user_id":         prof.ID,
		"recipient":       recipient,
		"message_preview": preview,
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
	path := "/rest/v1/api_keys?user_id=eq." + url.QueryEscape(prof.ID) + "&order=created_at.desc&select=id,key_prefix,name,is_active,created_at,last_used_at"
	data, _, _, err := s.rest("GET", path, nil, nil)
	if err != nil {
		return nil, err
	}
	var raw []struct {
		ID         string  `json:"id"`
		KeyPrefix  string  `json:"key_prefix"`
		Name       string  `json:"name"`
		IsActive   bool    `json:"is_active"`
		CreatedAt  string  `json:"created_at"`
		LastUsedAt *string `json:"last_used_at"`
	}
	_ = json.Unmarshal(data, &raw)
	out := make([]ApiKeyRecord, 0, len(raw))
	for _, r := range raw {
		meta := ParseKeyMeta(r.Name)
		out = append(out, ApiKeyRecord{
			ID:             r.ID,
			KeyPrefix:      r.KeyPrefix,
			Name:           meta.Name,
			AllowedOrigins: meta.AllowedOrigins,
			IsActive:       r.IsActive,
			CreatedAt:      r.CreatedAt,
			LastUsedAt:     r.LastUsedAt,
		})
	}
	return out, nil
}

func (s *Service) CreateApiKey(userID, name, origins string) (string, *ApiKeyRecord, error) {
	prof, err := s.ResolveUser(userID)
	if err != nil {
		return "", nil, err
	}
	b := make([]byte, 24)
	_, _ = rand.Read(b)
	rawKey := "wh_live_" + hex.EncodeToString(b)
	keyHash := HashKey(rawKey)
	prefix := rawKey[:14] + "..."
	// Never persist raw API keys in plaintext in DB metadata; only store SHA-256 hash + prefix
	metaName := EncodeKeyMeta(name, origins, "")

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
		KeyPrefix:      prefix,
		Name:           name,
		AllowedOrigins: origins,
		RawKey:         rawKey,
		IsActive:       true,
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
	_, _, _, err = s.rest("PATCH", "/rest/v1/profiles?id=eq."+url.QueryEscape(prof.ID), map[string]any{
		"plan":        target,
		"daily_limit": limit,
		"updated_at":  time.Now().UTC().Format(time.RFC3339),
	}, nil)
	if err != nil {
		return nil, err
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
