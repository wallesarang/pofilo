use crate::error::WhapeError;
use crate::types::*;
use rand::Rng;
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, CONTENT_TYPE, USER_AGENT};
use serde_json::json;
use std::time::Duration;

#[derive(Debug, Clone)]
pub struct AntiBanConfig {
    pub enabled: bool,
    pub min_delay_ms: u64,
    pub max_delay_ms: u64,
    pub simulate_typing: bool,
}

impl Default for AntiBanConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            min_delay_ms: 1500,
            max_delay_ms: 3800,
            simulate_typing: true,
        }
    }
}

#[derive(Clone)]
pub struct WhapeClient {
    api_key: String,
    base_url: String,
    http_client: reqwest::Client,
    anti_ban: AntiBanConfig,
}

impl WhapeClient {
    pub fn new(api_key: impl Into<String>) -> Result<Self, WhapeError> {
        let key = api_key.into().trim().to_string();
        if key.is_empty() {
            return Err(WhapeError::Auth("API key cannot be empty".to_string()));
        }

        let mut headers = HeaderMap::new();
        headers.insert("X-API-Key", HeaderValue::from_str(&key).map_err(|_| WhapeError::Auth("Invalid characters in API key".to_string()))?);
        headers.insert(ACCEPT, HeaderValue::from_static("application/json"));
        headers.insert(USER_AGENT, HeaderValue::from_static("whape-rust-sdk/0.1.0"));

        let http_client = reqwest::Client::builder()
            .default_headers(headers)
            .timeout(Duration::from_secs(15))
            .build()?;

        Ok(Self {
            api_key: key,
            base_url: "https://wapi.5araang.in".to_string(),
            http_client,
            anti_ban: AntiBanConfig::default(),
        })
    }

    pub fn with_base_url(mut self, url: impl Into<String>) -> Self {
        self.base_url = url.into().trim_end_matches('/').to_string();
        self
    }

    pub fn with_anti_ban(mut self, config: AntiBanConfig) -> Self {
        self.anti_ban = config;
        self
    }

    pub fn api_key(&self) -> &str {
        &self.api_key
    }

    /// Send a WhatsApp text message or OTP code
    pub async fn send(&self, to: &str, text: &str) -> Result<SendResponse, WhapeError> {
        let recipient = to.trim();
        let message = text.trim();

        if recipient.is_empty() {
            return Err(WhapeError::Validation("Recipient phone number is required".to_string()));
        }
        if message.is_empty() {
            return Err(WhapeError::Validation("Message text is required".to_string()));
        }

        let url = format!("{}/api/v1/send", self.base_url);
        let body = json!({
            "phone": recipient,
            "message": message,
            "options": {
                "simulateTyping": self.anti_ban.simulate_typing,
                "minDelayMs": self.anti_ban.min_delay_ms,
                "maxDelayMs": self.anti_ban.max_delay_ms
            }
        });

        let resp = self.http_client.post(&url)
            .header(CONTENT_TYPE, "application/json")
            .json(&body)
            .send()
            .await?;

        let status = resp.status();
        let res_json: serde_json::Value = resp.json().await?;

        if !status.is_success() {
            let err_msg = res_json.get("error").and_then(|v| v.as_str()).unwrap_or("Request failed").to_string();
            if status.as_u16() == 401 || status.as_u16() == 403 {
                return Err(WhapeError::Auth(err_msg));
            }
            if status.as_u16() == 429 {
                return Err(WhapeError::QuotaExceeded(err_msg));
            }
            return Err(WhapeError::Http { status: status.as_u16(), message: err_msg });
        }

        let send_res: SendResponse = serde_json::from_value(res_json)?;
        Ok(send_res)
    }

    /// Send announcement to a WhatsApp Channel or Newsletter
    pub async fn send_channel(&self, channel_id: &str, text: &str) -> Result<SendResponse, WhapeError> {
        let mut chan = channel_id.trim().to_string();
        if !chan.ends_with("@newsletter") {
            chan.push_str("@newsletter");
        }

        let url = format!("{}/api/v1/channel/send", self.base_url);
        let body = json!({
            "channelId": chan,
            "message": text.trim()
        });

        let resp = self.http_client.post(&url)
            .header(CONTENT_TYPE, "application/json")
            .json(&body)
            .send()
            .await?;

        let status = resp.status();
        let res_json: serde_json::Value = resp.json().await?;

        if !status.is_success() {
            let err_msg = res_json.get("error").and_then(|v| v.as_str()).unwrap_or("Channel dispatch failed").to_string();
            return Err(WhapeError::Http { status: status.as_u16(), message: err_msg });
        }

        let send_res: SendResponse = serde_json::from_value(res_json)?;
        Ok(send_res)
    }

    /// Broadcast messages to multiple contacts with human anti-ban pacing
    pub async fn broadcast(&self, recipients: &[&str], message: &str) -> Result<BroadcastSummary, WhapeError> {
        let total = recipients.len();
        if total == 0 {
            return Err(WhapeError::Validation("Recipients list cannot be empty".to_string()));
        }

        let mut sent = 0;
        let mut failed = 0;
        let mut results = Vec::with_capacity(total);
        let mut rng = rand::thread_rng();

        for (i, recipient) in recipients.iter().enumerate() {
            let res = if recipient.ends_with("@newsletter") {
                self.send_channel(recipient, message).await
            } else {
                self.send(recipient, message).await
            };

            match res {
                Ok(resp) => {
                    sent += 1;
                    results.push(BroadcastItem {
                        recipient: recipient.to_string(),
                        success: true,
                        message_id: resp.message_id,
                        error: None,
                    });
                }
                Err(err) => {
                    failed += 1;
                    results.push(BroadcastItem {
                        recipient: recipient.to_string(),
                        success: false,
                        message_id: None,
                        error: Some(err.to_string()),
                    });
                }
            }

            if i < total - 1 && self.anti_ban.enabled {
                let delay = rng.gen_range(self.anti_ban.min_delay_ms..=self.anti_ban.max_delay_ms);
                tokio::time::sleep(Duration::from_millis(delay)).await;
            }
        }

        Ok(BroadcastSummary {
            success: failed == 0,
            total,
            sent,
            failed,
            results,
        })
    }

    /// Check real-time daily quota and remaining message credits
    pub async fn get_quota(&self) -> Result<QuotaResponse, WhapeError> {
        let url = format!("{}/api/user/stats", self.base_url);
        let resp = self.http_client.get(&url).send().await?;

        let res_json: serde_json::Value = resp.json().await?;
        let limit = res_json.get("limit").and_then(|v| v.as_u64()).unwrap_or(200) as u32;
        let used = res_json.get("usedToday").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
        let rem = limit.saturating_sub(used);
        let total_sent = res_json.get("totalSent").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
        let plan = res_json.pointer("/profile/plan").and_then(|v| v.as_str()).unwrap_or("pro").to_string();

        Ok(QuotaResponse {
            limit,
            used_today: used,
            remaining_today: rem,
            total_sent,
            plan,
        })
    }
}
