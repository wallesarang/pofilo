package config

import (
	"crypto/rand"
	"encoding/hex"
	"log"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port              string
	NodeEnv           string
	AdminSecret       string
	WorkerSecret      string
	JwtSecret         string
	SupabaseURL       string
	SupabaseKey       string
	ResendAPIKey      string
	ResendFrom        string
	RazorpayKeyID     string
	RazorpayKeySecret string
	MerchantUPIID     string
	MerchantName      string
	BasicPriceINR     float64
	ProPriceINR       float64
	AIDefaultProvider string
	GroqAPIKey        string
	GeminiAPIKey      string
	OpenAIAPIKey      string
	DeepSeekAPIKey    string
	OpenRouterAPIKey  string
}

func Load() *Config {
	_ = godotenv.Overload(".env")
	if exe, err := os.Executable(); err == nil {
		_ = godotenv.Overload(strings.TrimSuffix(exe, "whape-go") + ".env")
	}

	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if jwtSecret == "" {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		jwtSecret = hex.EncodeToString(b)
		log.Println("[CONFIG] WARNING: JWT_SECRET not set in .env — using ephemeral random secret")
	}

	adminSecret := strings.TrimSpace(os.Getenv("ADMIN_SECRET"))
	workerSecret := strings.TrimSpace(os.Getenv("WORKER_SECRET"))
	if workerSecret == "" {
		workerSecret = adminSecret
	}

	basicPrice, err := strconv.ParseFloat(getEnv("BASIC_TIER_PRICE_INR", "100"), 64)
	if err != nil {
		basicPrice = 100
	}
	proPrice, err := strconv.ParseFloat(getEnv("PRO_TIER_PRICE_INR", "299"), 64)
	if err != nil {
		proPrice = 299
	}

	return &Config{
		Port:              getEnv("PORT", "3100"),
		NodeEnv:           getEnv("NODE_ENV", "production"),
		AdminSecret:       adminSecret,
		WorkerSecret:      workerSecret,
		JwtSecret:         jwtSecret,
		SupabaseURL:       strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"),
		SupabaseKey:       strings.TrimSpace(os.Getenv("SUPABASE_SERVICE_ROLE_KEY")),
		ResendAPIKey:      strings.TrimSpace(os.Getenv("RESEND_API_KEY")),
		ResendFrom:        getEnv("RESEND_FROM_EMAIL", "Whape <otp@qrwalla.in>"),
		RazorpayKeyID:     strings.TrimSpace(os.Getenv("RAZORPAY_KEY_ID")),
		RazorpayKeySecret: strings.TrimSpace(os.Getenv("RAZORPAY_KEY_SECRET")),
		MerchantUPIID:     getEnv("MERCHANT_UPI_ID", "7034624263@ptsbi"),
		MerchantName:      getEnv("MERCHANT_NAME", "Whape"),
		BasicPriceINR:     basicPrice,
		ProPriceINR:       proPrice,
		AIDefaultProvider: strings.ToLower(getEnv("AI_DEFAULT_PROVIDER", "groq")),
		GroqAPIKey:        strings.TrimSpace(os.Getenv("GROQ_API_KEY")),
		GeminiAPIKey:      strings.TrimSpace(os.Getenv("GEMINI_API_KEY")),
		OpenAIAPIKey:      strings.TrimSpace(os.Getenv("OPENAI_API_KEY")),
		DeepSeekAPIKey:    strings.TrimSpace(os.Getenv("DEEPSEEK_API_KEY")),
		OpenRouterAPIKey:  strings.TrimSpace(os.Getenv("OPENROUTER_API_KEY")),
	}
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
