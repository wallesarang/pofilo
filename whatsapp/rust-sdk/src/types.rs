use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SendResponse {
    pub success: bool,
    pub status: Option<String>,
    #[serde(rename = "messageId")]
    pub message_id: Option<String>,
    pub recipient: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuotaResponse {
    pub limit: u32,
    #[serde(rename = "usedToday")]
    pub used_today: u32,
    #[serde(rename = "remainingToday")]
    pub remaining_today: u32,
    #[serde(rename = "totalSent")]
    pub total_sent: u32,
    pub plan: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BroadcastItem {
    pub recipient: String,
    pub success: bool,
    #[serde(rename = "messageId")]
    pub message_id: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BroadcastSummary {
    pub success: bool,
    pub total: usize,
    pub sent: usize,
    pub failed: usize,
    pub results: Vec<BroadcastItem>,
}
