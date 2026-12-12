# Whape – Official Rust SDK

Official asynchronous Rust client library for the **Whape WhatsApp Developer Gateway** with Anti-Ban Protection and Channel broadcast capabilities.

## Installation

Add to your `Cargo.toml`:

```toml
[dependencies]
whape = "0.1"
tokio = { version = "1", features = ["full"] }
```

## Quick Start

```rust
use whape::WhapeClient;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = WhapeClient::new("wh_live_your_api_key_here")?;

    // 1. Send direct WhatsApp message or OTP
    let response = client.send("+919876543210", "Your verification code is 847291.").await?;
    println!("Delivered! Message ID: {:?}", response.message_id);

    // 2. Broadcast with Anti-Ban Pacing
    let recipients = ["+919876543210", "+919876543211"];
    let summary = client.broadcast(&recipients, "Webinar starts in 15 mins!").await?;
    println!("Broadcast completed: {} sent, {} failed", summary.sent, summary.failed);

    // 3. Post to WhatsApp Channel
    client.send_channel("120363177995644671@newsletter", "Version 2.0 announcement!").await?;

    Ok(())
}
```
