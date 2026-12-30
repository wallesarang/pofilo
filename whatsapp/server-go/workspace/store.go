package workspace

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	MaxAutomations     = 100000
	MaxProducts        = 10000
	MaxContacts        = 20000
	MaxBroadcasts      = 1000
	MaxTeamMembers     = 200
	MaxCommunities     = 200
	MaxKeywordsPerRule = 40
	MaxUpdatesPerComm  = 100
	MaxMessageLength   = 4000
)

func clipText(raw string, max int) string {
	s := strings.TrimSpace(raw)
	if max <= 0 || len(s) <= max {
		return s
	}
	return s[:max]
}

func safeHTTPURL(raw string) string {
	s := strings.TrimSpace(raw)
	if s == "" {
		return ""
	}
	u, err := url.Parse(s)
	if err != nil {
		return ""
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return ""
	}
	if u.Host == "" {
		return ""
	}
	return clipText(u.String(), 500)
}

var safeUserRegex = regexp.MustCompile(`[^a-zA-Z0-9_-]`)
var digitsOnlyRegex = regexp.MustCompile(`\D`)

func SanitizeUserID(raw string) string {
	clean := safeUserRegex.ReplaceAllString(strings.TrimSpace(raw), "_")
	if clean == "" || clean == "." || clean == ".." {
		return ""
	}
	return clean
}

func NormalizePhone(raw string) string {
	digits := digitsOnlyRegex.ReplaceAllString(strings.TrimSpace(raw), "")
	if strings.HasPrefix(digits, "0") {
		digits = digits[1:]
	}
	if len(digits) == 10 {
		digits = "91" + digits
	}
	if digits == "" {
		return ""
	}
	return "+" + digits
}

func newID(prefix string) string {
	b := make([]byte, 5)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s_%s", prefix, hex.EncodeToString(b))
}

// ---------------- DATA MODELS (Per-user JSON files on VPS) ----------------

type PlatformLink struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Platform  string `json:"platform"` // "Shopify" | "Cloudflare" | "Custom Store" | "REST API" | "Other"
	URL       string `json:"url"`
	APIKey    string `json:"apiKey,omitempty"`
	CreatedAt string `json:"createdAt,omitempty"`
}

type BusinessProfile struct {
	BusinessName   string         `json:"businessName"`
	BusinessType   string         `json:"businessType"`
	WelcomeEnabled bool           `json:"welcomeEnabled"`
	WelcomeMessage string         `json:"welcomeMessage"`
	DailySafeCap   int            `json:"dailySafeCap"`
	PlatformLinks  []PlatformLink `json:"platformLinks,omitempty"`
	UpdatedAt      string         `json:"updatedAt"`
}

type FlowPosition struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type FlowEdge struct {
	ID           string `json:"id"`
	Source       string `json:"source"`
	SourceHandle string `json:"sourceHandle,omitempty"`
	Target       string `json:"target"`
	TargetHandle string `json:"targetHandle,omitempty"`
}

type FlowStep struct {
	ID     string         `json:"id"`
	Type   string         `json:"type"` // "reply" | "list_menu" | "ai_reply" | "booking" | "question" | "product" | "delay" | "condition" | "tag" | "notify_team" | "payment"
	Title  string         `json:"title"`
	Pos    *FlowPosition  `json:"pos,omitempty"`
	Config map[string]any `json:"config,omitempty"`
}

type Automation struct {
	ID              string        `json:"id"`
	Name            string        `json:"name"`
	Description     string        `json:"description,omitempty"`
	Channels        string        `json:"channels,omitempty"` // "both" (default) | "whatsapp" (Pro) | "telegram" (Pro)
	TriggerType     string        `json:"triggerType"`        // "keyword" | "welcome" | "any" | "product" | "away"
	Keywords        []string      `json:"keywords"`
	MatchMode       string        `json:"matchMode"` // "contains" | "exact"
	ReplyText       string        `json:"replyText"`
	ProductID       string        `json:"productId,omitempty"`
	Steps           []FlowStep    `json:"steps,omitempty"`
	Edges           []FlowEdge    `json:"edges,omitempty"`
	TriggerPos      *FlowPosition `json:"triggerPos,omitempty"`
	Enabled         bool          `json:"enabled"`
	HitCount        int           `json:"hitCount"`
	LastTriggeredAt string        `json:"lastTriggeredAt,omitempty"`
	CreatedAt       string        `json:"createdAt"`
}

type Product struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Price       string `json:"price"`
	Category    string `json:"category"`
	Keyword     string `json:"keyword"`
	Description string `json:"description"`
	ImageURL    string `json:"imageUrl,omitempty"`
	InStock     bool   `json:"inStock"`
	StockQty    *int   `json:"stockQty,omitempty"`
	CreatedAt   string `json:"createdAt"`
}

type ChatMessage struct {
	ID        string `json:"id"`
	Direction string `json:"direction"` // "in" | "out" | "auto" | "ai" | "automation"
	Source    string `json:"source,omitempty"`
	Saved     bool   `json:"saved,omitempty"`
	Text      string `json:"text"`
	Timestamp string `json:"timestamp"`
}

type CRMContact struct {
	ID             string        `json:"id"`
	Name           string        `json:"name"`
	Phone          string        `json:"phone"`
	ChatJID        string        `json:"chatJid,omitempty"`
	Tag            string        `json:"tag"` // "Lead" | "VIP" | "Order" | "Support"
	Notes          string        `json:"notes"`
	OptedIn        bool          `json:"optedIn"`
	Unsubscribed   bool          `json:"unsubscribed"`
	HandoverActive bool          `json:"handoverActive,omitempty"`
	GhostMode      bool          `json:"ghostMode,omitempty"`
	Saved          bool          `json:"saved,omitempty"`
	AssignedTo     string        `json:"assignedTo,omitempty"`
	LastMessage    string        `json:"lastMessage"`
	LastAt         string        `json:"lastAt"`
	Messages       []ChatMessage `json:"messages"`
}

type CRMData struct {
	Products []Product    `json:"products"`
	Contacts []CRMContact `json:"contacts"`
}

type BroadcastCampaign struct {
	ID                string `json:"id"`
	Name              string `json:"name"`
	Message           string `json:"message"`
	AudienceTag       string `json:"audienceTag"` // "all" | "VIP" | "Lead" | "Order" | "Support"
	IncludeStopFooter bool   `json:"includeStopFooter"`
	DailyLimit        int    `json:"dailyLimit"`
	TotalRecipients   int    `json:"totalRecipients"`
	SentCount         int    `json:"sentCount"`
	FailedCount       int    `json:"failedCount"`
	Status            string `json:"status"` // "completed" | "partial" | "queued" | "draft"
	CreatedAt         string `json:"createdAt"`
	SentAt            string `json:"sentAt,omitempty"`
}

type TeamJob struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Priority  string `json:"priority"` // "Normal" | "High" | "Urgent"
	Status    string `json:"status"`   // "Pending" | "In Progress" | "Done"
	DueNote   string `json:"dueNote,omitempty"`
	CreatedAt string `json:"createdAt"`
}

type TeamMember struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Phone        string    `json:"phone"`
	Role         string    `json:"role"` // "Admin" | "Sales" | "Support" | "Delivery"
	AssignedWork string    `json:"assignedWork"`
	Jobs         []TeamJob `json:"jobs,omitempty"`
	Active       bool      `json:"active"`
	AddedAt      string    `json:"addedAt"`
}

type CommunityUpdate struct {
	ID      string `json:"id"`
	Text    string `json:"text"`
	SentAt  string `json:"sentAt"`
	Reached int    `json:"reached"`
}

type Community struct {
	ID          string            `json:"id"`
	Name        string            `json:"name"`
	Description string            `json:"description"`
	InviteLink  string            `json:"inviteLink"`
	GroupJID    string            `json:"groupJid,omitempty"`
	MemberCount int               `json:"memberCount"`
	Updates     []CommunityUpdate `json:"updates"`
	CreatedAt   string            `json:"createdAt"`
}

type Overview struct {
	Profile        BusinessProfile     `json:"profile"`
	Automations    []Automation        `json:"automations"`
	CRM            CRMData             `json:"crm"`
	Broadcasts     []BroadcastCampaign `json:"broadcasts"`
	Team           []TeamMember        `json:"team"`
	Communities    []Community         `json:"communities"`
	BusinessReadme string              `json:"businessReadme,omitempty"`
}

// ---------------- MANAGER ----------------

type Manager struct {
	RootDir string
	mu      sync.Mutex
	locks   map[string]*sync.RWMutex
}

func NewManager(baseDir string) *Manager {
	root := filepath.Join(baseDir, "workspaces")
	_ = os.MkdirAll(root, 0o700)
	return &Manager{
		RootDir: root,
		locks:   make(map[string]*sync.RWMutex),
	}
}

func (m *Manager) userLock(uid string) *sync.RWMutex {
	m.mu.Lock()
	defer m.mu.Unlock()
	l, ok := m.locks[uid]
	if !ok {
		l = &sync.RWMutex{}
		m.locks[uid] = l
	}
	return l
}

func (m *Manager) userDir(rawUID string) (string, string, error) {
	uid := SanitizeUserID(rawUID)
	if uid == "" || len(uid) > 128 {
		return "", "", fmt.Errorf("invalid user id")
	}
	dir := filepath.Join(m.RootDir, uid)
	// Ensure resolved path stays strictly inside RootDir (defense-in-depth against path traversal)
	absRoot, _ := filepath.Abs(m.RootDir)
	absDir, _ := filepath.Abs(dir)
	if !strings.HasPrefix(absDir, absRoot+string(filepath.Separator)) {
		return "", "", fmt.Errorf("invalid workspace path")
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", "", err
	}
	return uid, dir, nil
}

func readJSONFile[T any](path string, fallback T) T {
	raw, err := os.ReadFile(path)
	if err != nil {
		return fallback
	}
	var v T
	if err := json.Unmarshal(raw, &v); err != nil {
		return fallback
	}
	return v
}

func writeJSONAtomic(path string, v any) error {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func defaultProfile() BusinessProfile {
	return BusinessProfile{
		BusinessName:   "Untitled",
		BusinessType:   "",
		WelcomeEnabled: false,
		WelcomeMessage: "Hi! Thanks for messaging us. Reply with a product name or type HELP to talk to our team.",
		DailySafeCap:   200,
		UpdatedAt:      time.Now().UTC().Format(time.RFC3339),
	}
}

func (m *Manager) GetOverview(rawUID string) (*Overview, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()

	profile := readJSONFile(filepath.Join(dir, "profile.json"), defaultProfile())
	autos := readJSONFile(filepath.Join(dir, "automations.json"), []Automation{})
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	if crm.Products == nil {
		crm.Products = []Product{}
	}
	if crm.Contacts == nil {
		crm.Contacts = []CRMContact{}
	}
	bcasts := readJSONFile(filepath.Join(dir, "broadcasts.json"), []BroadcastCampaign{})
	team := readJSONFile(filepath.Join(dir, "team.json"), []TeamMember{})
	comms := readJSONFile(filepath.Join(dir, "community.json"), []Community{})
	readmeBytes, _ := os.ReadFile(filepath.Join(dir, "business_readme.md"))

	return &Overview{
		Profile:        profile,
		Automations:    autos,
		CRM:            crm,
		Broadcasts:     bcasts,
		Team:           team,
		Communities:    comms,
		BusinessReadme: string(readmeBytes),
	}, nil
}

// ---------------- BUSINESS README (MODEL FILE) ----------------

func (m *Manager) GetBusinessReadme(rawUID string) (string, string, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return "", "", err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()

	p := filepath.Join(dir, "business_readme.md")
	b, err := os.ReadFile(p)
	if err != nil {
		if os.IsNotExist(err) {
			return "", "", nil
		}
		return "", "", err
	}
	updatedAt := ""
	if info, stErr := os.Stat(p); stErr == nil {
		updatedAt = info.ModTime().UTC().Format(time.RFC3339)
	}
	return string(b), updatedAt, nil
}

func (m *Manager) SaveBusinessReadme(rawUID, content string) (string, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return "", err
	}
	clean := strings.TrimSpace(content)
	if len(clean) > 32000 {
		clean = clean[:32000]
	}
	l := m.userLock(uid)
	l.Lock()
	p := filepath.Join(dir, "business_readme.md")
	tmp := p + ".tmp"
	if err := os.WriteFile(tmp, []byte(clean), 0o600); err != nil {
		l.Unlock()
		return "", err
	}
	if err := os.Rename(tmp, p); err != nil {
		l.Unlock()
		return "", err
	}
	l.Unlock()
	_, _ = m.RebuildRAGIndex(uid)
	return time.Now().UTC().Format(time.RFC3339), nil
}

// ---------------- PROFILE ----------------

func (m *Manager) SaveProfile(rawUID string, p BusinessProfile) (BusinessProfile, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return p, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	p.BusinessName = clipText(p.BusinessName, 120)
	if p.BusinessName == "" {
		p.BusinessName = "Untitled"
	}
	p.BusinessType = clipText(p.BusinessType, 80)
	p.WelcomeMessage = clipText(p.WelcomeMessage, MaxMessageLength)
	if p.DailySafeCap <= 0 {
		p.DailySafeCap = 200
	}
	if p.DailySafeCap > 5000 {
		p.DailySafeCap = 5000
	}
	p.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	err = writeJSONAtomic(filepath.Join(dir, "profile.json"), p)
	return p, err
}

// ---------------- AUTOMATIONS ----------------

func (m *Manager) ListAutomations(rawUID string) ([]Automation, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	return readJSONFile(filepath.Join(dir, "automations.json"), []Automation{}), nil
}

func (m *Manager) SaveAutomation(rawUID string, a Automation) (Automation, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return a, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "automations.json")
	list := readJSONFile(path, []Automation{})
	if a.ID == "" && len(list) >= MaxAutomations {
		return a, fmt.Errorf("maximum of %d automations reached", MaxAutomations)
	}
	a.Name = clipText(a.Name, 100)
	a.Description = clipText(a.Description, 600)
	a.ReplyText = clipText(a.ReplyText, MaxMessageLength)
	switch strings.ToLower(strings.TrimSpace(a.Channels)) {
	case "whatsapp", "telegram":
		a.Channels = strings.ToLower(strings.TrimSpace(a.Channels))
	default:
		a.Channels = "both"
	}
	if a.TriggerType != "welcome" && a.TriggerType != "keyword" && a.TriggerType != "any" && a.TriggerType != "product" && a.TriggerType != "away" {
		a.TriggerType = "keyword"
	}
	if a.MatchMode != "exact" {
		a.MatchMode = "contains"
	}
	cleanedKW := make([]string, 0, len(a.Keywords))
	for _, k := range a.Keywords {
		if len(cleanedKW) >= MaxKeywordsPerRule {
			break
		}
		if t := clipText(k, 60); t != "" {
			cleanedKW = append(cleanedKW, t)
		}
	}
	if len(a.Steps) > 40 {
		a.Steps = a.Steps[:40]
	}
	if len(a.Edges) > 80 {
		a.Edges = a.Edges[:80]
	}
	a.Keywords = cleanedKW

	if a.ID == "" {
		a.ID = newID("auto")
		a.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		list = append([]Automation{a}, list...)
	} else {
		updated := false
		for i := range list {
			if list[i].ID == a.ID {
				if a.CreatedAt == "" {
					a.CreatedAt = list[i].CreatedAt
				}
				if a.HitCount == 0 {
					a.HitCount = list[i].HitCount
				}
				if a.LastTriggeredAt == "" {
					a.LastTriggeredAt = list[i].LastTriggeredAt
				}
				list[i] = a
				updated = true
				break
			}
		}
		if !updated {
			a.CreatedAt = time.Now().UTC().Format(time.RFC3339)
			list = append([]Automation{a}, list...)
		}
	}
	return a, writeJSONAtomic(path, list)
}

func (m *Manager) DeleteAutomation(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "automations.json")
	list := readJSONFile(path, []Automation{})
	out := make([]Automation, 0, len(list))
	for _, item := range list {
		if item.ID != id {
			out = append(out, item)
		}
	}
	return writeJSONAtomic(path, out)
}

// ---------------- CRM (PRODUCTS + CONTACTS/CHATS) ----------------

func (m *Manager) GetCRM(rawUID string) (CRMData, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return CRMData{}, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	if crm.Products == nil {
		crm.Products = []Product{}
	}
	if crm.Contacts == nil {
		crm.Contacts = []CRMContact{}
	}
	return crm, nil
}

func (m *Manager) SaveProduct(rawUID string, p Product) (Product, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return p, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	if p.ID == "" && len(crm.Products) >= MaxProducts {
		return p, fmt.Errorf("maximum of %d products reached", MaxProducts)
	}
	p.Name = clipText(p.Name, 120)
	p.Price = clipText(p.Price, 40)
	p.Category = clipText(p.Category, 60)
	p.Keyword = clipText(p.Keyword, 60)
	p.Description = clipText(p.Description, 600)
	p.ImageURL = safeHTTPURL(p.ImageURL)
	if p.StockQty != nil {
		if *p.StockQty < 0 {
			zero := 0
			p.StockQty = &zero
		}
		p.InStock = *p.StockQty > 0
	}
	if p.ID == "" {
		p.ID = newID("prod")
		p.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		crm.Products = append([]Product{p}, crm.Products...)
	} else {
		found := false
		for i := range crm.Products {
			if crm.Products[i].ID == p.ID {
				crm.Products[i] = p
				found = true
				break
			}
		}
		if !found {
			p.CreatedAt = time.Now().UTC().Format(time.RFC3339)
			crm.Products = append([]Product{p}, crm.Products...)
		}
	}
	return p, writeJSONAtomic(path, crm)
}

func (m *Manager) DeleteProduct(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	out := make([]Product, 0, len(crm.Products))
	for _, item := range crm.Products {
		if item.ID != id {
			out = append(out, item)
		}
	}
	crm.Products = out
	return writeJSONAtomic(path, crm)
}

func (m *Manager) UpsertContact(rawUID string, c CRMContact) (CRMContact, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return c, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	if !strings.HasPrefix(c.ChatJID, "tg:") {
		if norm := NormalizePhone(c.Phone); norm != "" {
			c.Phone = norm
		}
	}
	if strings.TrimSpace(c.Phone) == "" && strings.TrimSpace(c.ChatJID) == "" {
		return c, fmt.Errorf("valid phone required")
	}
	if c.Tag == "" {
		c.Tag = "Lead"
	}
	if strings.Trim(c.Name, ".-_~•· ") == "" {
		c.Name = cleanDisplayName(c.Name, c.Phone, c.ChatJID)
	}
	now := time.Now().UTC().Format(time.RFC3339)

	for i := range crm.Contacts {
		if (c.ID != "" && crm.Contacts[i].ID == c.ID) || (c.ChatJID != "" && crm.Contacts[i].ChatJID == c.ChatJID) || (c.Phone != "" && crm.Contacts[i].Phone == c.Phone) {
			existing := crm.Contacts[i]
			existing.Name = c.Name
			if c.Phone != "" {
				existing.Phone = c.Phone
			}
			if c.ChatJID != "" {
				existing.ChatJID = c.ChatJID
			}
			existing.Tag = c.Tag
			existing.Notes = c.Notes
			existing.OptedIn = c.OptedIn
			existing.Unsubscribed = c.Unsubscribed
			existing.HandoverActive = c.HandoverActive
			existing.GhostMode = c.GhostMode
			existing.Saved = c.Saved
			existing.AssignedTo = c.AssignedTo
			if c.Messages != nil {
				existing.Messages = c.Messages
				if len(existing.Messages) > 0 {
					existing.LastMessage = existing.Messages[len(existing.Messages)-1].Text
				} else {
					existing.LastMessage = ""
				}
			}
			if existing.LastAt == "" {
				existing.LastAt = now
			}
			crm.Contacts[i] = existing
			return existing, writeJSONAtomic(path, crm)
		}
	}

	c.ID = newID("ct")
	c.Name = clipText(c.Name, 100)
	c.Notes = clipText(c.Notes, 500)
	c.AssignedTo = clipText(c.AssignedTo, 80)
	if len(crm.Contacts) >= MaxContacts {
		return c, fmt.Errorf("maximum of %d contacts reached", MaxContacts)
	}
	if c.LastAt == "" {
		c.LastAt = now
	}
	if c.Messages == nil {
		c.Messages = []ChatMessage{}
	}
	crm.Contacts = append([]CRMContact{c}, crm.Contacts...)
	return c, writeJSONAtomic(path, crm)
}

func (m *Manager) DeleteContact(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	out := make([]CRMContact, 0, len(crm.Contacts))
	for _, item := range crm.Contacts {
		if item.ID != id {
			out = append(out, item)
		}
	}
	crm.Contacts = out
	return writeJSONAtomic(path, crm)
}

func (m *Manager) ResolveReplyTarget(rawUID, phoneOrJID string) string {
	t := strings.TrimSpace(phoneOrJID)
	if strings.Contains(t, "@") {
		return t
	}
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return t
	}
	norm := NormalizePhone(t)
	l := m.userLock(uid)
	l.RLock()
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{})
	l.RUnlock()
	for _, ct := range crm.Contacts {
		if ct.ChatJID != "" && (ct.Phone == norm || NormalizePhone(ct.Phone) == norm) {
			return ct.ChatJID
		}
	}
	return t
}

func (m *Manager) IsContactGhostMode(rawUID, chatJID, phone string) bool {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return false
	}
	norm := NormalizePhone(phone)
	l := m.userLock(uid)
	l.RLock()
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{})
	l.RUnlock()
	for _, ct := range crm.Contacts {
		if (chatJID != "" && ct.ChatJID == chatJID) || (norm != "" && (ct.Phone == norm || NormalizePhone(ct.Phone) == norm)) {
			return ct.GhostMode
		}
	}
	return false
}

func (m *Manager) AppendChatMessageWithSource(rawUID, chatJID, phone, name, direction, source, text string) (CRMContact, bool, error) {
	ct, isNew, err := m.AppendChatMessageWithJID(rawUID, chatJID, phone, name, direction, text)
	if err != nil || strings.TrimSpace(source) == "" {
		return ct, isNew, err
	}
	uid, dir, uErr := m.userDir(rawUID)
	if uErr != nil {
		return ct, isNew, nil
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()
	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	for i := range crm.Contacts {
		if crm.Contacts[i].ID == ct.ID && len(crm.Contacts[i].Messages) > 0 {
			lastIdx := len(crm.Contacts[i].Messages) - 1
			crm.Contacts[i].Messages[lastIdx].Source = clipText(strings.TrimSpace(source), 80)
			ct = crm.Contacts[i]
			_ = writeJSONAtomic(path, crm)
			break
		}
	}
	return ct, isNew, nil
}

func (m *Manager) AppendChatMessage(rawUID, phone, name, direction, text string) (CRMContact, bool, error) {
	return m.AppendChatMessageWithJID(rawUID, "", phone, name, direction, text)
}

func cleanDisplayName(raw, fallbackPhone, chatJID string) string {
	s := strings.TrimSpace(raw)
	if strings.Trim(s, ".-_~•· ") == "" {
		s = ""
	}
	if s != "" {
		return clipText(s, 80)
	}
	if fallbackPhone != "" && !strings.HasSuffix(fallbackPhone, "@lid") {
		return fallbackPhone
	}
	if chatJID != "" {
		idPart := strings.Split(chatJID, "@")[0]
		if len(idPart) > 4 {
			return "Contact #" + idPart[len(idPart)-4:]
		}
		return "Contact #" + idPart
	}
	return "WhatsApp Contact"
}

func (m *Manager) AppendChatMessageWithJID(rawUID, chatJID, phone, name, direction, text string) (CRMContact, bool, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return CRMContact{}, false, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "crm.json")
	crm := readJSONFile(path, CRMData{Products: []Product{}, Contacts: []CRMContact{}})
	isTelegram := strings.HasPrefix(chatJID, "tg:")
	normPhone := ""
	if isTelegram {
		normPhone = strings.TrimSpace(phone)
		if normPhone == "" {
			normPhone = strings.TrimPrefix(chatJID, "tg:")
		}
	} else {
		// Never treat raw @lid string as a phone number if a real phone isn't available
		rawPhone := strings.TrimSpace(phone)
		if !strings.HasSuffix(strings.ToLower(rawPhone), "@lid") {
			normPhone = NormalizePhone(rawPhone)
		}
		if normPhone == "" && chatJID != "" && !strings.HasSuffix(strings.ToLower(chatJID), "@lid") {
			normPhone = NormalizePhone(strings.Split(chatJID, "@")[0])
		}
		if normPhone == "" && chatJID != "" {
			normPhone = strings.Split(chatJID, "@")[0]
		}
	}
	if normPhone == "" {
		return CRMContact{}, false, fmt.Errorf("invalid phone")
	}
	now := time.Now().UTC().Format(time.RFC3339)
	msg := ChatMessage{
		ID:        newID("msg"),
		Direction: direction,
		Text:      strings.TrimSpace(text),
		Timestamp: now,
	}

	idx := -1
	for i := range crm.Contacts {
		if chatJID != "" && crm.Contacts[i].ChatJID == chatJID {
			idx = i
			break
		}
		if normPhone != "" && (crm.Contacts[i].Phone == normPhone || NormalizePhone(crm.Contacts[i].Phone) == normPhone) {
			idx = i
			break
		}
	}

	isNew := idx == -1
	var contact CRMContact
	cleanedName := cleanDisplayName(name, normPhone, chatJID)
	if isNew {
		contact = CRMContact{
			ID:          newID("ct"),
			Name:        cleanedName,
			Phone:       normPhone,
			ChatJID:     chatJID,
			Tag:         "Lead",
			OptedIn:     true,
			LastMessage: msg.Text,
			LastAt:      now,
			Messages:    []ChatMessage{msg},
		}
	} else {
		contact = crm.Contacts[idx]
		if chatJID != "" {
			contact.ChatJID = chatJID
		}
		// Heal any old "." or empty contact name cleanly
		if strings.Trim(contact.Name, ".-_~•· ") == "" || contact.Name == contact.Phone {
			contact.Name = cleanedName
		}
		contact.LastMessage = msg.Text
		contact.LastAt = now
		contact.Messages = append(contact.Messages, msg)
		if len(contact.Messages) > 60 {
			contact.Messages = contact.Messages[len(contact.Messages)-60:]
		}
		// Move to top
		crm.Contacts = append(crm.Contacts[:idx], crm.Contacts[idx+1:]...)
	}

	// Automatic STOP / UNSUBSCRIBE compliance
	lower := strings.ToLower(strings.TrimSpace(text))
	if direction == "in" && (lower == "stop" || lower == "unsubscribe" || lower == "opt out") {
		contact.Unsubscribed = true
		contact.OptedIn = false
	}

	crm.Contacts = append([]CRMContact{contact}, crm.Contacts...)
	err = writeJSONAtomic(path, crm)
	return contact, isNew, err
}

// EvaluateIncoming checks user's enabled automations & products for an incoming WhatsApp message.
func (m *Manager) EvaluateIncoming(rawUID, incomingText string, isNewContact bool) (string, string) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return "", ""
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	lower := strings.ToLower(strings.TrimSpace(incomingText))
	if lower == "" || lower == "stop" || lower == "unsubscribe" {
		return "", ""
	}

	autoPath := filepath.Join(dir, "automations.json")
	autos := readJSONFile(autoPath, []Automation{})
	crm := readJSONFile(filepath.Join(dir, "crm.json"), CRMData{})
	now := time.Now().UTC().Format(time.RFC3339)

	// 1. Check keyword / product automations first
	for i := range autos {
		a := &autos[i]
		if !a.Enabled {
			continue
		}
		if a.TriggerType == "welcome" {
			if isNewContact && strings.TrimSpace(a.ReplyText) != "" {
				a.HitCount++
				a.LastTriggeredAt = now
				_ = writeJSONAtomic(autoPath, autos)
				return a.ReplyText, a.Name
			}
			continue
		}
		matched := false
		for _, kw := range a.Keywords {
			k := strings.ToLower(strings.TrimSpace(kw))
			if k == "" {
				continue
			}
			if a.MatchMode == "exact" && lower == k {
				matched = true
				break
			}
			if a.MatchMode != "exact" && strings.Contains(lower, k) {
				matched = true
				break
			}
		}
		if matched {
			reply := strings.TrimSpace(a.ReplyText)
			if a.ProductID != "" {
				for _, p := range crm.Products {
					if p.ID == a.ProductID {
						var sb strings.Builder
						if reply != "" {
							sb.WriteString(reply)
							sb.WriteString("\n\n")
						}
						sb.WriteString(fmt.Sprintf("*%s* — %s", p.Name, p.Price))
						if p.Description != "" {
							sb.WriteString("\n" + p.Description)
						}
						if p.ImageURL != "" {
							sb.WriteString("\n" + p.ImageURL)
						}
						reply = sb.String()
						break
					}
				}
			}
			if reply != "" {
				a.HitCount++
				a.LastTriggeredAt = now
				_ = writeJSONAtomic(autoPath, autos)
				return reply, a.Name
			}
		}
	}

	// 2. Fallback: match CRM Product keyword directly
	for _, p := range crm.Products {
		if !p.InStock {
			continue
		}
		kw := strings.ToLower(strings.TrimSpace(p.Keyword))
		if kw != "" && strings.Contains(lower, kw) {
			var sb strings.Builder
			sb.WriteString(fmt.Sprintf("*%s* — %s", p.Name, p.Price))
			if p.Description != "" {
				sb.WriteString("\n" + p.Description)
			}
			if p.ImageURL != "" {
				sb.WriteString("\n" + p.ImageURL)
			}
			return sb.String(), "Catalog: " + p.Name
		}
	}

	// 3. Fallback: Business welcome message for new contacts
	if isNewContact {
		prof := readJSONFile(filepath.Join(dir, "profile.json"), defaultProfile())
		if prof.WelcomeEnabled && strings.TrimSpace(prof.WelcomeMessage) != "" {
			return prof.WelcomeMessage, "Welcome Message"
		}
	}

	return "", ""
}

// ---------------- BROADCASTS ----------------

func (m *Manager) ListBroadcasts(rawUID string) ([]BroadcastCampaign, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	return readJSONFile(filepath.Join(dir, "broadcasts.json"), []BroadcastCampaign{}), nil
}

func (m *Manager) SaveBroadcast(rawUID string, b BroadcastCampaign) (BroadcastCampaign, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return b, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "broadcasts.json")
	list := readJSONFile(path, []BroadcastCampaign{})
	if b.ID == "" {
		b.ID = newID("bc")
		b.Name = clipText(b.Name, 120)
		b.Message = clipText(b.Message, MaxMessageLength)
		b.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		list = append([]BroadcastCampaign{b}, list...)
		if len(list) > MaxBroadcasts {
			list = list[:MaxBroadcasts]
		}
	} else {
		found := false
		for i := range list {
			if list[i].ID == b.ID {
				list[i] = b
				found = true
				break
			}
		}
		if !found {
			list = append([]BroadcastCampaign{b}, list...)
		}
	}
	return b, writeJSONAtomic(path, list)
}

func (m *Manager) DeleteBroadcast(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "broadcasts.json")
	list := readJSONFile(path, []BroadcastCampaign{})
	out := make([]BroadcastCampaign, 0, len(list))
	for _, item := range list {
		if item.ID != id {
			out = append(out, item)
		}
	}
	return writeJSONAtomic(path, out)
}

// ---------------- TEAM ----------------

func (m *Manager) ListTeam(rawUID string) ([]TeamMember, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	return readJSONFile(filepath.Join(dir, "team.json"), []TeamMember{}), nil
}

func (m *Manager) SaveTeamMember(rawUID string, tm TeamMember) (TeamMember, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return tm, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "team.json")
	list := readJSONFile(path, []TeamMember{})
	if tm.ID == "" && len(list) >= MaxTeamMembers {
		return tm, fmt.Errorf("maximum of %d team members reached", MaxTeamMembers)
	}
	tm.Name = clipText(tm.Name, 100)
	tm.AssignedWork = clipText(tm.AssignedWork, 300)
	tm.Phone = NormalizePhone(tm.Phone)
	if tm.Phone == "" {
		return tm, fmt.Errorf("valid phone required")
	}
	if tm.Role == "" {
		tm.Role = "Support"
	}
	if tm.ID == "" {
		tm.ID = newID("tm")
		tm.AddedAt = time.Now().UTC().Format(time.RFC3339)
		list = append([]TeamMember{tm}, list...)
	} else {
		found := false
		for i := range list {
			if list[i].ID == tm.ID {
				if tm.AddedAt == "" {
					tm.AddedAt = list[i].AddedAt
				}
				list[i] = tm
				found = true
				break
			}
		}
		if !found {
			tm.AddedAt = time.Now().UTC().Format(time.RFC3339)
			list = append([]TeamMember{tm}, list...)
		}
	}
	return tm, writeJSONAtomic(path, list)
}

func (m *Manager) DeleteTeamMember(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "team.json")
	list := readJSONFile(path, []TeamMember{})
	out := make([]TeamMember, 0, len(list))
	for _, item := range list {
		if item.ID != id {
			out = append(out, item)
		}
	}
	return writeJSONAtomic(path, out)
}

// ---------------- COMMUNITY ----------------

func (m *Manager) ListCommunities(rawUID string) ([]Community, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return nil, err
	}
	l := m.userLock(uid)
	l.RLock()
	defer l.RUnlock()
	return readJSONFile(filepath.Join(dir, "community.json"), []Community{}), nil
}

func (m *Manager) SaveCommunity(rawUID string, cm Community) (Community, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return cm, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "community.json")
	list := readJSONFile(path, []Community{})
	if cm.ID == "" && len(list) >= MaxCommunities {
		return cm, fmt.Errorf("maximum of %d communities reached", MaxCommunities)
	}
	cm.Name = clipText(cm.Name, 120)
	cm.Description = clipText(cm.Description, 400)
	cm.GroupJID = clipText(cm.GroupJID, 120)
	cm.InviteLink = safeHTTPURL(cm.InviteLink)
	if cm.Updates == nil {
		cm.Updates = []CommunityUpdate{}
	}
	if cm.ID == "" {
		cm.ID = newID("com")
		cm.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		if strings.TrimSpace(cm.InviteLink) == "" {
			cm.InviteLink = "https://chat.whatsapp.com/" + strings.ToUpper(cm.ID[4:])
		}
		list = append([]Community{cm}, list...)
	} else {
		found := false
		for i := range list {
			if list[i].ID == cm.ID {
				if cm.CreatedAt == "" {
					cm.CreatedAt = list[i].CreatedAt
				}
				if len(cm.Updates) == 0 {
					cm.Updates = list[i].Updates
				}
				list[i] = cm
				found = true
				break
			}
		}
		if !found {
			cm.CreatedAt = time.Now().UTC().Format(time.RFC3339)
			list = append([]Community{cm}, list...)
		}
	}
	return cm, writeJSONAtomic(path, list)
}

func (m *Manager) AddCommunityUpdate(rawUID, commID, text string, reached int) (Community, error) {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return Community{}, err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "community.json")
	list := readJSONFile(path, []Community{})
	for i := range list {
		if list[i].ID == commID {
			upd := CommunityUpdate{
				ID:      newID("upd"),
				Text:    clipText(text, MaxMessageLength),
				SentAt:  time.Now().UTC().Format(time.RFC3339),
				Reached: reached,
			}
			list[i].Updates = append([]CommunityUpdate{upd}, list[i].Updates...)
			if len(list[i].Updates) > MaxUpdatesPerComm {
				list[i].Updates = list[i].Updates[:MaxUpdatesPerComm]
			}
			return list[i], writeJSONAtomic(path, list)
		}
	}
	return Community{}, fmt.Errorf("community not found")
}

func (m *Manager) DeleteCommunity(rawUID, id string) error {
	uid, dir, err := m.userDir(rawUID)
	if err != nil {
		return err
	}
	l := m.userLock(uid)
	l.Lock()
	defer l.Unlock()

	path := filepath.Join(dir, "community.json")
	list := readJSONFile(path, []Community{})
	out := make([]Community, 0, len(list))
	for _, item := range list {
		if item.ID != id {
			out = append(out, item)
		}
	}
	return writeJSONAtomic(path, out)
}
