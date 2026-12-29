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
	RowsSynced      int    `json:"rowsSynced"`
	LastSyncedAt    string `json:"lastSyncedAt,omitempty"`
	LastSyncError   string `json:"lastSyncError,omitempty"`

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
	UpdatedAt     string                 `json:"updatedAt"`
}

// Safe returns a copy with private Google OAuth tokens stripped for HTTP JSON responses.
func (c ConnectorsConfig) Safe() ConnectorsConfig {
	out := c
	out.GoogleSheet.AccessToken = ""
	out.GoogleSheet.RefreshToken = ""
	out.GoogleSheet.TokenExpiry = ""
	return out
}

type SheetRowPayload struct {
	Timestamp string `json:"timestamp"`
	Type      string `json:"type"` // "booking" | "question" | "lead" | "automation" | "media" | "test"
	Workflow  string `json:"workflow"`
	Customer  string `json:"customer"`
	Phone     string `json:"phone"`
	Field     string `json:"field"`
	Answer    string `json:"answer"`
	ImageURL  string `json:"imageUrl,omitempty"`
	Status    string `json:"status"`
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
					{"Bookings & Appointments", "=COUNTA(Bookings!A2:A)", "Bookings"},
					{"Customer Answers", "=COUNTA('Customer Answers'!A2:A)", "Customer Answers"},
					{"WhatsApp Leads", "=COUNTA(Leads!A2:A)", "Leads"},
					{"Automations & Client Media", "=COUNTA('Automations & Media'!A2:A)", "Automations & Media"},
					{"Total Records", "=SUM(B5:B8)", "All Tabs"},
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
	defer l.Unlock()

	path := filepath.Join(dir, "connectors.json")
	cur := readJSONFile(path, defaultConnectors())
	cur.GoogleSheet.SheetName = title
	cur.GoogleSheet.SpreadsheetID = created.SpreadsheetID
	cur.GoogleSheet.SpreadsheetURL = created.SpreadsheetURL
	cur.GoogleSheet.SheetURL = created.SpreadsheetURL
	cur.GoogleSheet.Connected = true
	cur.GoogleSheet.LastSyncError = ""
	cur.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	return cur, writeJSONAtomic(path, cur)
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
			imgFormula = fmt.Sprintf(`=IMAGE("%s")`, safeURL)
		}
		values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.ImageURL, imgFormula, row.Status}
	default: // "booking", "test"
		targetRange = "Bookings!A:G"
		values = []any{row.Timestamp, row.Customer, row.Phone, row.Workflow, row.Field, row.Answer, row.Status}
	}

	body, _ := json.Marshal(map[string]any{
		"values": [][]any{values},
	})
	endpoint := fmt.Sprintf(
		"https://sheets.googleapis.com/v4/spreadsheets/%s/values/%s:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS",
		url.PathEscape(spreadsheetID),
		url.PathEscape(targetRange),
	)
	req, err := http.NewRequest("POST", endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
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
		if gErr.Error != nil && gErr.Error.Message != "" {
			return fmt.Errorf("Google Sheets API: %s", gErr.Error.Message)
		}
		return fmt.Errorf("Google Sheets API returned HTTP %d", resp.StatusCode)
	}
	return nil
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
