use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Instant;

use base64::Engine;
use tauri::State;
use tokio::sync::oneshot;

use crate::http::client::{build_client, DEFAULT_TIMEOUT_SECS, MAX_BODY_BYTES};
use crate::http::error::{AppError, ErrorKind};
use crate::http::request::{build_request, HttpRequest, HttpResponse};

#[derive(Default)]
pub struct AppState {
    /// request_id -> cancellation sender for in-flight requests
    pub inflight: Mutex<HashMap<String, oneshot::Sender<()>>>,
}

#[tauri::command]
pub async fn send_request(
    state: State<'_, AppState>,
    request: HttpRequest,
) -> Result<HttpResponse, AppError> {
    let request_id = request.id.clone();
    let client = build_client(DEFAULT_TIMEOUT_SECS);
    let rb = build_request(&client, &request)?;

    let (tx, rx) = oneshot::channel::<()>();
    state
        .inflight
        .lock()
        .unwrap()
        .insert(request_id.clone(), tx);

    let started = Instant::now();
    let result = tokio::select! {
        res = rb.send() => res.map_err(AppError::from),
        _ = rx => Err(AppError::new(ErrorKind::Canceled, "request canceled")),
    };
    state.inflight.lock().unwrap().remove(&request_id);

    let mut response = result?;
    let status = response.status();
    let status_text = status.canonical_reason().unwrap_or("").to_string();
    let headers: Vec<(String, String)> = response
        .headers()
        .iter()
        .map(|(k, v)| {
            (
                k.as_str().to_string(),
                String::from_utf8_lossy(v.as_bytes()).to_string(),
            )
        })
        .collect();
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();

    let mut body: Vec<u8> = Vec::new();
    let mut truncated = false;
    while let Some(chunk) = response.chunk().await.map_err(AppError::from)? {
        if body.len() + chunk.len() > MAX_BODY_BYTES {
            let remain = MAX_BODY_BYTES - body.len();
            body.extend_from_slice(&chunk[..remain]);
            truncated = true;
            break;
        }
        body.extend_from_slice(&chunk);
    }
    let time_ms = started.elapsed().as_millis() as u64;
    let size_bytes = body.len();

    Ok(HttpResponse {
        request_id,
        status: status.as_u16(),
        status_text,
        headers,
        time_ms,
        size_bytes,
        body_base64: base64::engine::general_purpose::STANDARD.encode(&body),
        content_type,
        truncated,
    })
}

#[tauri::command]
pub async fn cancel_request(
    state: State<'_, AppState>,
    request_id: String,
) -> Result<bool, AppError> {
    let tx = state.inflight.lock().unwrap().remove(&request_id);
    if let Some(tx) = tx {
        let _ = tx.send(());
        Ok(true)
    } else {
        Ok(false)
    }
}
