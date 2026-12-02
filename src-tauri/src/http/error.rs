use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // TooLarge is reserved for explicit size-limit errors
pub enum ErrorKind {
    Timeout,
    Dns,
    Connect,
    Tls,
    Canceled,
    TooLarge,
    InvalidUrl,
    Other,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub kind: ErrorKind,
    pub message: String,
}

impl AppError {
    pub fn new(kind: ErrorKind, message: impl Into<String>) -> Self {
        Self {
            kind,
            message: message.into(),
        }
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "[{:?}] {}", self.kind, self.message)
    }
}

impl std::error::Error for AppError {}

impl From<reqwest::Error> for AppError {
    fn from(e: reqwest::Error) -> Self {
        let msg = e.to_string();
        let lower = msg.to_lowercase();
        let kind = if e.is_timeout() {
            ErrorKind::Timeout
        } else if e.is_connect() && (lower.contains("dns") || lower.contains("lookup")) {
            ErrorKind::Dns
        } else if e.is_connect() && (lower.contains("certificate") || lower.contains("tls")) {
            ErrorKind::Tls
        } else if e.is_connect() {
            ErrorKind::Connect
        } else {
            ErrorKind::Other
        };
        AppError::new(kind, msg)
    }
}
