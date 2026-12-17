 package workspace

import (
	"fmt"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

var (
	igAllowedChars = regexp.MustCompile(`^[a-z0-9._]+$`)
	igOnlyDigits   = regexp.MustCompile(`^[0-9._]+$`)
)

var reservedUsernames = map[string]bool{
	"admin": true, "administrator": true, "root": true, "system": true,
	"support": true, "help": true, "whape": true, "official": true,
	"api": true, "auth": true, "login": true, "signin": true, "signup": true,
	"register": true, "workspace": true, "dashboard": true, "settings": true,
	"billing": true, "payment": true, "payments": true, "pricing": true,
	"docs": true, "blog": true, "contact": true, "about": true, "terms": true,
	"privacy": true, "security": true, "status": true, "mail": true, "null": true,
	"undefined": true, "me": true, "self": true, "home": true, "app": true,
}

type BillingAddress struct {
	Line1      string `json:"line1"`
	City       string `json:"city"`
	State      string `json:"state"`
	PostalCode string `json:"postalCode"`
	Country    string `json:"country"`
}

func (a BillingAddress) IsComplete() bool {
	return strings.TrimSpace(a.Line1) != "" && strings.TrimSpace(a.City) != "" && strings.TrimSpace(a.PostalCode) != ""
}

func (a BillingAddress) Sanitized() BillingAddress {
	country := clipText(a.Country, 60)
	if country == "" {
		country = "India"
	}
	return BillingAddress{
		Line1:      clipText(a.Line1, 200),
		City:       clipText(a.City, 80),
		State:      clipText(a.State, 80),
		PostalCode: clipText(a.PostalCode, 20),
		Country:    country,
	}
}

type AccountRecord struct {
	UserID         string         `json:"userId"`
	Email          string         `json:"email"`
	CanonicalEmail string         `json:"canonicalEmail,omitempty"`
	Phone          string         `json:"phone"`
	PhoneVerified  bool           `json:"phoneVerified"`
	EmailVerified  bool           `json:"emailVerified"`
	Username       string         `json:"username"`
	Address        BillingAddress `json:"address"`
	AddressSkipped bool           `json:"addressSkipped"`
	CreatedAt      string         `json:"createdAt"`
	UpdatedAt      string         `json:"updatedAt"`
}

// CanonicalEmail prevents creating duplicate accounts using Gmail dot-tricks or +aliases
// (e.g. w.a.l.l.e+2@gmail.com -> walle@gmail.com).
func CanonicalEmail(raw string) string {
	e := strings.ToLower(strings.TrimSpace(raw))
	parts := strings.Split(e, "@")
	if len(parts) != 2 {
		return e
	}
	local, domain := parts[0], parts[1]
	if domain == "googlemail.com" {
		domain = "gmail.com"
	}
	if plusIdx := strings.Index(local, "+"); plusIdx >= 0 {
		local = local[:plusIdx]
	}
	if domain == "gmail.com" {
		local = strings.ReplaceAll(local, ".", "")
	}
	return local + "@" + domain
}

type UsernameCheckResult struct {
	Valid       bool     `json:"valid"`
	Available   bool     `json:"available"`
	Username    string   `json:"username"`
	Reason      string   `json:"reason,omitempty"`
	Suggestions []string `json:"suggestions,omitempty"`
}

// ValidateInstagramUsername enforces Instagram's username algorithm:
// - 3 to 30 characters, lowercase
// - letters (a-z), numbers (0-9), periods (.), underscores (_) only
// - cannot start or end with a period
// - no consecutive periods ("..")
// - must contain at least one letter (cannot be purely digits/symbols)
// - not a reserved system handle
func ValidateInstagramUsername(raw string) (string, string) {
	u := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(raw), "@")))
	if len(u) < 3 {
		return u, "Username must be at least 3 characters."
	}
	if len(u) > 30 {
		return u, "Username cannot exceed 30 characters."
	}
	if !igAllowedChars.MatchString(u) {
		return u, "Only letters, numbers, periods (.), and underscores (_) are allowed."
	}
	if strings.HasPrefix(u, ".") || strings.HasSuffix(u, ".") {
		return u, "Username cannot start or end with a period."
	}
	if strings.Contains(u, "..") {
		return u, "Username cannot contain consecutive periods (..)."
	}
	if igOnlyDigits.MatchString(u) {
		return u, "Username must include at least one letter."
	}
	if reservedUsernames[u] {
		return u, "This username is reserved. Please choose another."
	}
	return u, ""
}

type AccountStore struct {
	path string
	mu   sync.RWMutex
}

func NewAccountStore(rootDir string) *AccountStore {
	return &AccountStore{
		path: filepath.Join(rootDir, "_accounts.json"),
	}
}

func (s *AccountStore) loadLocked() []AccountRecord {
	return readJSONFile(s.path, []AccountRecord{})
}

func (s *AccountStore) saveLocked(list []AccountRecord) error {
	return writeJSONAtomic(s.path, list)
}

func (s *AccountStore) CheckUsername(raw, excludeUserID string) UsernameCheckResult {
	clean, errMsg := ValidateInstagramUsername(raw)
	if errMsg != "" {
		return UsernameCheckResult{
			Valid:     false,
			Available: false,
			Username:  clean,
			Reason:    errMsg,
		}
	}

	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()

	taken := make(map[string]bool, len(list))
	for _, acc := range list {
		if acc.Username != "" {
			if excludeUserID != "" && acc.UserID == excludeUserID {
				continue
			}
			taken[strings.ToLower(acc.Username)] = true
		}
	}

	if !taken[clean] {
		return UsernameCheckResult{
			Valid:     true,
			Available: true,
			Username:  clean,
		}
	}

	// Build 3 Instagram-style available suggestions
	base := strings.TrimRight(clean, "._")
	if len(base) > 22 {
		base = base[:22]
	}
	candidates := []string{
		base + "_official",
		base + ".hq",
		base + "_01",
		base + ".in",
		base + "_24",
		base + "_app",
	}
	suggestions := make([]string, 0, 3)
	for _, c := range candidates {
		norm, msg := ValidateInstagramUsername(c)
		if msg == "" && !taken[norm] {
			suggestions = append(suggestions, norm)
			if len(suggestions) == 3 {
				break
			}
		}
	}

	return UsernameCheckResult{
		Valid:       true,
		Available:   false,
		Username:    clean,
		Reason:      "This username isn't available. Please try another.",
		Suggestions: suggestions,
	}
}

func (s *AccountStore) FindByIdentifier(raw string) (*AccountRecord, string) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil, ""
	}
	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()

	if strings.Contains(trimmed, "@") {
		email := strings.ToLower(trimmed)
		canon := CanonicalEmail(email)
		for i := range list {
			if strings.EqualFold(list[i].Email, email) || CanonicalEmail(list[i].Email) == canon {
				rec := list[i]
				return &rec, "email"
			}
		}
		return nil, "email"
	}

	phone := NormalizePhone(trimmed)
	if phone != "" {
		for i := range list {
			if list[i].Phone != "" && NormalizePhone(list[i].Phone) == phone {
				rec := list[i]
				return &rec, "phone"
			}
		}
		return nil, "phone"
	}

	// Also allow matching by @username if someone types a handle
	handle := strings.ToLower(strings.TrimPrefix(trimmed, "@"))
	for i := range list {
		if strings.EqualFold(list[i].Username, handle) {
			rec := list[i]
			return &rec, "username"
		}
	}
	return nil, "unknown"
}

func (s *AccountStore) FindByUserID(userID string) *AccountRecord {
	uid := strings.TrimSpace(userID)
	if uid == "" {
		return nil
	}
	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()
	for i := range list {
		if list[i].UserID == uid {
			rec := list[i]
			return &rec
		}
	}
	return nil
}

func (s *AccountStore) FindByEmail(email string) *AccountRecord {
	e := strings.ToLower(strings.TrimSpace(email))
	if e == "" {
		return nil
	}
	canon := CanonicalEmail(e)
	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()
	for i := range list {
		if strings.EqualFold(list[i].Email, e) || CanonicalEmail(list[i].Email) == canon {
			rec := list[i]
			return &rec
		}
	}
	return nil
}

func (s *AccountStore) FindDuplicate(email, phone, excludeUserID string) (string, *AccountRecord) {
	canon := CanonicalEmail(email)
	normPhone := NormalizePhone(phone)
	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()
	for i := range list {
		acc := list[i]
		if excludeUserID != "" && acc.UserID == excludeUserID {
			continue
		}
		if canon != "" && strings.Contains(canon, "@") && CanonicalEmail(acc.Email) == canon {
			rec := acc
			return "email", &rec
		}
		if normPhone != "" && acc.Phone != "" && NormalizePhone(acc.Phone) == normPhone {
			rec := acc
			return "phone", &rec
		}
	}
	return "", nil
}

func (s *AccountStore) IsPhoneTaken(phone, excludeUserID string) bool {
	norm := NormalizePhone(phone)
	if norm == "" {
		return false
	}
	s.mu.RLock()
	list := s.loadLocked()
	s.mu.RUnlock()
	for _, acc := range list {
		if excludeUserID != "" && acc.UserID == excludeUserID {
			continue
		}
		if acc.Phone != "" && NormalizePhone(acc.Phone) == norm {
			return true
		}
	}
	return false
}

func (s *AccountStore) UpsertAccount(rec AccountRecord) (AccountRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	list := s.loadLocked()
	now := time.Now().UTC().Format(time.RFC3339)

	rec.Email = strings.ToLower(strings.TrimSpace(rec.Email))
	rec.CanonicalEmail = CanonicalEmail(rec.Email)
	if rec.Phone != "" {
		rec.Phone = NormalizePhone(rec.Phone)
	}
	if rec.Username != "" {
		cleanU, errMsg := ValidateInstagramUsername(rec.Username)
		if errMsg != "" {
			return rec, fmt.Errorf("%s", errMsg)
		}
		rec.Username = cleanU
	}
	rec.Address = rec.Address.Sanitized()

	// Strict duplicate-account protection across email (including Gmail alias/dot tricks), phone, and username
	for _, other := range list {
		isSame := (rec.UserID != "" && other.UserID == rec.UserID) || (rec.Email != "" && strings.EqualFold(other.Email, rec.Email))
		if isSame {
			continue
		}
		if rec.CanonicalEmail != "" && strings.Contains(rec.CanonicalEmail, "@") && CanonicalEmail(other.Email) == rec.CanonicalEmail {
			return rec, fmt.Errorf("An account already exists with this email. Creating a second account is not allowed.")
		}
		if rec.Username != "" && strings.EqualFold(other.Username, rec.Username) {
			return rec, fmt.Errorf("This username is already taken.")
		}
		if rec.Phone != "" && other.Phone != "" && NormalizePhone(other.Phone) == rec.Phone {
			return rec, fmt.Errorf("This phone number is already linked to another account. Second accounts are not allowed.")
		}
	}

	for i := range list {
		if (rec.UserID != "" && list[i].UserID == rec.UserID) || (rec.Email != "" && strings.EqualFold(list[i].Email, rec.Email)) {
			existing := list[i]
			if rec.UserID != "" {
				existing.UserID = rec.UserID
			}
			if rec.Email != "" {
				existing.Email = rec.Email
				existing.CanonicalEmail = CanonicalEmail(rec.Email)
			}
			if rec.Phone != "" {
				existing.Phone = rec.Phone
			}
			if rec.PhoneVerified {
				existing.PhoneVerified = true
			}
			if rec.EmailVerified {
				existing.EmailVerified = true
			}
			if rec.Username != "" {
				existing.Username = rec.Username
			}
			if rec.Address.IsComplete() {
				existing.Address = rec.Address
				existing.AddressSkipped = false
			} else if rec.AddressSkipped && !existing.Address.IsComplete() {
				existing.AddressSkipped = true
			}
			existing.UpdatedAt = now
			list[i] = existing
			return existing, s.saveLocked(list)
		}
	}

	rec.CreatedAt = now
	rec.UpdatedAt = now
	list = append(list, rec)
	return rec, s.saveLocked(list)
}

func (s *AccountStore) SaveAddress(userID, email string, addr BillingAddress) (AccountRecord, error) {
	clean := addr.Sanitized()
	if !clean.IsComplete() {
		return AccountRecord{}, fmt.Errorf("Street address, city, and postal code are required.")
	}
	return s.UpsertAccount(AccountRecord{
		UserID:         userID,
		Email:          email,
		Address:        clean,
		AddressSkipped: false,
	})
}

func MaskEmail(email string) string {
	parts := strings.Split(strings.TrimSpace(email), "@")
	if len(parts) != 2 || len(parts[0]) == 0 {
		return email
	}
	local := parts[0]
	if len(local) <= 2 {
		return local[:1] + "***@" + parts[1]
	}
	return local[:2] + "***@" + parts[1]
}
