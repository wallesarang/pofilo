# Whape – Official Python SDK

[![PyPI version](https://img.shields.io/pypi/v/whape.svg?color=25D366)](https://pypi.org/project/whape/)
[![Python Versions](https://img.shields.io/pypi/pyversions/whape.svg)](https://pypi.org/project/whape/)
[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](https://opensource.org/licenses/MIT)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](#)

Official lightweight Python client library for the **[Whape WhatsApp Developer Gateway](https://whape.5araang.in)**.

**Zero external dependencies** (uses standard library `urllib` and `threading`). Compatible with **Python 3.8+**, **FastAPI**, **Django**, **Flask**, **Celery**, and **Asyncio/Threads**.

Includes **Strict Anti-Ban Protection Queue**, **Broadcast Engine with Human Pacing & Jitter**, and **WhatsApp Channels / Newsletters (`@newsletter`)** support.

---

## 🚀 Installation

```bash
pip install whape
```

---

## ⚡ Quick Start

```python
import whape

# Initialize with your API key
client = whape.Whape("wh_live_your_api_key_here")

# 1. Send direct transactional WhatsApp message
response = client.send(
    to="+919876543210",
    text="Your verification code is 847291. Valid for 10 minutes."
)

print(response)
# {'success': True, 'status': 'delivered', 'recipient': '+919876543210', 'messageId': '3EB0...'}
```

---

## 🛡️ Anti-Ban Protector & Human Typing Pacing

WhatsApp algorithms actively flag and ban numbers that send bursts of instant automated dispatches.

`whape` includes an **Anti-Ban Protection Engine** that:
1. Emulates human presence (`composing` typing status).
2. Calculates realistic typing duration based on message length.
3. Injects randomized cooldown delays (jitter) between consecutive dispatches.
4. Serializes requests via a thread-safe FIFO queue.

### Customizing Anti-Ban Parameters

```python
import whape

client = whape.Whape(
    api_key="wh_live_...",
    anti_ban={
        "enabled": True,          # Enable human pacing (default: True)
        "min_delay_ms": 1500,     # Minimum wait between sends in ms (default: 1500)
        "max_delay_ms": 3800,     # Maximum randomized cooldown in ms (default: 3800)
        "simulate_typing": True   # Emit typing indicator before dispatch (default: True)
    }
)
```

---

## 📢 WhatsApp Channels & Newsletters (`@newsletter`)

Directly post announcements to WhatsApp Channels or Newsletters:

```python
response = client.send_channel(
    channel_id="120363177995644671@newsletter",
    text="📢 Product Update: Version 2.0 is now live for all users!"
)

print(response)
```

---

## 📣 Safe Broadcast Engine with Live Progress

Broadcast to multiple recipients safely with automatic cooldown pacing and real-time progress callbacks:

```python
recipients = [
    "+919876543210",
    "+919876543211",
    "+919876543212"
]

def on_progress(p):
    print(f"[{p['percent']}%] Sent to {p['current_recipient']} (Sent: {p['sent']}/{p['total']})")

summary = client.broadcast(
    recipients=recipients,
    message="Reminder: Your demo starts in 15 minutes!",
    on_progress=on_progress
)

print(f"Broadcast completed: {summary['sent']} sent, {summary['failed']} failed")
```

---

## 📊 Account Quota & Gateway Status

```python
# Fetch remaining credits and daily quota
quota = client.get_quota()
print(f"Plan: {quota['plan']} | Remaining: {quota['remainingToday']}/{quota['limit']}")

# Check gateway health
health = client.get_status()
print(f"Gateway status: {health['status']}")
```

---

## 🧰 Context Manager & Clean Exit

```python
with whape.Whape("wh_live_...") as client:
    client.send(to="+919876543210", text="Transaction verified.")
```

---

## ⚠️ Error Handling

The SDK provides specific typed exceptions for robust error handling:

```python
import whape
from whape import WhapeAuthError, WhapeQuotaExceededError, WhapeValidationError, WhapeError

client = whape.Whape("wh_live_...")

try:
    client.send(to="+919876543210", text="Welcome aboard!")
except WhapeAuthError:
    print("Invalid or revoked API key! Please check your credentials.")
except WhapeQuotaExceededError as e:
    print(f"Daily limit reached: {e}")
except WhapeValidationError as e:
    print(f"Invalid phone number or empty message: {e}")
except WhapeError as e:
    print(f"Gateway error ({e.status_code}): {e.message}")
```

---

## 📄 License

MIT © [Whape](https://whape.5araang.in)
