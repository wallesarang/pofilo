// Package whape provides the official Go SDK for the Whape WhatsApp Developer API Gateway.
package whape

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

const (
	DefaultBaseURL = "https://wapi.5araang.in"
	DefaultTimeout = 15 * time.Second
)

// AntiBanConfig controls human presence simulation and pacing
type AntiBanConfig struct {
	Enabled        bool
	MinDelayMs     int
	MaxDelayMs     int
	SimulateTyping bool
}

// Client represents the Whape API client
type Client struct {
	apiKey     string
	baseURL    string
	httpClient *http.Client
	antiBan    AntiBanConfig
}

// Option allows functional configuration of the Client
type Option func(*Client)

func WithBaseURL(url string) Option {
	return func(c *Client) {
		c.baseURL = strings.TrimRight(url, "/")
	}
}

func WithHTTPClient(client *http.Client) Option {
	return func(c *Client) {
		c.httpClient = client
	}
}

func WithAntiBan(cfg AntiBanConfig) Option {
	return func(c *Client) {
		c.antiBan = cfg
	}
}

// NewClient initializes a new Whape Client with your secret API key
func NewClient(apiKey string, opts ...Option) (*Client, error) {
	key := strings.TrimSpace(apiKey)
	if key == "" {
		return nil, errors.New("whape: api key is required (e.g. wh_live_...)")
	}

	c := &Client{
		apiKey:  key,
		baseURL: DefaultBaseURL,
		httpClient: &http.Client{
			Timeout: DefaultTimeout,
		},
		antiBan: AntiBanConfig{
			Enabled:        true,
			MinDelayMs:     1500,
			MaxDelayMs:     3800,
			SimulateTyping: true,
		},
	}

	for _, opt := range opts {
		opt(c)
	}

	return c, nil
}

type SendResponse struct {
	Success   bool   `json:"success"`
	Status    string `json:"status,omitempty"`
	MessageID string `json:"messageId,omitempty"`
	Recipient string `json:"recipient,omitempty"`
	Error     string `json:"error,omitempty"`
}

type QuotaResponse struct {
	Limit          int    `json:"limit"`
	UsedToday      int    `json:"usedToday"`
	RemainingToday int    `json:"remainingToday"`
	TotalSent      int    `json:"totalSent"`
	Plan           string `json:"plan"`
}

type BroadcastProgress struct {
	Sent             int
	Failed           int
	Total            int
	Percent          int
	CurrentRecipient string
	Success          bool
}

type BroadcastResult struct {
	Recipient string `json:"recipient"`
	Success   bool   `json:"success"`
	MessageID string `json:"messageId,omitempty"`
	Error     string `json:"error,omitempty"`
}

type BroadcastSummary struct {
	Success bool              `json:"success"`
	Total   int               `json:"total"`
	Sent    int               `json:"sent"`
	Failed  int               `json:"failed"`
	Results []BroadcastResult `json:"results"`
}

func (c *Client) request(ctx context.Context, endpoint, method string, payload any, out any) error {
	url := fmt.Sprintf("%s/%s", c.baseURL, strings.TrimLeft(endpoint, "/"))

	var body io.Reader
	if payload != nil {
		b, err := json.Marshal(payload)
		if err != nil {
			return fmt.Errorf("whape: json marshal error: %w", err)
		}
		body = bytes.NewReader(b)
	}

	req, err := http.NewRequestWithContext(ctx, method, url, body)
	if err != nil {
		return fmt.Errorf("whape: new request error: %w", err)
	}

	req.Header.Set("X-API-Key", c.apiKey)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "whape-go-sdk/1.0.0")
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("whape: request error: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return fmt.Errorf("whape: read body error: %w", err)
	}

	if resp.StatusCode >= 400 {
		var errResp struct {
			Error string `json:"error"`
		}
		_ = json.Unmarshal(respBytes, &errResp)
		msg := errResp.Error
		if msg == "" {
			msg = fmt.Sprintf("HTTP %d: %s", resp.StatusCode, http.StatusText(resp.StatusCode))
		}
		return errors.New(msg)
	}

	if out != nil && len(respBytes) > 0 {
		if err := json.Unmarshal(respBytes, out); err != nil {
			return fmt.Errorf("whape: json unmarshal error: %w", err)
		}
	}

	return nil
}

// Send dispatches a direct WhatsApp text message or OTP code
func (c *Client) Send(ctx context.Context, to, text string) (*SendResponse, error) {
	phone := strings.TrimSpace(to)
	msg := strings.TrimSpace(text)

	if phone == "" {
		return nil, errors.New("whape: recipient phone number is required")
	}
	if msg == "" {
		return nil, errors.New("whape: message text is required")
	}

	payload := map[string]any{
		"phone":   phone,
		"message": msg,
		"options": map[string]any{
			"simulateTyping": c.antiBan.SimulateTyping,
			"minDelayMs":     c.antiBan.MinDelayMs,
			"maxDelayMs":     c.antiBan.MaxDelayMs,
		},
	}

	var res SendResponse
	if err := c.request(ctx, "/api/v1/send", http.MethodPost, payload, &res); err != nil {
		return nil, err
	}
	return &res, nil
}

// SendChannel broadcasts directly to a WhatsApp Channel or Newsletter
func (c *Client) SendChannel(ctx context.Context, channelID, text string) (*SendResponse, error) {
	chanID := strings.TrimSpace(channelID)
	if !strings.HasSuffix(chanID, "@newsletter") {
		chanID += "@newsletter"
	}

	payload := map[string]string{
		"channelId": chanID,
		"message":   text,
	}

	var res SendResponse
	if err := c.request(ctx, "/api/v1/channel/send", http.MethodPost, payload, &res); err != nil {
		return nil, err
	}
	return &res, nil
}

// Broadcast sends messages with client-side anti-ban cooldown jitter and optional live progress callbacks
func (c *Client) Broadcast(ctx context.Context, recipients []string, message string, onProgress func(BroadcastProgress)) (*BroadcastSummary, error) {
	if len(recipients) == 0 {
		return nil, errors.New("whape: recipients list cannot be empty")
	}

	total := len(recipients)
	sent := 0
	failed := 0
	results := make([]BroadcastResult, 0, total)

	r := rand.New(rand.NewSource(time.Now().UnixNano()))

	for i, rcpt := range recipients {
		var res *SendResponse
		var err error

		if strings.HasSuffix(rcpt, "@newsletter") {
			res, err = c.SendChannel(ctx, rcpt, message)
		} else {
			res, err = c.Send(ctx, rcpt, message)
		}

		if err != nil {
			failed++
			results = append(results, BroadcastResult{Recipient: rcpt, Success: false, Error: err.Error()})
			if onProgress != nil {
				onProgress(BroadcastProgress{
					Sent: sent, Failed: failed, Total: total,
					Percent: int(float64(i+1) / float64(total) * 100),
					CurrentRecipient: rcpt, Success: false,
				})
			}
		} else {
			sent++
			results = append(results, BroadcastResult{Recipient: rcpt, Success: true, MessageID: res.MessageID})
			if onProgress != nil {
				onProgress(BroadcastProgress{
					Sent: sent, Failed: failed, Total: total,
					Percent: int(float64(i+1) / float64(total) * 100),
					CurrentRecipient: rcpt, Success: true,
				})
			}
		}

		if i < total-1 && c.antiBan.Enabled {
			delay := r.Intn(c.antiBan.MaxDelayMs-c.antiBan.MinDelayMs+1) + c.antiBan.MinDelayMs
			select {
			case <-time.After(time.Duration(delay) * time.Millisecond):
			case <-ctx.Done():
				return nil, ctx.Err()
			}
		}
	}

	return &BroadcastSummary{
		Success: failed == 0,
		Total:   total,
		Sent:    sent,
		Failed:  failed,
		Results: results,
	}, nil
}

// GetQuota returns real-time daily usage, limits, and remaining credits
func (c *Client) GetQuota(ctx context.Context) (*QuotaResponse, error) {
	var raw struct {
		Limit          int `json:"limit"`
		UsedToday      int `json:"usedToday"`
		RemainingToday int `json:"remainingToday"`
		Today          struct {
			Limit int `json:"limit"`
			Sent  int `json:"sent"`
		} `json:"today"`
		TotalSent int `json:"totalSent"`
		Profile   struct {
			Plan string `json:"plan"`
		} `json:"profile"`
	}

	if err := c.request(ctx, "/api/user/stats", http.MethodGet, nil, &raw); err != nil {
		return nil, err
	}

	limit := raw.Limit
	if limit == 0 {
		limit = raw.Today.Limit
	}
	if limit == 0 {
		limit = 200
	}

	used := raw.UsedToday
	if used == 0 {
		used = raw.Today.Sent
	}

	rem := raw.RemainingToday
	if rem == 0 {
		rem = limit - used
		if rem < 0 {
			rem = 0
		}
	}

	plan := raw.Profile.Plan
	if plan == "" {
		plan = "pro"
	}

	return &QuotaResponse{
		Limit:          limit,
		UsedToday:      used,
		RemainingToday: rem,
		TotalSent:      raw.TotalSent,
		Plan:           plan,
	}, nil
}
