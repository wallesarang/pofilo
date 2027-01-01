package workspace

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

type GoogleSheetConnector struct {
	Connected       bool   `json:"connected"`
	GoogleConnected bool   `json:"googleConnected"`
	GoogleEmail     string `json:"googleEmail,omitempty"`
	SpreadsheetID   string `json:"spreadsheetId,omitempty"`
	SpreadsheetURL  string `json:"spreadsheetUrl,omitempty"`
	SheetName       string `json:"sheetName"`
	SheetURL        string `json:"sheetUrl,omitempty"`
	WebhookURL      string `json:"webhookUrl,omitempty"` // Optional manual Apps Script fallback
	SyncBookings    bool   `json:"syncBookings"`
	SyncQuestions   bool   `json:"syncQuestions"`
	SyncNewLeads    bool   `json:"syncNewLeads"`
	RowsSynced      int               `json:"rowsSynced"`
	LastSyncedAt    string            `json:"lastSyncedAt,omitempty"`
	LastSyncError   string            `json:"lastSyncError,omitempty"`
	CustomModules   []SheetModuleSpec `json:"customModules,omitempty"`

	// Private OAuth tokens (stored on disk with 0600; scrubbed by Safe() before sending to client)
	AccessToken  string `json:"accessToken,omitempty"`
	RefreshToken string `json:"refreshToken,omitempty"`
	TokenExpiry  string `json:"tokenExpiry,omitempty"`
}

type WhatsAppAlertConnector struct {
	Enabled         bool   `json:"enabled"`
	OwnerPhone      string `json:"ownerPhone"`
	NotifyBookings  bool   `json:"notifyBookings"`
	NotifyQuestions bool   `json:"notifyQuestions"`
	NotifyHandover  bool   `json:"notifyHandover"`
}

type ConnectorsConfig struct {
	GoogleSheet   GoogleSheetConnector   `json:"googleSheet"`
	WhatsAppAlert WhatsAppAlertConnector `json:"whatsappAlert"`
	Databases     DatabaseConnectors     `json:"databases"`
	AIModels      AIModelConnectors      `json:"aiModels"`
	UpdatedAt     string                 `json:"updatedAt"`
}

// Safe returns a copy with private Google OAuth tokens, DB secrets, and AI keys stripped for HTTP JSON responses.
func (c ConnectorsConfig) Safe() ConnectorsConfig {
	out := c
	out.GoogleSheet.AccessToken = ""
	out.GoogleSheet.RefreshToken = ""
	out.GoogleSheet.TokenExpiry = ""
	out.Databases = out.Databases.Safe()
	out.AIModels = out.AIModels.Safe()
	return out
}

type SheetRowPayload struct {
	Timestamp     string `json:"timestamp"`
	Type          string `json:"type"` // "booking" | "question" | "lead" | "automation" | "media" | "test"
	Workflow      string `json:"workflow"`
	Customer      string `json:"customer"`
	Phone         string `json:"phone"`
	Field         string `json:"field"`
	Answer        string `json:"answer"`
	ImageURL      string `json:"imageUrl,omitempty"`
	Status        string `json:"status"`
	TargetTab     string `json:"targetTab,omitempty"`
	DynamicValues []any  `json:"dynamicValues,omitempty"`
}

func defaultConnectors() ConnectorsConfig {
	return ConnectorsConfig{
		GoogleSheet: GoogleSheetConnector{
			Connected:     false,
			SheetName:     "Whape Bookings & Leads",
			SyncBookings:  true,
			SyncQuestions: true,
			SyncNewLeads:  true,
		},
		WhatsAppAlert: WhatsAppAlertConnector{
			Enabled:         false,
			NotifyBookings:  true,
			NotifyQuestions: true,
			NotifyHandover:  true,
		},
		Databases: defaultDatabaseConnectors(),
		AIModels:  defaultAIModelConnectors(),
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	}
}

// validateSheetWebhook ensures only HTTPS public webhook URLs are allowed (blocks SSRF).
func validateSheetWebhook(raw string) (string, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return "", nil
	}
	u, err := url.Parse(s)
	if err != nil || strings.ToLower(u.Scheme) != "https" || u.Host == "" {
		return "", fmt.Errorf("Webhook URL must be a valid https:// URL.")
	}
	host := strings.ToLower(u.Hostname())
	if host == "localhost" || strings.HasPrefix(host, "127.") || strings.HasPrefix(host, "10.") ||
		strings.HasPrefix(host, "192.168.") || strings.HasPrefix(host, "169.254.") || strings.HasSuffix(host, ".local") {
		return "", fmt.Errorf("Local or private network URLs are not allowed.")
	}
	return clipText(u.String(), 500), nil
}

func (m *Manager) GetConnectors(rawUID string) (ConnectorsConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultConnectors(), err
	}
	l := m.userLock(uid)
	l.RLock()
	cfg := readJSONFile(filepath.Join(dir, "connectors.json"), defaultConnectors())
	l.RUnlock()
	if cfg.GoogleSheet.SheetName == "" {
		cfg.GoogleSheet.SheetName = "Whape Bookings & Leads"
	}
	cfg.GoogleSheet.Connected = (cfg.GoogleSheet.GoogleConnected && cfg.GoogleSheet.SpreadsheetID != "") || cfg.GoogleSheet.WebhookURL != ""
	cfg.Databases = normalizeDatabaseConnectors(cfg.Databases)
	cfg.AIModels = normalizeAIModelConnectors(cfg.AIModels)
	return cfg, nil
}

func (m *Manager) SaveConnectors(rawUID string, upd ConnectorsConfig) (ConnectorsConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return upd, err
	}
	cleanWebhook, err := validateSheetWebhook(upd.GoogleSheet.WebhookURL)
	if err != nil {
		return upd, err
	}

	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())

	cur.GoogleSheet.SheetName = clipText(upd.GoogleSheet.SheetName, 120)
	if cur.GoogleSheet.SheetName == "" {
		cur.GoogleSheet.SheetName = "Whape Bookings & Leads"
	}
	if upd.GoogleSheet.SheetURL != "" {
		cur.GoogleSheet.SheetURL = safeHTTPURL(upd.GoogleSheet.SheetURL)
	}
	cur.GoogleSheet.WebhookURL = cleanWebhook
	cur.GoogleSheet.Connected = (cur.GoogleSheet.GoogleConnected && cur.GoogleSheet.SpreadsheetID != "") || cleanWebhook != ""
	cur.GoogleSheet.SyncBookings = upd.GoogleSheet.SyncBookings
	cur.GoogleSheet.SyncQuestions = upd.GoogleSheet.SyncQuestions
	cur.GoogleSheet.SyncNewLeads = upd.GoogleSheet.SyncNewLeads

	cur.WhatsAppAlert.Enabled = upd.WhatsAppAlert.Enabled
	cur.WhatsAppAlert.OwnerPhone = NormalizePhone(upd.WhatsAppAlert.OwnerPhone)
	cur.WhatsAppAlert.NotifyBookings = upd.WhatsAppAlert.NotifyBookings
	cur.WhatsAppAlert.NotifyQuestions = upd.WhatsAppAlert.NotifyQuestions
	cur.WhatsAppAlert.NotifyHandover = upd.WhatsAppAlert.NotifyHandover
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	return cur, writeJSONAtomic(path, cur)
}

// ---------------- GOOGLE CONSOLE OAUTH 2.0 ----------------

func signGoogleState(payload, secret string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	_, _ = mac.Write([]byte("whape-gsheet-oauth:" + payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (m *Manager) BuildGoogleAuthURL(rawUID, jwtSecret, clientID, redirectURI, returnOrigin string) (string, error) {
	uid := SanitizeUserID(rawUID)
	if uid == "" {
		return "", fmt.Errorf("invalid user id")
	}
	if strings.TrimSpace(clientID) == "" {
		return "", fmt.Errorf("Google OAuth is not configured on the server yet")
	}
	nonceBytes := make([]byte, 8)
	_, _ = rand.Read(nonceBytes)
	exp := time.Now().Add(15 * time.Minute).Unix()
	rawPayload := fmt.Sprintf("%s|%d|%s|%s", uid, exp, hex.EncodeToString(nonceBytes), strings.TrimSpace(returnOrigin))
	encodedPayload := base64.RawURLEncoding.EncodeToString([]byte(rawPayload))
	state := encodedPayload + "." + signGoogleState(encodedPayload, jwtSecret)

	params := url.Values{}
	params.Set("client_id", clientID)
	params.Set("redirect_uri", redirectURI)
	params.Set("response_type", "code")
	params.Set("scope", "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email")
	params.Set("access_type", "offline")
	params.Set("prompt", "consent")
	params.Set("include_granted_scopes", "true")
	params.Set("state", state)

	return "https://accounts.google.com/o/oauth2/v2/auth?" + params.Encode(), nil
}

func VerifyGoogleState(state, jwtSecret string) (string, string, error) {
	parts := strings.SplitN(strings.TrimSpace(state), ".", 2)
	if len(parts) != 2 {
		return "", "", fmt.Errorf("invalid OAuth state")
	}
	expected := signGoogleState(parts[0], jwtSecret)
	if !hmac.Equal([]byte(expected), []byte(parts[1])) {
		return "", "", fmt.Errorf("OAuth state signature mismatch")
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", "", fmt.Errorf("corrupt OAuth state")
	}
	fields := strings.Split(string(raw), "|")
	if len(fields) < 3 {
		return "", "", fmt.Errorf("invalid OAuth state payload")
	}
	exp, err := strconv.ParseInt(fields[1], 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return "", "", fmt.Errorf("Google sign-in link expired — please try again")
	}
	uid := SanitizeUserID(fields[0])
	if uid == "" {
		return "", "", fmt.Errorf("invalid user in state")
	}
	returnOrigin := ""
	if len(fields) >= 4 {
		returnOrigin = strings.TrimSpace(fields[3])
	}
	return uid, returnOrigin, nil
}

func (m *Manager) ExchangeGoogleCode(rawUID, code, clientID, clientSecret, redirectURI string) (ConnectorsConfig, error) {
	form := url.Values{}
	form.Set("code", code)
	form.Set("client_id", clientID)
	form.Set("client_secret", clientSecret)
	form.Set("redirect_uri", redirectURI)
	form.Set("grant_type", "authorization_code")

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.PostForm("https://oauth2.googleapis.com/token", form)
	if err != nil {
		return defaultConnectors(), fmt.Errorf("Google token exchange failed: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))

	var tok struct {
		AccessToken  string `json:"access_token"`
		RefreshToken string `json:"refresh_token"`
		ExpiresIn    int    `json:"expires_in"`
		Error        string `json:"error"`
		ErrorDesc    string `json:"error_description"`
	}
	_ = json.Unmarshal(body, &tok)
	if resp.StatusCode >= 400 || tok.AccessToken == "" {
		msg := tok.ErrorDesc
		if msg == "" {
			msg = tok.Error
		}
		if msg == "" {
			msg = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return defaultConnectors(), fmt.Errorf("Google authorization failed: %s", msg)
	}

	// Fetch connected Google account email
	googleEmail := ""
	uReq, _ := http.NewRequest("GET", "https://www.googleapis.com/oauth2/v2/userinfo", nil)
	uReq.Header.Set("Authorization", "Bearer "+tok.AccessToken)
	if uResp, uErr := client.Do(uReq); uErr == nil {
		uBody, _ := io.ReadAll(io.LimitReader(uResp.Body, 1<<18))
		uResp.Body.Close()
		var ui struct {
			Email string `json:"email"`
		}
		if json.Unmarshal(uBody, &ui) == nil {
			googleEmail = strings.TrimSpace(ui.Email)
		}
	}

	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultConnectors(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())
	cur.GoogleSheet.GoogleConnected = true
	if googleEmail != "" {
		cur.GoogleSheet.GoogleEmail = googleEmail
	}
	cur.GoogleSheet.AccessToken = tok.AccessToken
	if tok.RefreshToken != "" {
		cur.GoogleSheet.RefreshToken = tok.RefreshToken
	}
	if tok.ExpiresIn <= 0 {
		tok.ExpiresIn = 3500
	}
	cur.GoogleSheet.TokenExpiry = time.Now().UTC().Add(time.Duration(tok.ExpiresIn) * time.Second).Format(time.RFC3339)
	cur.GoogleSheet.LastSyncError = ""
	cur.GoogleSheet.Connected = (cur.GoogleSheet.GoogleConnected && cur.GoogleSheet.SpreadsheetID != "") || cur.GoogleSheet.WebhookURL != ""
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	return cur, writeJSONAtomic(path, cur)
}

func (m *Manager) DisconnectGoogle(rawUID string) (ConnectorsConfig, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultConnectors(), err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())
	oldToken := cur.GoogleSheet.RefreshToken
	if oldToken == "" {
		oldToken = cur.GoogleSheet.AccessToken
	}
	cur.GoogleSheet.GoogleConnected = false
	cur.GoogleSheet.GoogleEmail = ""
	cur.GoogleSheet.AccessToken = ""
	cur.GoogleSheet.RefreshToken = ""
	cur.GoogleSheet.TokenExpiry = ""
	cur.GoogleSheet.SpreadsheetID = ""
	cur.GoogleSheet.SpreadsheetURL = ""
	cur.GoogleSheet.LastSyncError = ""
	cur.GoogleSheet.Connected = cur.GoogleSheet.WebhookURL != ""
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	if oldToken != "" {
		go func(tok string) {
			c := &http.Client{Timeout: 5 * time.Second}
			_, _ = c.PostForm("https://oauth2.googleapis.com/revoke", url.Values{"token": {tok}})
		}(oldToken)
	}

	return cur, writeJSONAtomic(path, cur)
}

func (m *Manager) getFreshGoogleToken(rawUID, clientID, clientSecret string) (string, error) {
	cfg, err := m.GetConnectors(rawUID)
	if err != nil || !cfg.GoogleSheet.GoogleConnected {
		return "", fmt.Errorf("Google account is not connected")
	}
	if cfg.GoogleSheet.AccessToken != "" && cfg.GoogleSheet.TokenExpiry != "" {
		if exp, parseErr := time.Parse(time.RFC3339, cfg.GoogleSheet.TokenExpiry); parseErr == nil {
			if time.Until(exp) > 2*time.Minute {
				return cfg.GoogleSheet.AccessToken, nil
			}
		}
	}
	if cfg.GoogleSheet.RefreshToken == "" {
		return "", fmt.Errorf("Google session expired — please click Continue with Google to reconnect")
	}
	if clientID == "" || clientSecret == "" {
		return "", fmt.Errorf("Google OAuth credentials missing on server")
	}

	form := url.Values{}
	form.Set("client_id", clientID)
	form.Set("client_secret", clientSecret)
	form.Set("refresh_token", cfg.GoogleSheet.RefreshToken)
	form.Set("grant_type", "refresh_token")

	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.PostForm("https://oauth2.googleapis.com/token", form)
	if err != nil {
		return "", fmt.Errorf("failed to refresh Google token: %w", err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<18))

	var tok struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
		Error       string `json:"error"`
		ErrorDesc   string `json:"error_description"`
	}
	_ = json.Unmarshal(body, &tok)
	if resp.StatusCode >= 400 || tok.AccessToken == "" {
		msg := tok.ErrorDesc
		if msg == "" {
			msg = tok.Error
		}
		return "", fmt.Errorf("Google token refresh failed (%s) — reconnect Google", msg)
	}

	uid, dir, dirErr := m.userDir(rawUID)
	if dirErr == nil {
		l := m.userLock(uid)
		l.Lock()
		path := filepath.Join(dir, "connectors.json")
		cur := readJSONFile(path, defaultConnectors())
		cur.GoogleSheet.AccessToken = tok.AccessToken
		if tok.ExpiresIn <= 0 {
			tok.ExpiresIn = 3500
		}
		cur.GoogleSheet.TokenExpiry = time.Now().UTC().Add(time.Duration(tok.ExpiresIn) * time.Second).Format(time.RFC3339)
		_ = writeJSONAtomic(path, cur)
		l.Unlock()
	}
	return tok.AccessToken, nil
}

// ---------------- ONE-CLICK ORGANIZED GOOGLE SHEET CREATOR ----------------

func (m *Manager) CreateOrganizedGoogleSheet(rawUID, customTitle, clientID, clientSecret string) (ConnectorsConfig, error) {
	accessToken, err := m.getFreshGoogleToken(rawUID, clientID, clientSecret)
	if err != nil {
		return defaultConnectors(), err
	}

	title := clipText(strings.TrimSpace(customTitle), 100)
	if title == "" {
		biz := ""
		if u, d, dErr := m.userDir(rawUID); dErr == nil {
			l := m.userLock(u)
			l.RLock()
			prof := readJSONFile(filepath.Join(d, "profile.json"), defaultProfile())
			l.RUnlock()
			biz = strings.TrimSpace(prof.BusinessName)
		}
		if biz == "" || strings.EqualFold(biz, "My Business") {
			title = "Whape Business Tracker"
		} else {
			title = biz + " — Whape Tracker"
		}
	}

	// Step 1: Create a clean 4-tab organized spreadsheet (Summary, Bookings, Customer Answers, Leads)
	createBody := map[string]any{
		"properties": map[string]any{
			"title": title,
		},
		"sheets": []map[string]any{
			{
				"properties": map[string]any{
					"sheetId":  0,
					"title":    "Summary",
					"tabColor": map[string]any{"red": 0.07, "green": 0.55, "blue": 0.29},
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
			{
				"properties": map[string]any{
					"sheetId":  1,
					"title":    "Bookings",
					"tabColor": map[string]any{"red": 0.15, "green": 0.83, "blue": 0.40},
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
			{
				"properties": map[string]any{
					"sheetId":  2,
					"title":    "Customer Answers",
					"tabColor": map[string]any{"red": 0.15, "green": 0.39, "blue": 0.92},
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
			{
				"properties": map[string]any{
					"sheetId":  3,
					"title":    "Leads",
					"tabColor": map[string]any{"red": 0.96, "green": 0.62, "blue": 0.04},
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
			{
				"properties": map[string]any{
					"sheetId":  4,
					"title":    "Automations & Media",
					"tabColor": map[string]any{"red": 0.49, "green": 0.23, "blue": 0.93},
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
		},
	}

	client := &http.Client{Timeout: 20 * time.Second}
	b, _ := json.Marshal(createBody)
	req, _ := http.NewRequest("POST", "https://sheets.googleapis.com/v4/spreadsheets", bytes.NewReader(b))
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return defaultConnectors(), fmt.Errorf("failed to create Google Sheet: %w", err)
	}
	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	resp.Body.Close()

	var created struct {
		SpreadsheetID  string `json:"spreadsheetId"`
		SpreadsheetURL string `json:"spreadsheetUrl"`
		Error          *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	_ = json.Unmarshal(respBody, &created)
	if resp.StatusCode >= 400 || created.SpreadsheetID == "" {
		msg := fmt.Sprintf("HTTP %d", resp.StatusCode)
		if created.Error != nil && created.Error.Message != "" {
			msg = created.Error.Message
		}
		return defaultConnectors(), fmt.Errorf("Google Sheets API error: %s", msg)
	}

	// Step 2: Populate Summary dashboard (with live Google Sheets formulas) + headers on all tabs
	createdDate := time.Now().UTC().Format("2006-01-02 15:04 UTC")
	valuesPayload := map[string]any{
		"valueInputOption": "USER_ENTERED",
		"data": []map[string]any{
			{
				"range": "Summary!A1:C10",
				"values": [][]any{
					{title, "Whape Google Sheets Database", ""},
					{"Created", createdDate, ""},
					{"", "", ""},
					{"Section", "Total Records", "Tab"},
					{"Bookings & Appointments", "=MAX(0,COUNTA(Bookings!A:A)-1)", "Bookings"},
					{"Customer Answers", "=MAX(0,COUNTA('Customer Answers'!A:A)-1)", "Customer Answers"},
					{"WhatsApp Leads", "=MAX(0,COUNTA(Leads!A:A)-1)", "Leads"},
					{"Automations & Client Media", "=MAX(0,COUNTA('Automations & Media'!A:A)-1)", "Automations & Media"},
					{"Total Records", "=SUM(B5:B8)+SUM(B10:B30)", "All Tabs"},
				},
			},
			{
				"range": "Bookings!A1:G1",
				"values": [][]any{
					{"Timestamp", "Customer", "Phone", "Workflow", "Slot / Service", "Details", "Status"},
				},
			},
			{
				"range": "'Customer Answers'!A1:G1",
				"values": [][]any{
					{"Timestamp", "Customer", "Phone", "Workflow", "Question", "Answer", "Status"},
				},
			},
			{
				"range": "Leads!A1:G1",
				"values": [][]any{
					{"Timestamp", "Customer", "Phone", "Tag", "Message", "Source", "Status"},
				},
			},
			{
				"range": "'Automations & Media'!A1:I1",
				"values": [][]any{
					{"Timestamp", "Customer", "Phone", "Automation", "Field / Item", "Value / Details", "Image / Media URL", "Image Preview", "Status"},
				},
			},
		},
	}
	vb, _ := json.Marshal(valuesPayload)
	vReq, _ := http.NewRequest("POST", fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s/values:batchUpdate", url.PathEscape(created.SpreadsheetID)), bytes.NewReader(vb))
	vReq.Header.Set("Authorization", "Bearer "+accessToken)
	vReq.Header.Set("Content-Type", "application/json")
	if vResp, vErr := client.Do(vReq); vErr == nil {
		vResp.Body.Close()
	}

	// Step 3: Style header rows, summary banner, row heights, and clean column widths
	headerBg := map[string]any{"red": 0.09, "green": 0.09, "blue": 0.08}
	greenBg := map[string]any{"red": 0.07, "green": 0.55, "blue": 0.29}
	softBg := map[string]any{"red": 0.96, "green": 0.96, "blue": 0.94}
	whiteText := map[string]any{"red": 1.0, "green": 1.0, "blue": 1.0}

	styleHeaderReq := func(sheetID int) map[string]any {
		return map[string]any{
			"repeatCell": map[string]any{
				"range": map[string]any{
					"sheetId":          sheetID,
					"startRowIndex":    0,
					"endRowIndex":      1,
					"startColumnIndex": 0,
					"endColumnIndex":   7,
				},
				"cell": map[string]any{
					"userEnteredFormat": map[string]any{
						"backgroundColor":   headerBg,
						"verticalAlignment": "MIDDLE",
						"textFormat": map[string]any{
							"foregroundColor": whiteText,
							"bold":            true,
							"fontSize":        10,
						},
					},
				},
				"fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
			},
		}
	}

	colWidthReq := func(sheetID, startCol, endCol, px int) map[string]any {
		return map[string]any{
			"updateDimensionProperties": map[string]any{
				"range": map[string]any{
					"sheetId":    sheetID,
					"dimension":  "COLUMNS",
					"startIndex": startCol,
					"endIndex":   endCol,
				},
				"properties": map[string]any{"pixelSize": px},
				"fields":     "pixelSize",
			},
		}
	}

	rowHeightReq := func(sheetID int) map[string]any {
		return map[string]any{
			"updateDimensionProperties": map[string]any{
				"range": map[string]any{
					"sheetId":    sheetID,
					"dimension":  "ROWS",
					"startIndex": 0,
					"endIndex":   1,
				},
				"properties": map[string]any{"pixelSize": 34},
				"fields":     "pixelSize",
			},
		}
	}

	formatBody := map[string]any{
		"requests": []map[string]any{
			// Summary title banner (row 1 green)
			{
				"repeatCell": map[string]any{
					"range": map[string]any{
						"sheetId":          0,
						"startRowIndex":    0,
						"endRowIndex":      1,
						"startColumnIndex": 0,
						"endColumnIndex":   3,
					},
					"cell": map[string]any{
						"userEnteredFormat": map[string]any{
							"backgroundColor":   greenBg,
							"verticalAlignment": "MIDDLE",
							"textFormat": map[string]any{
								"foregroundColor": whiteText,
								"bold":            true,
								"fontSize":        12,
							},
						},
					},
					"fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
				},
			},
			// Summary table header (row 4 dark)
			{
				"repeatCell": map[string]any{
					"range": map[string]any{
						"sheetId":          0,
						"startRowIndex":    3,
						"endRowIndex":      4,
						"startColumnIndex": 0,
						"endColumnIndex":   3,
					},
					"cell": map[string]any{
						"userEnteredFormat": map[string]any{
							"backgroundColor":   headerBg,
							"verticalAlignment": "MIDDLE",
							"textFormat": map[string]any{
								"foregroundColor": whiteText,
								"bold":            true,
							},
						},
					},
					"fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
				},
			},
			// Summary Total row (row 9 bold soft fill)
			{
				"repeatCell": map[string]any{
					"range": map[string]any{
						"sheetId":          0,
						"startRowIndex":    8,
						"endRowIndex":      9,
						"startColumnIndex": 0,
						"endColumnIndex":   3,
					},
					"cell": map[string]any{
						"userEnteredFormat": map[string]any{
							"backgroundColor": softBg,
							"textFormat":      map[string]any{"bold": true},
						},
					},
					"fields": "userEnteredFormat(backgroundColor,textFormat)",
				},
			},
			rowHeightReq(0),
			colWidthReq(0, 0, 1, 240),
			colWidthReq(0, 1, 2, 180),
			colWidthReq(0, 2, 3, 200),

			// Bookings tab styling
			styleHeaderReq(1),
			rowHeightReq(1),
			colWidthReq(1, 0, 1, 165),
			colWidthReq(1, 1, 4, 155),
			colWidthReq(1, 4, 6, 220),
			colWidthReq(1, 6, 7, 120),

			// Customer Answers tab styling
			styleHeaderReq(2),
			rowHeightReq(2),
			colWidthReq(2, 0, 1, 165),
			colWidthReq(2, 1, 4, 155),
			colWidthReq(2, 4, 6, 240),
			colWidthReq(2, 6, 7, 120),

			// Leads tab styling
			styleHeaderReq(3),
			rowHeightReq(3),
			colWidthReq(3, 0, 1, 165),
			colWidthReq(3, 1, 4, 150),
			colWidthReq(3, 4, 5, 280),
			colWidthReq(3, 5, 7, 130),

			// Automations & Media tab styling (9 columns including Image URL + Preview)
			{
				"repeatCell": map[string]any{
					"range": map[string]any{
						"sheetId":          4,
						"startRowIndex":    0,
						"endRowIndex":      1,
						"startColumnIndex": 0,
						"endColumnIndex":   9,
					},
					"cell": map[string]any{
						"userEnteredFormat": map[string]any{
							"backgroundColor":   headerBg,
							"verticalAlignment": "MIDDLE",
							"textFormat": map[string]any{
								"foregroundColor": whiteText,
								"bold":            true,
								"fontSize":        10,
							},
						},
					},
					"fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
				},
			},
			rowHeightReq(4),
			colWidthReq(4, 0, 1, 165),
			colWidthReq(4, 1, 4, 150),
			colWidthReq(4, 4, 6, 220),
			colWidthReq(4, 6, 7, 230),
			colWidthReq(4, 7, 8, 120),
			colWidthReq(4, 8, 9, 120),
		},
	}
	fb, _ := json.Marshal(formatBody)
	fReq, _ := http.NewRequest("POST", fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s:batchUpdate", url.PathEscape(created.SpreadsheetID)), bytes.NewReader(fb))
	fReq.Header.Set("Authorization", "Bearer "+accessToken)
	fReq.Header.Set("Content-Type", "application/json")
	if fResp, fErr := client.Do(fReq); fErr == nil {
		fResp.Body.Close()
	}

	// Step 4: Save spreadsheet details into connectors.json
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return defaultConnectors(), err
	}
	l := m.userLock(uid)
	l.Lock()

	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())
	cur.GoogleSheet.SheetName = title
	cur.GoogleSheet.SpreadsheetID = created.SpreadsheetID
	cur.GoogleSheet.SpreadsheetURL = created.SpreadsheetURL
	cur.GoogleSheet.SheetURL = created.SpreadsheetURL
	cur.GoogleSheet.Connected = true
	cur.GoogleSheet.LastSyncError = ""
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	savedModules := append([]SheetModuleSpec{}, cur.GoogleSheet.CustomModules...)
	writeErr := writeJSONAtomic(path, cur)
	l.Unlock()
	if writeErr != nil {
		return cur, writeErr
	}
	// If AI Builder already planned custom business modules before Google was connected, provision them now!
	if len(savedModules) > 0 {
		_, _, _ = m.ProvisionCustomSheetModules(rawUID, savedModules, clientID, clientSecret)
		if refreshed, rErr := m.GetConnectors(rawUID); rErr == nil {
			return refreshed, nil
		}
	}
	return cur, nil
}

func sanitizeSheetTabName(raw string) string {
	s := strings.TrimSpace(raw)
	for _, bad := range []string{":", "\\", "/", "?", "*", "[", "]", "'"} {
		s = strings.ReplaceAll(s, bad, " ")
	}
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > 36 {
		s = strings.TrimSpace(s[:36])
	}
	return s
}

func tabAccentRGB(name string) map[string]any {
	switch strings.ToLower(strings.TrimSpace(name)) {
	case "blue":
		return map[string]any{"red": 0.15, "green": 0.39, "blue": 0.92}
	case "amber":
		return map[string]any{"red": 0.96, "green": 0.62, "blue": 0.04}
	case "violet":
		return map[string]any{"red": 0.49, "green": 0.23, "blue": 0.93}
	case "rose":
		return map[string]any{"red": 0.88, "green": 0.11, "blue": 0.28}
	case "teal":
		return map[string]any{"red": 0.05, "green": 0.58, "blue": 0.53}
	default:
		return map[string]any{"red": 0.06, "green": 0.62, "blue": 0.35}
	}
}

func colIndexToLetter(n int) string {
	if n < 1 {
		return "A"
	}
	res := ""
	for n > 0 {
		n--
		res = string(rune('A'+(n%26))) + res
		n /= 26
	}
	return res
}

// ProvisionCustomSheetModules saves custom business-specific CRM sheet modules and,
// when Google Sheets is connected, dynamically creates the tabs, headers, styling,
// and Summary COUNTA rows inside the user's live Google Sheet!
func (m *Manager) ProvisionCustomSheetModules(rawUID string, modules []SheetModuleSpec, clientID, clientSecret string) ([]string, string, error) {
	cleaned := make([]SheetModuleSpec, 0, len(modules))
	seenTab := map[string]bool{}
	for _, mod := range modules {
		tab := sanitizeSheetTabName(mod.TabName)
		if tab == "" || seenTab[strings.ToLower(tab)] {
			continue
		}
		seenTab[strings.ToLower(tab)] = true
		cols := make([]string, 0, len(mod.Columns))
		seenCol := map[string]bool{}
		for _, c := range mod.Columns {
			cc := clipText(strings.TrimSpace(c), 42)
			if cc != "" && !seenCol[strings.ToLower(cc)] {
				seenCol[strings.ToLower(cc)] = true
				cols = append(cols, cc)
			}
			if len(cols) >= 14 {
				break
			}
		}
		if len(cols) == 0 {
			cols = []string{"Timestamp", "Client Name", "Phone", "Details", "Status"}
		}
		cleaned = append(cleaned, SheetModuleSpec{
			TabName:     tab,
			Description: clipText(strings.TrimSpace(mod.Description), 140),
			Columns:     cols,
			AccentColor: strings.TrimSpace(mod.AccentColor),
		})
		if len(cleaned) >= 8 {
			break
		}
	}
	if len(cleaned) == 0 {
		return nil, "", nil
	}

	// 1. Always merge & persist into connectors.json (so even if Google isn't connected yet, schema is ready!)
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, "", err
	}
	l := m.userLock(uid)
	l.Lock()
	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())
	existingIdx := map[string]int{}
	for i, ex := range cur.GoogleSheet.CustomModules {
		existingIdx[strings.ToLower(ex.TabName)] = i
	}
	for _, mod := range cleaned {
		key := strings.ToLower(mod.TabName)
		if idx, ok := existingIdx[key]; ok {
			mod.Provisioned = cur.GoogleSheet.CustomModules[idx].Provisioned
			cur.GoogleSheet.CustomModules[idx] = mod
		} else {
			cur.GoogleSheet.CustomModules = append(cur.GoogleSheet.CustomModules, mod)
			existingIdx[key] = len(cur.GoogleSheet.CustomModules) - 1
		}
	}
	if len(cur.GoogleSheet.CustomModules) > 20 {
		cur.GoogleSheet.CustomModules = cur.GoogleSheet.CustomModules[len(cur.GoogleSheet.CustomModules)-20:]
	}
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	_ = writeJSONAtomic(path, cur)
	googleLinked := cur.GoogleSheet.GoogleConnected
	spreadsheetID := cur.GoogleSheet.SpreadsheetID
	spreadsheetURL := cur.GoogleSheet.SpreadsheetURL
	l.Unlock()

	if !googleLinked {
		return nil, "", nil
	}

	// Auto-create base spreadsheet if Google is linked but spreadsheet missing
	if spreadsheetID == "" {
		createdCfg, cErr := m.CreateOrganizedGoogleSheet(rawUID, "", clientID, clientSecret)
		if cErr != nil {
			return nil, "", cErr
		}
		spreadsheetID = createdCfg.GoogleSheet.SpreadsheetID
		spreadsheetURL = createdCfg.GoogleSheet.SpreadsheetURL
	}

	accessToken, tokErr := m.getFreshGoogleToken(rawUID, clientID, clientSecret)
	if tokErr != nil {
		return nil, spreadsheetURL, tokErr
	}

	client := &http.Client{Timeout: 20 * time.Second}

	// 2. Inspect existing tabs in the user's live Google Sheet
	metaURL := fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s?fields=sheets.properties(sheetId,title),spreadsheetUrl", url.PathEscape(spreadsheetID))
	metaReq, _ := http.NewRequest("GET", metaURL, nil)
	metaReq.Header.Set("Authorization", "Bearer "+accessToken)
	metaResp, mErr := client.Do(metaReq)
	if mErr != nil {
		return nil, spreadsheetURL, mErr
	}
	metaBytes, _ := io.ReadAll(io.LimitReader(metaResp.Body, 1<<19))
	metaResp.Body.Close()
	if metaResp.StatusCode >= 400 {
		return nil, spreadsheetURL, fmt.Errorf("could not inspect Google Sheet (HTTP %d)", metaResp.StatusCode)
	}
	var meta struct {
		SpreadsheetURL string `json:"spreadsheetUrl"`
		Sheets         []struct {
			Properties struct {
				SheetID int    `json:"sheetId"`
				Title   string `json:"title"`
			} `json:"properties"`
		} `json:"sheets"`
	}
	_ = json.Unmarshal(metaBytes, &meta)
	if meta.SpreadsheetURL != "" {
		spreadsheetURL = meta.SpreadsheetURL
	}

	existingTabs := map[string]int{}
	for _, sh := range meta.Sheets {
		existingTabs[strings.ToLower(strings.TrimSpace(sh.Properties.Title))] = sh.Properties.SheetID
	}

	// 3. Create any missing business-specific tabs
	var addReqs []map[string]any
	var toCreate []SheetModuleSpec
	for _, mod := range cleaned {
		if _, exists := existingTabs[strings.ToLower(mod.TabName)]; exists {
			continue
		}
		toCreate = append(toCreate, mod)
		addReqs = append(addReqs, map[string]any{
			"addSheet": map[string]any{
				"properties": map[string]any{
					"title":    mod.TabName,
					"tabColor": tabAccentRGB(mod.AccentColor),
					"gridProperties": map[string]any{
						"frozenRowCount": 1,
					},
				},
			},
		})
	}

	newTabIDs := map[string]int{}
	if len(addReqs) > 0 {
		ab, _ := json.Marshal(map[string]any{"requests": addReqs})
		aReq, _ := http.NewRequest("POST", fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s:batchUpdate", url.PathEscape(spreadsheetID)), bytes.NewReader(ab))
		aReq.Header.Set("Authorization", "Bearer "+accessToken)
		aReq.Header.Set("Content-Type", "application/json")
		aResp, aErr := client.Do(aReq)
		if aErr != nil {
			return nil, spreadsheetURL, aErr
		}
		aBytes, _ := io.ReadAll(io.LimitReader(aResp.Body, 1<<19))
		aResp.Body.Close()
		if aResp.StatusCode >= 400 {
			return nil, spreadsheetURL, fmt.Errorf("failed creating custom tabs (HTTP %d)", aResp.StatusCode)
		}
		var addOut struct {
			Replies []struct {
				AddSheet *struct {
					Properties struct {
						SheetID int    `json:"sheetId"`
						Title   string `json:"title"`
					} `json:"properties"`
				} `json:"addSheet"`
			} `json:"replies"`
		}
		_ = json.Unmarshal(aBytes, &addOut)
		for _, rep := range addOut.Replies {
			if rep.AddSheet != nil {
				newTabIDs[strings.ToLower(rep.AddSheet.Properties.Title)] = rep.AddSheet.Properties.SheetID
			}
		}
	}

	// 4. Write headers & style newly created tabs + append Summary COUNTA links
	var valueData []map[string]any
	var styleReqs []map[string]any
	var summaryRows [][]any
	headerBg := map[string]any{"red": 0.09, "green": 0.09, "blue": 0.08}
	whiteText := map[string]any{"red": 1.0, "green": 1.0, "blue": 1.0}

	applied := make([]string, 0, len(cleaned))
	for _, mod := range cleaned {
		applied = append(applied, mod.TabName)
		sid, wasCreated := newTabIDs[strings.ToLower(mod.TabName)]
		if !wasCreated {
			continue
		}
		rowAny := make([]any, len(mod.Columns))
		for i, c := range mod.Columns {
			rowAny[i] = c
		}
		endCol := colIndexToLetter(len(mod.Columns))
		valueData = append(valueData, map[string]any{
			"range":  fmt.Sprintf("'%s'!A1:%s1", mod.TabName, endCol),
			"values": [][]any{rowAny},
		})
		summaryRows = append(summaryRows, []any{
			mod.TabName,
			fmt.Sprintf("=MAX(0,COUNTA('%s'!A:A)-1)", mod.TabName),
			mod.TabName,
		})
		styleReqs = append(styleReqs,
			map[string]any{
				"repeatCell": map[string]any{
					"range": map[string]any{
						"sheetId":          sid,
						"startRowIndex":    0,
						"endRowIndex":      1,
						"startColumnIndex": 0,
						"endColumnIndex":   len(mod.Columns),
					},
					"cell": map[string]any{
						"userEnteredFormat": map[string]any{
							"backgroundColor":   headerBg,
							"verticalAlignment": "MIDDLE",
							"textFormat": map[string]any{
								"foregroundColor": whiteText,
								"bold":            true,
								"fontSize":        10,
							},
						},
					},
					"fields": "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
				},
			},
			map[string]any{
				"updateDimensionProperties": map[string]any{
					"range": map[string]any{
						"sheetId":    sid,
						"dimension":  "ROWS",
						"startIndex": 0,
						"endIndex":   1,
					},
					"properties": map[string]any{"pixelSize": 34},
					"fields":     "pixelSize",
				},
			},
			map[string]any{
				"updateDimensionProperties": map[string]any{
					"range": map[string]any{
						"sheetId":    sid,
						"dimension":  "COLUMNS",
						"startIndex": 0,
						"endIndex":   len(mod.Columns),
					},
					"properties": map[string]any{"pixelSize": 175},
					"fields":     "pixelSize",
				},
			},
		)
	}

	if len(valueData) > 0 {
		vb, _ := json.Marshal(map[string]any{
			"valueInputOption": "USER_ENTERED",
			"data":             valueData,
		})
		vReq, _ := http.NewRequest("POST", fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s/values:batchUpdate", url.PathEscape(spreadsheetID)), bytes.NewReader(vb))
		vReq.Header.Set("Authorization", "Bearer "+accessToken)
		vReq.Header.Set("Content-Type", "application/json")
		if vResp, vErr := client.Do(vReq); vErr == nil {
			vResp.Body.Close()
		}
	}

	if len(styleReqs) > 0 {
		sb, _ := json.Marshal(map[string]any{"requests": styleReqs})
		sReq, _ := http.NewRequest("POST", fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s:batchUpdate", url.PathEscape(spreadsheetID)), bytes.NewReader(sb))
		sReq.Header.Set("Authorization", "Bearer "+accessToken)
		sReq.Header.Set("Content-Type", "application/json")
		if sResp, sErr := client.Do(sReq); sErr == nil {
			sResp.Body.Close()
		}
	}

	if len(summaryRows) > 0 {
		if _, hasSummary := existingTabs["summary"]; hasSummary {
			sumBody, _ := json.Marshal(map[string]any{"values": summaryRows})
			sumURL := fmt.Sprintf("https://sheets.googleapis.com/v4/spreadsheets/%s/values/%s:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE",
				url.PathEscape(spreadsheetID), url.PathEscape("Summary!A:C"))
			sumReq, _ := http.NewRequest("POST", sumURL, bytes.NewReader(sumBody))
			sumReq.Header.Set("Authorization", "Bearer "+accessToken)
			sumReq.Header.Set("Content-Type", "application/json")
			if sumResp, sumErr := client.Do(sumReq); sumErr == nil {
				sumResp.Body.Close()
			}
		}
	}

	// 5. Mark modules as provisioned in connectors.json
	l.Lock()
	cur = readJSONFile(path, defaultConnectors())
	for i := range cur.GoogleSheet.CustomModules {
		if seenTab[strings.ToLower(cur.GoogleSheet.CustomModules[i].TabName)] {
			cur.GoogleSheet.CustomModules[i].Provisioned = true
		}
	}
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	_ = writeJSONAtomic(path, cur)
	l.Unlock()

	return applied, spreadsheetURL, nil
}

// BuildModuleAppsScript produces clean, inspectable Google Apps Script module code
// for the AI-designed business schema (usable standalone or synced live by Whape).
func BuildModuleAppsScript(businessName, domain string, modules []SheetModuleSpec, flows []string) string {
	if strings.TrimSpace(businessName) == "" {
		businessName = "Whape CRM"
	}
	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("// Whape Auto-Generated CRM Module — %s (%s)\n", businessName, domain))
	sb.WriteString("// Auto-executed live when Google Sheets is connected, or run setupWhapeModules() in Apps Script.\n\n")
	sb.WriteString("const WHAPE_MODULES = [\n")
	for _, mod := range modules {
		colJSON, _ := json.Marshal(mod.Columns)
		sb.WriteString(fmt.Sprintf("  { tab: %q, columns: %s },\n", mod.TabName, string(colJSON)))
	}
	sb.WriteString("];\n\n")
	if len(flows) > 0 {
		flowJSON, _ := json.Marshal(flows)
		sb.WriteString(fmt.Sprintf("const ACTIVE_FLOWS = %s;\n\n", string(flowJSON)))
	}
	sb.WriteString(`function setupWhapeModules() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  WHAPE_MODULES.forEach((mod) => {
    let sh = ss.getSheetByName(mod.tab);
    if (!sh) sh = ss.insertSheet(mod.tab);
    sh.getRange(1, 1, 1, mod.columns.length)
      .setValues([mod.columns])
      .setBackground('#171614')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.autoResizeColumns(1, mod.columns.length);
  });
}`)
	return sb.String()
}

// ---------------- LIVE AUTO-ROUTED ROW SYNC ----------------

// PushRowToGoogleSheet routes rows to the right organized tab via Google Sheets API v4
// (or falls back to the optional Apps Script webhook URL if configured).
func (m *Manager) PushRowToGoogleSheet(rawUID string, row SheetRowPayload, clientID, clientSecret string) error {
	cfg, err := m.GetConnectors(rawUID)
	if err != nil || !cfg.GoogleSheet.Connected {
		return fmt.Errorf("Google Sheet not connected")
	}
	if row.Timestamp == "" {
		row.Timestamp = time.Now().UTC().Format("2006-01-02 15:04:05 UTC")
	}

	var pushErr error
	if cfg.GoogleSheet.GoogleConnected && cfg.GoogleSheet.SpreadsheetID != "" {
		pushErr = m.appendViaGoogleAPI(rawUID, cfg.GoogleSheet.SpreadsheetID, row, clientID, clientSecret)
	} else if cfg.GoogleSheet.WebhookURL != "" {
		pushErr = postToAppsScript(cfg.GoogleSheet.WebhookURL, row)
	} else {
		return fmt.Errorf("Create or link a Google Sheet first")
	}

	uid, dir, dirErr := m.userDir(rawUID)
	if dirErr == nil {
		l := m.userLock(uid)
		l.Lock()
		path := filepath.Join(dir, "connectors.json")
		cur := readJSONFile(path, defaultConnectors())
		if pushErr != nil {
			cur.GoogleSheet.LastSyncError = clipText(pushErr.Error(), 180)
		} else {
			cur.GoogleSheet.RowsSynced++
			cur.GoogleSheet.LastSyncedAt = time.Now().UTC().Format(time.RFC3339)
			cur.GoogleSheet.LastSyncError = ""
		}
		_ = writeJSONAtomic(path, cur)
		l.Unlock()
	}

	return pushErr
}

func (m *Manager) appendViaGoogleAPI(rawUID, spreadsheetID string, row SheetRowPayload, clientID, clientSecret string) error {
	accessToken, err := m.getFreshGoogleToken(rawUID, clientID, clientSecret)
	if err != nil {
		return err
	}

	var targetRange string
	var values []any
	if tab := sanitizeSheetTabName(row.TargetTab); tab != "" {
		if len(row.DynamicValues) > 0 {
			endCol := colIndexToLetter(len(row.DynamicValues))
			targetRange = fmt.Sprintf("'%s'!A:%s", tab, endCol)
			values = row.DynamicValues
		} else {
			targetRange = fmt.Sprintf("'%s'!A:G", tab)
			values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.Status}
		}
	} else {
		rowType := strings.ToLower(strings.TrimSpace(row.Type))
		if row.ImageURL != "" && (rowType == "" || rowType == "automation" || rowType == "media" || rowType == "image" || rowType == "order" || rowType == "ticket") {
			rowType = "automation"
		}
		switch rowType {
		case "question":
			targetRange = "'Customer Answers'!A:G"
			values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.Status}
		case "lead":
			targetRange = "Leads!A:G"
			tag := row.Field
			if tag == "" {
				tag = "Lead"
			}
			src := row.Workflow
			if src == "" {
				src = "WhatsApp"
			}
			values = []any{row.Timestamp, row.Customer, row.Phone, tag, row.Answer, src, row.Status}
		case "automation", "order", "ticket", "media", "image":
			targetRange = "'Automations & Media'!A:I"
			imgFormula := ""
			if u := strings.TrimSpace(row.ImageURL); strings.HasPrefix(strings.ToLower(u), "https://") || strings.HasPrefix(strings.ToLower(u), "http://") {
				safeURL := strings.ReplaceAll(u, `"`, "")
				imgFormula = fmt.Sprintf(`=HYPERLINK("%s","Open Image")`, safeURL)
			}
			values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.ImageURL, imgFormula, row.Status}
		default: // "booking", "test"
			targetRange = "Bookings!A:G"
			values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.Status}
		}
	}

	doAppend := func() (int, string, error) {
		body, _ := json.Marshal(map[string]any{
			"values": [][]any{values},
		})
		endpoint := fmt.Sprintf(
			"https://sheets.googleapis.com/v4/spreadsheets/%s/values/%s:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE",
			url.PathEscape(spreadsheetID),
			url.PathEscape(targetRange),
		)
		req, err := http.NewRequest("POST", endpoint, bytes.NewReader(body))
		if err != nil {
			return 0, "", err
		}
		req.Header.Set("Authorization", "Bearer "+accessToken)
		req.Header.Set("Content-Type", "application/json")

		client := &http.Client{Timeout: 12 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			return 0, "", err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 400 {
			errBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
			var gErr struct {
				Error *struct {
					Message string `json:"message"`
				} `json:"error"`
			}
			_ = json.Unmarshal(errBody, &gErr)
			msg := fmt.Sprintf("HTTP %d", resp.StatusCode)
			if gErr.Error != nil && gErr.Error.Message != "" {
				msg = gErr.Error.Message
			}
			return resp.StatusCode, msg, fmt.Errorf("Google Sheets API: %s", msg)
		}
		return resp.StatusCode, "", nil
	}

	status, errMsg, appendErr := doAppend()
	// Auto-create missing custom tab (e.g., "Support Tickets") and retry once
	if appendErr != nil && status == 400 && strings.Contains(strings.ToLower(errMsg), "unable to parse range") {
		if customTab := sanitizeSheetTabName(row.TargetTab); customTab != "" {
			_, _, provErr := m.ProvisionCustomSheetModules(rawUID, []SheetModuleSpec{{
				TabName:     customTab,
				Description: "Auto-created by Whape automation",
				Columns:     []string{"Timestamp", "Customer", "Phone", "Workflow", "Field", "Details", "Status"},
				AccentColor: "green",
			}}, clientID, clientSecret)
			if provErr == nil {
				_, _, retryErr := doAppend()
				return retryErr
			}
		}
	}
	return appendErr
}

func postToAppsScript(webhookURL string, row SheetRowPayload) error {
	payload, err := json.Marshal(row)
	if err != nil {
		return err
	}
	req, err := http.NewRequest("POST", webhookURL, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return fmt.Errorf("Google Sheet returned status %d", resp.StatusCode)
	}
	return nil
}
