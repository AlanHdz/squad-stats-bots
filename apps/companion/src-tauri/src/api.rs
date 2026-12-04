use std::{fmt, time::Duration};

use anyhow::anyhow;
use reqwest::{Client, RequestBuilder, Response, StatusCode};
use serde::Serialize;
use serde_json::Value;

use crate::config::{APP_KEY, Config};

#[derive(Debug)]
pub enum ApiError {
    Unauthorized,
    Forbidden,
    Other(anyhow::Error),
}

impl fmt::Display for ApiError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ApiError::Unauthorized => write!(f, "El servidor rechazó esta versión de Squad Stats"),
            ApiError::Forbidden => write!(f, "Esta cuenta de LoL no está registrada en el bot"),
            ApiError::Other(err) => write!(f, "{err:#}"),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Presence {
    pub puuid: String,
    pub phase: String,
    pub queue_id: Option<i64>,
    pub game_mode: Option<String>,
    pub game_id: Option<u64>,
    pub champion_id: Option<i64>,
}

impl Presence {
    pub fn offline(puuid: &str) -> Self {
        Self {
            puuid: puuid.to_string(),
            phase: "Offline".to_string(),
            queue_id: None,
            game_mode: None,
            game_id: None,
            champion_id: None,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct MatchUpload<'a> {
    puuid: &'a str,
    game: &'a Value,
}

#[derive(Clone)]
pub struct Api {
    http: Client,
}

impl Api {
    pub fn new() -> anyhow::Result<Self> {
        let http = Client::builder()
            .timeout(Duration::from_secs(20))
            .user_agent(concat!("squad-stats-companion/", env!("CARGO_PKG_VERSION")))
            .build()?;
        Ok(Self { http })
    }

    pub async fn post_match(&self, config: &Config, puuid: &str, game: &Value) -> Result<(), ApiError> {
        let req = self
            .http
            .post(url(config, "/companion/matches"))
            .json(&MatchUpload { puuid, game });
        self.send(config, req).await.map(|_| ())
    }

    pub async fn post_presence(&self, config: &Config, presence: &Presence) -> Result<(), ApiError> {
        let req = self
            .http
            .post(url(config, "/companion/presence"))
            .timeout(Duration::from_secs(5))
            .json(presence);
        self.send(config, req).await.map(|_| ())
    }

    async fn send(&self, config: &Config, req: RequestBuilder) -> Result<Response, ApiError> {
        let res = req
            .bearer_auth(APP_KEY)
            .header("X-Install-Id", &config.install_id)
            .send()
            .await
            .map_err(|e| ApiError::Other(anyhow!("No pude contactar al servidor: {e}")))?;

        match res.status() {
            status if status.is_success() || status == StatusCode::CONFLICT => Ok(res),
            StatusCode::UNAUTHORIZED => Err(ApiError::Unauthorized),
            StatusCode::FORBIDDEN => Err(ApiError::Forbidden),
            status => {
                let body = res.text().await.unwrap_or_default();
                let preview: String = body.chars().take(200).collect();
                Err(ApiError::Other(anyhow!("El servidor respondió {status}: {preview}")))
            }
        }
    }
}

fn url(config: &Config, path: &str) -> String {
    format!("{}{}", config.server_url().trim_end_matches('/'), path)
}
