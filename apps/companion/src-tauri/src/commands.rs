use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_autostart::ManagerExt;

use crate::{
    assets::{self, GameData},
    cache::Account,
    config::{APP_KEY, BUILT_IN_SERVER_URL, Config},
    model::{GameView, MatchRow},
    ranked::RankSnapshot,
    timeline::{self, TimelineView},
    state::{Shared, Status, update_status},
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerInfo {
    url: String,
    custom_url: String,
    built_in_url: &'static str,
    has_app_key: bool,
    install_id: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    server: ServerInfo,
    status: Status,
    autostart: bool,
    version: &'static str,
    data_dir: String,
}

fn server_info(config: &Config) -> ServerInfo {
    ServerInfo {
        url: config.server_url().to_string(),
        custom_url: config.server_url.clone(),
        built_in_url: BUILT_IN_SERVER_URL,
        has_app_key: !APP_KEY.is_empty(),
        install_id: config.install_id.clone(),
    }
}

#[tauri::command]
pub fn get_state(app: AppHandle, shared: State<'_, Arc<Shared>>) -> AppState {
    AppState {
        server: server_info(&shared.config()),
        status: shared.status.lock().unwrap().clone(),
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        version: env!("CARGO_PKG_VERSION"),
        data_dir: shared.dir.display().to_string(),
    }
}

#[tauri::command]
pub fn set_server_url(app: AppHandle, shared: State<'_, Arc<Shared>>, url: String) -> Result<ServerInfo, String> {
    let url = url.trim().trim_end_matches('/').to_string();
    if !url.is_empty() && !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("La URL debe empezar con https:// o http://".to_string());
    }
    let mut config = shared.config();
    config.server_url = url;
    shared.set_config(config.clone()).map_err(|e| format!("{e:#}"))?;
    update_status(&app, |s| s.problem = None);
    shared.sync_now.notify_one();
    Ok(server_info(&config))
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let autolaunch = app.autolaunch();
    let result = if enabled { autolaunch.enable() } else { autolaunch.disable() };
    result.map_err(|e| e.to_string())?;
    autolaunch.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn sync_now(shared: State<'_, Arc<Shared>>) {
    shared.sync_now.notify_one();
}

#[tauri::command]
pub fn get_accounts(shared: State<'_, Arc<Shared>>) -> Result<Vec<Account>, String> {
    shared.cache.accounts().map_err(|e| format!("{e:#}"))
}

#[tauri::command]
pub fn get_matches(shared: State<'_, Arc<Shared>>, puuid: String) -> Vec<MatchRow> {
    shared.cache.rows_for(&puuid)
}

#[tauri::command]
pub fn get_match(shared: State<'_, Arc<Shared>>, key: String) -> Option<GameView> {
    shared.cache.game(&key)
}

#[tauri::command]
pub fn get_game_data(shared: State<'_, Arc<Shared>>) -> GameData {
    assets::load_game_data(&shared.dir)
}

#[tauri::command]
pub fn get_ranked(shared: State<'_, Arc<Shared>>, puuid: String) -> Result<Vec<RankSnapshot>, String> {
    shared.cache.rank_history(&puuid).map_err(|e| format!("{e:#}"))
}

#[tauri::command]
pub async fn get_timeline(shared: State<'_, Arc<Shared>>, key: String) -> Result<Option<TimelineView>, String> {
    let cached = shared.cache.timeline(&key).map_err(|e| format!("{e:#}"))?;
    let raw = match cached {
        Some(raw) => raw,
        None => {
            let Some(game_id) = key.rsplit('_').next().filter(|id| !id.is_empty()) else {
                return Ok(None);
            };
            let lcu = shared.lcu.lock().unwrap().clone();
            let Some(lcu) = lcu else { return Ok(None) };
            let path = format!("/lol-match-history/v1/game-timelines/{game_id}");
            let fetched: Option<serde_json::Value> = lcu
                .get_opt_slow(&path)
                .await
                .map_err(|e| format!("{e:#}"))?;
            let Some(raw) = fetched else { return Ok(None) };
            shared.cache.insert_timeline(&key, &raw).map_err(|e| format!("{e:#}"))?;
            raw
        }
    };
    timeline::parse(&raw).map(Some).map_err(|e| format!("{e:#}"))
}
