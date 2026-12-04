use std::{
    collections::BTreeSet,
    path::PathBuf,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
};

use anyhow::Result;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, Wry, menu::MenuItem};
use tokio::sync::Notify;

use crate::{
    api::Api,
    cache::Cache,
    config::{self, Config},
    lcu::Lcu,
};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ClientState {
    #[default]
    Waiting,
    Connected,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub client: ClientState,
    pub puuid: Option<String>,
    pub summoner: Option<String>,
    pub phase: Option<String>,
    pub syncing: bool,
    pub last_sync_at: Option<u64>,
    pub last_sync_cached: usize,
    pub last_sync_uploaded: usize,
    pub last_sync_error: Option<String>,
    pub cached_total: usize,
    pub uploaded_total: usize,
    pub problem: Option<String>,
}

impl Status {
    pub fn summary(&self) -> String {
        if let Some(problem) = &self.problem {
            return format!("⚠ {problem}");
        }
        match (self.client, &self.summoner) {
            (ClientState::Connected, Some(name)) => {
                let phase = self.phase.as_deref().map(phase_label).unwrap_or("Conectado");
                format!("{name} · {phase}")
            }
            (ClientState::Connected, None) => "Esperando inicio de sesión en LoL".to_string(),
            (ClientState::Waiting, _) => "Esperando a que abras LoL".to_string(),
        }
    }
}

pub fn phase_label(phase: &str) -> &'static str {
    match phase {
        "Lobby" => "En sala",
        "Matchmaking" => "Buscando partida",
        "ReadyCheck" => "Partida encontrada",
        "ChampSelect" => "Selección de campeón",
        "GameStart" | "InProgress" => "En partida",
        "Reconnect" => "Reconectando",
        "WaitingForStats" | "PreEndOfGame" | "EndOfGame" => "Fin de partida",
        _ => "En el cliente",
    }
}

pub struct Shared {
    pub dir: PathBuf,
    pub api: Api,
    pub cache: Cache,
    pub lcu: Mutex<Option<Lcu>>,
    config: Mutex<Config>,
    synced: Mutex<BTreeSet<String>>,
    pub status: Mutex<Status>,
    pub app_rejected: AtomicBool,
    pub account_rejected: AtomicBool,
    pub sync_now: Notify,
}

impl Shared {
    pub fn new(dir: PathBuf, api: Api, cache: Cache, config: Config, synced: BTreeSet<String>) -> Self {
        let status = Status {
            cached_total: cache.len(),
            uploaded_total: synced.len(),
            ..Status::default()
        };
        Self {
            dir,
            api,
            cache,
            lcu: Mutex::new(None),
            config: Mutex::new(config),
            synced: Mutex::new(synced),
            status: Mutex::new(status),
            app_rejected: AtomicBool::new(false),
            account_rejected: AtomicBool::new(false),
            sync_now: Notify::new(),
        }
    }

    pub fn config(&self) -> Config {
        self.config.lock().unwrap().clone()
    }

    pub fn set_config(&self, config: Config) -> Result<()> {
        config::save_config(&self.dir, &config)?;
        *self.config.lock().unwrap() = config;
        self.app_rejected.store(false, Ordering::SeqCst);
        self.account_rejected.store(false, Ordering::SeqCst);
        Ok(())
    }

    pub fn is_synced(&self, key: &str) -> bool {
        self.synced.lock().unwrap().contains(key)
    }

    pub fn mark_synced(&self, key: String) -> Result<usize> {
        let mut synced = self.synced.lock().unwrap();
        synced.insert(key);
        config::save_synced(&self.dir, &synced)?;
        Ok(synced.len())
    }

    pub fn set_lcu(&self, lcu: Option<Lcu>) {
        *self.lcu.lock().unwrap() = lcu;
    }
}

pub struct StatusMenuItem(pub MenuItem<Wry>);

pub fn update_status(app: &AppHandle, change: impl FnOnce(&mut Status)) {
    let shared = app.state::<Arc<Shared>>();
    let snapshot = {
        let mut status = shared.status.lock().unwrap();
        change(&mut status);
        status.clone()
    };

    let summary = snapshot.summary();
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_tooltip(Some(format!("Squad Stats · {summary}")));
    }
    if let Some(item) = app.try_state::<StatusMenuItem>() {
        let _ = item.0.set_text(&summary);
    }
    let _ = app.emit("status", &snapshot);
}
