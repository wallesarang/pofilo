package workspace

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// DBTableMapping maps Whape workspace collections to tables in the user's connected database.
type DBTableMapping struct {
	Leads    string `json:"leads"`
	Bookings string `json:"bookings"`
	Orders   string `json:"orders"`
	Messages string `json:"messages"`
	Catalog  string `json:"catalog"`
}

// CloudflareServiceStatus reports availability & resources for a Cloudflare service under the user's API token.
type CloudflareServiceStatus struct {
	Key       string   `json:"key"`       // "d1" | "kv" | "r2" | "workers"
	Name      string   `json:"name"`      // Human label
	Available bool     `json:"available"` // True if token can access this service
	Count     int      `json:"count"`
	Items     []string `json:"items,omitempty"`
	Detail    string   `json:"detail,omitempty"`
}

// ExternalDBConfig holds one Early Access / Testing-Only database connector (Supabase, Cloudflare, or Neon DB).
type ExternalDBConfig struct {
	Provider           string                    `json:"provider"`    // "supabase" | "cloudflare" | "neon"
	Enabled            bool                      `json:"enabled"`
	Connected          bool                      `json:"connected"`
	EarlyAccess        bool                      `json:"earlyAccess"` // Always true
	TestingOnly        bool                      `json:"testingOnly"` // Always true — not for production
	URL                string                    `json:"url"`
	AccountID          string                    `json:"accountId,omitempty"`
	HasAPIKey          bool                      `json:"hasApiKey"`
	APIKeyMask         string                    `json:"apiKeyMask,omitempty"`
	HasPassword        bool                      `json:"hasPassword"`
	PasswordMask       string                    `json:"passwordMask,omitempty"`
	EncryptedAPIKey    string                    `json:"encryptedApiKey,omitempty"`
	EncryptedPassword  string                    `json:"encryptedPassword,omitempty"`
	Tables             DBTableMapping            `json:"tables"`
	DiscoveredTables   []string                  `json:"discoveredTables,omitempty"`
	CloudflareServices []CloudflareServiceStatus `json:"cloudflareServices,omitempty"`
	Status             string                    `json:"status"` // "unconfigured" | "connected" | "error"
	StatusMessage      string                    `json:"statusMessage,omitempty"`
	LatencyMs          int64                     `json:"latencyMs,omitempty"`
	LastCheckedAt      string                    `json:"lastCheckedAt,omitempty"`
	UpdatedAt          string                    `json:"updatedAt,omitempty"`
}

// DatabaseConnectors stores ONLY the 3 supported Early Access database providers.
type DatabaseConnectors struct {
	Supabase   ExternalDBConfig `json:"supabase"`
	Cloudflare ExternalDBConfig `json:"cloudflare"`
	Neon       ExternalDBConfig `json:"neon"`
}

type DBConnectorSaveRequest struct {
	URL       string          `json:"url"`
	AccountID string          `json:"accountId"`
	APIKey    string          `json:"apiKey"`
	Password  string          `json:"password"`
	Enabled   *bool           `json:"enabled"`
	Tables    *DBTableMapping `json:"tables"`
}

func defaultTableMapping() DBTableMapping {
	return DBTableMapping{
		Leads:    "leads",
		Bookings: "bookings",
		Orders:   "orders",
		Messages: "messages",
		Catalog:  "products",
	}
}

func defaultExternalDB(provider string) ExternalDBConfig {
	return ExternalDBConfig{
		Provider:    provider,
		EarlyAccess: true,
		TestingOnly: true,
		Status:      "unconfigured",
		Tables:      defaultTableMapping(),
	}
}

func defaultDatabaseConnectors() DatabaseConnectors {
	return DatabaseConnectors{
		Supabase:   defaultExternalDB("supabase"),
		Cloudflare: defaultExternalDB("cloudflare"),
		Neon:       defaultExternalDB("neon"),
	}
}

func normalizeExternalDB(c ExternalDBConfig, provider string) ExternalDBConfig {
	c.Provider = provider
	c.EarlyAccess = true
	c.TestingOnly = true
	if c.Status == "" {
		if c.Connected {
			c.Status = "connected"
		} else {
			c.Status = "unconfigured"
		}
	}
	if c.Tables.Leads == "" {
		c.Tables.Leads = "leads"
	}
	if c.Tables.Bookings == "" {
		c.Tables.Bookings = "bookings"
	}
	if c.Tables.Orders == "" {
		c.Tables.Orders = "orders"
	}
	if c.Tables.Messages == "" {
		c.Tables.Messages = "messages"
	}
	if c.Tables.Catalog == "" {
		c.Tables.Catalog = "products"
	}
	c.HasAPIKey = c.HasAPIKey || c.EncryptedAPIKey != ""
	c.HasPassword = c.HasPassword || c.EncryptedPassword != ""
	return c
}

func normalizeDatabaseConnectors(d DatabaseConnectors) DatabaseConnectors {
	d.Supabase = normalizeExternalDB(d.Supabase, "supabase")
	d.Cloudflare = normalizeExternalDB(d.Cloudflare, "cloudflare")
	d.Neon = normalizeExternalDB(d.Neon, "neon")
	return d
}

func (c ExternalDBConfig) Safe() ExternalDBConfig {
	out := c
	out.EncryptedAPIKey = ""
	out.EncryptedPassword = ""
	return out
}

func (d DatabaseConnectors) Safe() DatabaseConnectors {
	out := normalizeDatabaseConnectors(d)
	out.Supabase = out.Supabase.Safe()
	out.Cloudflare = out.Cloudflare.Safe()
	out.Neon = out.Neon.Safe()
	return out
}

func maskSecretValue(secret string) string {
	s := strings.TrimSpace(secret)
	if s == "" {
		return ""
	}
	if len(s) <= 8 {
		return "••••••••"
	}
	return s[:4] + "••••••••" + s[len(s)-4:]
}

func normalizeDBProvider(raw string) (string, error) {
	p := strings.ToLower(strings.TrimSpace(raw))
	switch p {
	case "supabase", "cloudflare", "neon":
		return p, nil
	default:
		return "", fmt.Errorf("unsupported database provider %q — only supabase, cloudflare, and neon are supported", raw)
	}
}

func isPrivateOrLocalHost(host string) bool {
	h := strings.ToLower(strings.TrimSpace(host))
	if h == "" || h == "localhost" || h == "::1" || strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") {
		return true
	}
	if ip := net.ParseIP(h); ip != nil {
		if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified() {
			return true
		}
	}
	if strings.HasPrefix(h, "127.") || strings.HasPrefix(h, "10.") || strings.HasPrefix(h, "192.168.") || strings.HasPrefix(h, "169.254.") {
		return true
	}
	return false
}

func validatePublicDBURL(raw string, allowPostgres bool) (string, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return "", nil
	}
	u, err := url.Parse(s)
	if err != nil || u.Host == "" {
		return "", fmt.Errorf("enter a valid database URL")
	}
	scheme := strings.ToLower(u.Scheme)
	if allowPostgres {
		if scheme != "https" && scheme != "postgres" && scheme != "postgresql" {
			return "", fmt.Errorf("URL must start with https:// or postgres://")
		}
	} else {
		if scheme != "https" {
			return "", fmt.Errorf("URL must start with https://")
		}
	}
	if isPrivateOrLocalHost(u.Hostname()) {
		return "", fmt.Errorf("local or private network hosts are not permitted")
	}
	return clipText(strings.TrimRight(u.String(), "/"), 500), nil
}

func sanitizeTableName(name, fallback string) string {
	clean := strings.TrimSpace(name)
	if clean == "" {
		return fallback
	}
	var b strings.Builder
	for _, r := range clean {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '_' || r == '-' {
			b.WriteRune(r)
		}
	}
	res := clipText(b.String(), 64)
	if res == "" {
		return fallback
	}
	return res
}

func (d *DatabaseConnectors) getPtr(provider string) *ExternalDBConfig {
	switch provider {
	case "supabase":
		return &d.Supabase
	case "cloudflare":
		return &d.Cloudflare
	case "neon":
		return &d.Neon
	default:
		return nil
	}
}

func (m *Manager) SaveDatabaseConnector(rawUID, providerRaw, jwtSecret string, req DBConnectorSaveRequest) (ExternalDBConfig, error) {
	provider, err := normalizeDBProvider(providerRaw)
	if err != nil {
		return ExternalDBConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalDBConfig{}, err
	}

	var cleanURL string
	if strings.TrimSpace(req.URL) != "" {
		cleanURL, err = validatePublicDBURL(req.URL, provider == "neon")
		if err != nil {
			return ExternalDBConfig{}, err
		}
	}

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cfg := readJSONFile(path, defaultConnectors())
	cfg.Databases = normalizeDatabaseConnectors(cfg.Databases)
	entry := cfg.Databases.getPtr(provider)

	if req.URL != "" {
		entry.URL = cleanURL
	}
	if provider == "cloudflare" {
		if aid := strings.TrimSpace(req.AccountID); aid != "" {
			entry.AccountID = clipText(aid, 128)
		} else if entry.AccountID == "" && entry.URL != "" {
			// Extract account ID if user pasted https://api.cloudflare.com/client/v4/accounts/<id>
			if idx := strings.Index(entry.URL, "/accounts/"); idx >= 0 {
				rest := entry.URL[idx+len("/accounts/"):]
				if slash := strings.IndexByte(rest, '/'); slash >= 0 {
					rest = rest[:slash]
				}
				entry.AccountID = clipText(strings.TrimSpace(rest), 128)
			}
		}
	}

	if apiKey := strings.TrimSpace(req.APIKey); apiKey != "" {
		enc, encErr := encryptIGToken(apiKey, jwtSecret)
		if encErr != nil {
			return ExternalDBConfig{}, fmt.Errorf("could not encrypt API key")
		}
		entry.EncryptedAPIKey = enc
		entry.HasAPIKey = true
		entry.APIKeyMask = maskSecretValue(apiKey)
	}

	if pw := strings.TrimSpace(req.Password); pw != "" {
		enc, encErr := encryptIGToken(pw, jwtSecret)
		if encErr != nil {
			return ExternalDBConfig{}, fmt.Errorf("could not encrypt database password")
		}
		entry.EncryptedPassword = enc
		entry.HasPassword = true
		entry.PasswordMask = maskSecretValue(pw)
	}

	if req.Enabled != nil {
		entry.Enabled = *req.Enabled
	} else {
		entry.Enabled = true
	}

	if req.Tables != nil {
		entry.Tables = DBTableMapping{
			Leads:    sanitizeTableName(req.Tables.Leads, "leads"),
			Bookings: sanitizeTableName(req.Tables.Bookings, "bookings"),
			Orders:   sanitizeTableName(req.Tables.Orders, "orders"),
			Messages: sanitizeTableName(req.Tables.Messages, "messages"),
			Catalog:  sanitizeTableName(req.Tables.Catalog, "products"),
		}
	}

	entry.EarlyAccess = true
	entry.TestingOnly = true
	entry.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	cfg.UpdatedAt = entry.UpdatedAt

	if err := writeJSONAtomic(path, cfg); err != nil {
		return ExternalDBConfig{}, err
	}
	return entry.Safe(), nil
}

func (m *Manager) DisconnectDatabaseConnector(rawUID, providerRaw string) (ExternalDBConfig, error) {
	provider, err := normalizeDBProvider(providerRaw)
	if err != nil {
		return ExternalDBConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalDBConfig{}, err
	}

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cfg := readJSONFile(path, defaultConnectors())
	cfg.Databases = normalizeDatabaseConnectors(cfg.Databases)
	fresh := defaultExternalDB(provider)
	fresh.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	*cfg.Databases.getPtr(provider) = fresh
	cfg.UpdatedAt = fresh.UpdatedAt

	if err := writeJSONAtomic(path, cfg); err != nil {
		return ExternalDBConfig{}, err
	}
	return fresh.Safe(), nil
}

func (m *Manager) TestDatabaseConnector(rawUID, providerRaw, jwtSecret string) (ExternalDBConfig, error) {
	provider, err := normalizeDBProvider(providerRaw)
	if err != nil {
		return ExternalDBConfig{}, err
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return ExternalDBConfig{}, err
	}

	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "connectors.json"), defaultConnectors())
	l.RUnlock()
	cfg.Databases = normalizeDatabaseConnectors(cfg.Databases)
	cur := *cfg.Databases.getPtr(provider)

	apiKey := ""
	if cur.EncryptedAPIKey != "" {
		if dec, dErr := decryptIGToken(cur.EncryptedAPIKey, jwtSecret); dErr == nil {
			apiKey = dec
		}
	}

	started := time.Now()
	client := &http.Client{Timeout: 10 * time.Second}

	var connected bool
	var statusMsg string
	var discoveredTables []string
	var cfServices []CloudflareServiceStatus
	accountID := cur.AccountID

	switch provider {
	case "supabase":
		if cur.URL == "" || apiKey == "" {
			return cur.Safe(), fmt.Errorf("enter your Supabase Project URL and secret API Key first")
		}
		if _, uErr := validatePublicDBURL(cur.URL, false); uErr != nil {
			return cur.Safe(), uErr
		}
		req, _ := http.NewRequest("GET", strings.TrimRight(cur.URL, "/")+"/rest/v1/", nil)
		req.Header.Set("apikey", apiKey)
		req.Header.Set("Authorization", "Bearer "+apiKey)
		req.Header.Set("Accept", "application/openapi+json, application/json")
		resp, doErr := client.Do(req)
		if doErr != nil {
			connected = false
			statusMsg = "Connection failed: " + doErr.Error()
		} else {
			body, _ := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
			resp.Body.Close()
			if resp.StatusCode >= 200 && resp.StatusCode < 300 {
				connected = true
				var spec struct {
					Paths map[string]any `json:"paths"`
				}
				if json.Unmarshal(body, &spec) == nil && len(spec.Paths) > 0 {
					for p := range spec.Paths {
						name := strings.TrimPrefix(p, "/")
						if name == "" || strings.HasPrefix(name, "rpc/") || strings.Contains(name, "/") {
							continue
						}
						discoveredTables = append(discoveredTables, name)
					}
					sort.Strings(discoveredTables)
				}
				if len(discoveredTables) > 0 {
					statusMsg = fmt.Sprintf("Connected to Supabase (Early Access Testing) · %d tables discovered", len(discoveredTables))
				} else {
					statusMsg = "Connected to Supabase (Early Access Testing) · REST API reachable"
				}
			} else {
				connected = false
				statusMsg = fmt.Sprintf("Supabase rejected credentials (HTTP %d)", resp.StatusCode)
			}
		}

	case "cloudflare":
		if apiKey == "" {
			return cur.Safe(), fmt.Errorf("enter your Cloudflare API Token first")
		}
		// 1. Verify API Token
		vReq, _ := http.NewRequest("GET", "https://api.cloudflare.com/client/v4/user/tokens/verify", nil)
		vReq.Header.Set("Authorization", "Bearer "+apiKey)
		vResp, vErr := client.Do(vReq)
		if vErr != nil {
			connected = false
			statusMsg = "Could not reach Cloudflare API: " + vErr.Error()
		} else {
			vBody, _ := io.ReadAll(io.LimitReader(vResp.Body, 128*1024))
			vResp.Body.Close()
			var verifyRes struct {
				Success bool `json:"success"`
				Result  struct {
					Status string `json:"status"`
				} `json:"result"`
				Errors []struct {
					Message string `json:"message"`
				} `json:"errors"`
			}
			_ = json.Unmarshal(vBody, &verifyRes)
			if vResp.StatusCode == 200 && verifyRes.Success {
				connected = true
				// Auto-discover Cloudflare Account ID if not provided
				if accountID == "" {
					aReq, _ := http.NewRequest("GET", "https://api.cloudflare.com/client/v4/accounts?per_page=5", nil)
					aReq.Header.Set("Authorization", "Bearer "+apiKey)
					if aResp, aErr := client.Do(aReq); aErr == nil {
						aBody, _ := io.ReadAll(io.LimitReader(aResp.Body, 128*1024))
						aResp.Body.Close()
						var accRes struct {
							Success bool `json:"success"`
							Result  []struct {
								ID   string `json:"id"`
								Name string `json:"name"`
							} `json:"result"`
						}
						if json.Unmarshal(aBody, &accRes) == nil && accRes.Success && len(accRes.Result) > 0 {
							accountID = accRes.Result[0].ID
						}
					}
				}

				// Inspect available Cloudflare services for this API token
				cfServices = inspectCloudflareServices(client, apiKey, accountID)
				availCount := 0
				for _, svc := range cfServices {
					if svc.Available {
						availCount++
						if svc.Key == "d1" && len(svc.Items) > 0 {
							discoveredTables = append(discoveredTables, svc.Items...)
						}
					}
				}
				if accountID != "" {
					statusMsg = fmt.Sprintf("Cloudflare Token Active · %d/%d services available (Early Access Testing)", availCount, len(cfServices))
				} else {
					statusMsg = "Cloudflare Token Active · add your Account ID to inspect D1/KV/R2 services"
				}
			} else {
				connected = false
				errText := fmt.Sprintf("HTTP %d", vResp.StatusCode)
				if len(verifyRes.Errors) > 0 && verifyRes.Errors[0].Message != "" {
					errText = verifyRes.Errors[0].Message
				}
				statusMsg = "Cloudflare token check failed: " + errText
			}
		}

	case "neon":
		if cur.URL == "" && apiKey == "" {
			return cur.Safe(), fmt.Errorf("enter your Neon DB URL or Neon API Key first")
		}
		if apiKey != "" {
			nReq, _ := http.NewRequest("GET", "https://console.neon.tech/api/v2/projects?limit=10", nil)
			nReq.Header.Set("Authorization", "Bearer "+apiKey)
			nReq.Header.Set("Accept", "application/json")
			nResp, nErr := client.Do(nReq)
			if nErr != nil {
				connected = false
				statusMsg = "Could not reach Neon API: " + nErr.Error()
			} else {
				nBody, _ := io.ReadAll(io.LimitReader(nResp.Body, 256*1024))
				nResp.Body.Close()
				if nResp.StatusCode >= 200 && nResp.StatusCode < 300 {
					connected = true
					var projRes struct {
						Projects []struct {
							ID   string `json:"id"`
							Name string `json:"name"`
						} `json:"projects"`
					}
					_ = json.Unmarshal(nBody, &projRes)
					for _, p := range projRes.Projects {
						if p.Name != "" {
							discoveredTables = append(discoveredTables, p.Name)
						}
					}
					statusMsg = fmt.Sprintf("Connected to Neon DB (Early Access Testing) · %d project(s) accessible", len(projRes.Projects))
				} else {
					connected = false
					statusMsg = fmt.Sprintf("Neon API rejected credentials (HTTP %d)", nResp.StatusCode)
				}
			}
		} else {
			// Host TCP reachability check for Postgres URL
			parsed, pErr := url.Parse(cur.URL)
			if pErr != nil || parsed.Hostname() == "" || isPrivateOrLocalHost(parsed.Hostname()) {
				return cur.Safe(), fmt.Errorf("invalid Neon DB host URL")
			}
			port := parsed.Port()
			if port == "" {
				port = "5432"
			}
			conn, dialErr := net.DialTimeout("tcp", net.JoinHostPort(parsed.Hostname(), port), 5*time.Second)
			if dialErr != nil {
				connected = false
				statusMsg = "Neon endpoint unreachable: " + dialErr.Error()
			} else {
				_ = conn.Close()
				connected = true
				statusMsg = "Neon DB endpoint reachable (Early Access Testing)"
			}
		}
	}

	latency := time.Since(started).Milliseconds()
	now := time.Now().UTC().Format(time.RFC3339)

	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "connectors.json")
	freshCfg := readJSONFile(path, defaultConnectors())
	freshCfg.Databases = normalizeDatabaseConnectors(freshCfg.Databases)
	entry := freshCfg.Databases.getPtr(provider)
	entry.Connected = connected
	if connected {
		entry.Status = "connected"
	} else {
		entry.Status = "error"
	}
	if accountID != "" && provider == "cloudflare" {
		entry.AccountID = accountID
	}
	entry.StatusMessage = statusMsg
	entry.LatencyMs = latency
	entry.LastCheckedAt = now
	entry.UpdatedAt = now
	if len(discoveredTables) > 0 {
		entry.DiscoveredTables = discoveredTables
	}
	if provider == "cloudflare" && len(cfServices) > 0 {
		entry.CloudflareServices = cfServices
	}
	freshCfg.UpdatedAt = now
	_ = writeJSONAtomic(path, freshCfg)

	return entry.Safe(), nil
}

func inspectCloudflareServices(client *http.Client, apiKey, accountID string) []CloudflareServiceStatus {
	services := []CloudflareServiceStatus{
		{Key: "d1", Name: "Cloudflare D1 (SQL Database)", Detail: "Account ID required"},
		{Key: "kv", Name: "Workers KV", Detail: "Account ID required"},
		{Key: "r2", Name: "R2 Object Storage", Detail: "Account ID required"},
		{Key: "workers", Name: "Cloudflare Workers", Detail: "Account ID required"},
	}
	if strings.TrimSpace(accountID) == "" {
		return services
	}

	base := "https://api.cloudflare.com/client/v4/accounts/" + url.PathEscape(accountID)
	check := func(idx int, endpoint string, extract func([]byte) ([]string, bool)) {
		req, _ := http.NewRequest("GET", base+endpoint, nil)
		req.Header.Set("Authorization", "Bearer "+apiKey)
		resp, err := client.Do(req)
		if err != nil {
			services[idx].Available = false
			services[idx].Detail = "Request failed"
			return
		}
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
		resp.Body.Close()
		if resp.StatusCode == 200 {
			items, ok := extract(body)
			if ok {
				services[idx].Available = true
				services[idx].Count = len(items)
				if len(items) > 10 {
					items = items[:10]
				}
				services[idx].Items = items
				services[idx].Detail = fmt.Sprintf("Available (%d found)", services[idx].Count)
				return
			}
		}
		services[idx].Available = false
		if resp.StatusCode == 403 || resp.StatusCode == 401 {
			services[idx].Detail = "Not permitted by current API token"
		} else {
			services[idx].Detail = fmt.Sprintf("Unavailable (HTTP %d)", resp.StatusCode)
		}
	}

	check(0, "/d1/database", func(b []byte) ([]string, bool) {
		var r struct {
			Success bool `json:"success"`
			Result  []struct {
				Name string `json:"name"`
			} `json:"result"`
		}
		if json.Unmarshal(b, &r) != nil || !r.Success {
			return nil, false
		}
		out := make([]string, 0, len(r.Result))
		for _, it := range r.Result {
			if it.Name != "" {
				out = append(out, it.Name)
			}
		}
		return out, true
	})

	check(1, "/storage/kv/namespaces?per_page=20", func(b []byte) ([]string, bool) {
		var r struct {
			Success bool `json:"success"`
			Result  []struct {
				Title string `json:"title"`
			} `json:"result"`
		}
		if json.Unmarshal(b, &r) != nil || !r.Success {
			return nil, false
		}
		out := make([]string, 0, len(r.Result))
		for _, it := range r.Result {
			if it.Title != "" {
				out = append(out, it.Title)
			}
		}
		return out, true
	})

	check(2, "/r2/buckets", func(b []byte) ([]string, bool) {
		var r struct {
			Success bool `json:"success"`
			Result  struct {
				Buckets []struct {
					Name string `json:"name"`
				} `json:"buckets"`
			} `json:"result"`
		}
		if json.Unmarshal(b, &r) != nil || !r.Success {
			return nil, false
		}
		out := make([]string, 0, len(r.Result.Buckets))
		for _, it := range r.Result.Buckets {
			if it.Name != "" {
				out = append(out, it.Name)
			}
		}
		return out, true
	})

	check(3, "/workers/scripts", func(b []byte) ([]string, bool) {
		var r struct {
			Success bool `json:"success"`
			Result  []struct {
				ID string `json:"id"`
			} `json:"result"`
		}
		if json.Unmarshal(b, &r) != nil || !r.Success {
			return nil, false
		}
		out := make([]string, 0, len(r.Result))
		for _, it := range r.Result {
			if it.ID != "" {
				out = append(out, it.ID)
			}
		}
		return out, true
	})

	return services
}
