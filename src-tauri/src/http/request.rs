use reqwest::header::CONTENT_TYPE;
use reqwest::{Client, Method, Url};
use serde::{Deserialize, Serialize};

use super::error::{AppError, ErrorKind};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyValue {
    pub id: String,
    pub key: String,
    pub value: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RawType {
    Json,
    Text,
    Xml,
    Html,
}

impl RawType {
    pub fn content_type(self) -> &'static str {
        match self {
            RawType::Json => "application/json",
            RawType::Text => "text/plain",
            RawType::Xml => "application/xml",
            RawType::Html => "text/html",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum RequestBody {
    None,
    #[serde(rename = "form-data", rename_all = "camelCase")]
    FormData { params: Vec<KeyValue> },
    #[serde(rename_all = "camelCase")]
    Urlencoded { params: Vec<KeyValue> },
    #[serde(rename_all = "camelCase")]
    Raw { raw_type: RawType, raw: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum Auth {
    None,
    #[serde(rename_all = "camelCase")]
    Bearer { token: String },
    #[serde(rename_all = "camelCase")]
    Basic { username: String, password: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    pub id: String,
    pub name: String,
    pub method: String,
    pub url: String,
    pub params: Vec<KeyValue>,
    pub headers: Vec<KeyValue>,
    pub body: RequestBody,
    pub auth: Auth,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponse {
    pub request_id: String,
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<(String, String)>,
    pub time_ms: u64,
    pub size_bytes: usize,
    pub body_base64: String,
    pub content_type: String,
    pub truncated: bool,
}

fn enabled_pairs(rows: &[KeyValue]) -> Vec<(&str, &str)> {
    rows.iter()
        .filter(|r| r.enabled && !r.key.is_empty())
        .map(|r| (r.key.as_str(), r.value.as_str()))
        .collect()
}

pub fn build_request(
    client: &Client,
    r: &HttpRequest,
) -> Result<reqwest::RequestBuilder, AppError> {
    let method_str = r.method.to_uppercase();
    let method = Method::from_bytes(method_str.as_bytes())
        .map_err(|e| AppError::new(ErrorKind::InvalidUrl, format!("invalid method: {e}")))?;
    let url = Url::parse(&r.url)
        .map_err(|e| AppError::new(ErrorKind::InvalidUrl, format!("invalid url: {e}")))?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err(AppError::new(
            ErrorKind::InvalidUrl,
            format!("unsupported url scheme: {}", url.scheme()),
        ));
    }

    let mut rb = client.request(method, url);

    let query = enabled_pairs(&r.params);
    if !query.is_empty() {
        rb = rb.query(&query);
    }

    for h in &r.headers {
        if h.enabled && !h.key.is_empty() {
            rb = rb.header(h.key.as_str(), h.value.as_str());
        }
    }

    match &r.auth {
        Auth::None => {}
        Auth::Bearer { token } => {
            rb = rb.bearer_auth(token);
        }
        Auth::Basic { username, password } => {
            rb = rb.basic_auth(username, Some(password));
        }
    }

    // Body is not meaningful for GET/HEAD.
    let body_allowed = !matches!(method_str.as_str(), "GET" | "HEAD");
    if body_allowed {
        let has_user_content_type = r
            .headers
            .iter()
            .any(|h| h.enabled && h.key.eq_ignore_ascii_case("content-type"));
        match &r.body {
            RequestBody::None => {}
            RequestBody::Urlencoded { params } => {
                rb = rb.form(&enabled_pairs(params));
            }
            RequestBody::FormData { params } => {
                let mut form = reqwest::multipart::Form::new();
                for p in params.iter().filter(|p| p.enabled && !p.key.is_empty()) {
                    form = form.text(p.key.clone(), p.value.clone());
                }
                rb = rb.multipart(form);
            }
            RequestBody::Raw { raw_type, raw } => {
                if !has_user_content_type {
                    rb = rb.header(CONTENT_TYPE, raw_type.content_type());
                }
                rb = rb.body(raw.clone());
            }
        }
    }

    Ok(rb)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_frontend_request_json() {
        let json = r#"{
            "id": "abc-123",
            "name": "login",
            "method": "POST",
            "url": "https://httpbin.org/post",
            "params": [
                { "id": "p1", "key": "debug", "value": "1", "enabled": true }
            ],
            "headers": [
                { "id": "h1", "key": "X-Custom", "value": "yes", "enabled": true },
                { "id": "h2", "key": "X-Skipped", "value": "no", "enabled": false }
            ],
            "body": { "kind": "raw", "rawType": "json", "raw": "{\"a\": 1}" },
            "auth": { "kind": "bearer", "token": "tok" }
        }"#;
        let req: HttpRequest = serde_json::from_str(json).unwrap();
        assert_eq!(req.method, "POST");
        assert!(matches!(req.body, RequestBody::Raw { raw_type: RawType::Json, .. }));
        assert!(matches!(req.auth, Auth::Bearer { .. }));
    }

    #[test]
    fn parses_body_and_auth_variants() {
        let form: HttpRequest = serde_json::from_str(
            r#"{
                "id": "x", "name": "n", "method": "PUT", "url": "http://a.b",
                "params": [], "headers": [],
                "body": { "kind": "form-data", "params": [] },
                "auth": { "kind": "basic", "username": "u", "password": "p" }
            }"#,
        )
        .unwrap();
        assert!(matches!(form.body, RequestBody::FormData { .. }));
        assert!(matches!(form.auth, Auth::Basic { .. }));

        let none: HttpRequest = serde_json::from_str(
            r#"{
                "id": "x", "name": "n", "method": "GET", "url": "http://a.b",
                "params": [], "headers": [],
                "body": { "kind": "none" },
                "auth": { "kind": "none" }
            }"#,
        )
        .unwrap();
        assert!(matches!(none.body, RequestBody::None));
    }

    #[test]
    fn rejects_non_http_schemes() {
        let client = crate::http::client::build_client(5);
        let req: HttpRequest = serde_json::from_str(
            r#"{
                "id": "x", "name": "n", "method": "GET", "url": "ftp://a.b",
                "params": [], "headers": [],
                "body": { "kind": "none" },
                "auth": { "kind": "none" }
            }"#,
        )
        .unwrap();
        let err = build_request(&client, &req).unwrap_err();
        assert_eq!(err.kind, ErrorKind::InvalidUrl);
    }

    #[test]
    fn serializes_response_as_camel_case() {
        let resp = HttpResponse {
            request_id: "r1".into(),
            status: 200,
            status_text: "OK".into(),
            headers: vec![("Content-Type".into(), "application/json".into())],
            time_ms: 12,
            size_bytes: 3,
            body_base64: "e30=".into(),
            content_type: "application/json".into(),
            truncated: false,
        };
        let v: serde_json::Value = serde_json::to_value(&resp).unwrap();
        assert_eq!(v["requestId"], "r1");
        assert_eq!(v["timeMs"], 12);
        assert_eq!(v["bodyBase64"], "e30=");
        assert_eq!(v["truncated"], false);
    }
}
