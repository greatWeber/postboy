use std::time::Duration;

use reqwest::Client;

pub const DEFAULT_TIMEOUT_SECS: u64 = 30;
pub const MAX_BODY_BYTES: usize = 10 * 1024 * 1024; // 10 MB

pub fn build_client(timeout_secs: u64) -> Client {
    Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .connect_timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::limited(10))
        .user_agent(concat!("postboy/", env!("CARGO_PKG_VERSION")))
        .build()
        .expect("failed to build http client")
}
