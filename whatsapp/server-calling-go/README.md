# Go WhatsApp calling engine

A standalone Go replacement for `../server-calling`. No Node, Chromium, local
transformer model, or Node native VoIP module is required. The React workspace
Calling tab and the bundled browser console use the same HTTP routes.

## Run

Install Go 1.25 or newer. For Linux speech playback, install ffmpeg; macOS can
use its built-in `say` and `afconvert` tools. Copy `.env.example` to `.env` and
set your own credentials. From this directory:

```sh
go mod download
go test ./...
go build -trimpath -ldflags='-s -w' -o whape-calling .
./whape-calling
```

Open http://127.0.0.1:3200, or the workspace Calling tab. Click Connect and pair
with QR or your own phone number. The service binds to loopback only; it is a
local companion, not an authenticated multi-tenant public service. Configure
`CALL_ALLOWED_ORIGINS` for your workspace frontend origin.

Connection and call startup are explicit. The engine does not resume a saved
session at startup, automatically reconnect the WhatsApp client, redial dropped
calls, or offer a call reconnect control. After a connection failure, Connect
starts a new connection only when requested. A previously paired session can
be reused by that explicit action. Ended calls remain ended.

The session is stored in `wa-go-session/`; local calling configuration is stored
with mode 0600 in `calling-go-config.json`. Keep both private. VPS sync stores
account display metadata only, never the workspace JWT. Pair this companion as
a linked device; syncing a workspace profile does not transfer its WhatsApp session.

## Voice and AI

Calling AI uses the configured calling provider credentials. Incoming voice-note
replies are handled by the separate `../server-go` gateway: speech-to-text,
text-model response, OGG/Opus synthesis, then a native WhatsApp PTT send. Enable
AI and voice-note replies in Wapp AI settings. Early-access model connectors
(OpenAI, Anthropic, DeepSeek, OpenRouter, Gemini, Groq) authorize text generation
only; configure server speech credentials separately. ffmpeg is required for
voice-note fallback conversion. Failed STT/TTS sends no substitute text reply.

BYOK text generation has no generation fee or daily AI generation cap. The main
gateway records ₹0.10 for each successful outbound WhatsApp or Telegram message
in a BYOK workspace, including a successful voice-note send. Failed sends and
unsent drafts are not charged. This ledger records usage; payment collection is
not performed by this calling companion.

## Validation and memory

Tests cover continuous audio frames, simulated call lifecycle, settings, account
metadata sync, blocked origins, and disconnect without call retry. Real calls
still require a paired account and a network/device test. An idle process memory
measurement is not a loaded-call benchmark. Measure RSS on the deployment host
with representative concurrent calls before promising RAM savings.

The database connectors currently support Supabase, Neon, and Cloudflare. Their
existing early-access connection checks do not provide universal database drivers
or automatic replication. More database types and a reference design need an
explicit scope before extending them.
