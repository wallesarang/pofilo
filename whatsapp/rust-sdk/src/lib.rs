//! Official Rust client library for the Whape WhatsApp Developer API Gateway.

pub mod client;
pub mod error;
pub mod types;

pub use client::{AntiBanConfig, WhapeClient};
pub use error::WhapeError;
pub use types::*;
