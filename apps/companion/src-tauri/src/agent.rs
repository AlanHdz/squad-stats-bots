use std::{
    collections::HashSet,
    path::PathBuf,
    sync::{Arc, atomic::Ordering},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use anyhow::Result;
use log::{debug, info, warn};
use serde::Deserialize;
use serde_json::Value;
use sysinfo::System;
use tauri::{AppHandle, Emitter};
use tokio::{sync::Notify, time::sleep};

use crate::{
    api::{ApiError, Presence},
    assets,
    config::Config,
    lcu::{self, Lcu},
    model::game_key,
    ranked,
    state::{ClientState, Shared, update_status},
};

const DISCOVER_EVERY: Duration = Duration::from_secs(5);
const LOGIN_POLL_EVERY: Duration = Duration::from_secs(3);
const PHASE_POLL_EVERY: Duration = Duration::from_secs(3);
const PRESENCE_HEARTBEAT: Duration = Duration::from_secs(60);
const SYNC_EVERY: Duration = Duration::from_secs(15 * 60);
const RESYNC_AFTER_GAME: Duration = Duration::from_secs(90);
const HISTORY_SIZE: usize = 200;
const HISTORY_TIMEOUT: Duration = Duration::from_secs(120);
const GAME_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentSummoner {
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    #[serde(default)]
    pub profile_icon_id: i64,
}

impl CurrentSummoner {
    fn riot_id(&self) -> String {
        format!("{}#{}", self.game_name, self.tag_line)
    }
}

#[derive(Debug, Default, Deserialize)]
struct History {
    #[serde(default)]
    games: HistoryGames,
}

#[derive(Debug, Default, Deserialize)]
struct HistoryGames {
    #[serde(default)]
    games: Vec<HistoryGame>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HistoryGame {
    game_id: u64,
    platform_id: String,
    #[serde(default)]
    queue_id: i64,
    #[serde(default)]
    game_mode: String,
    #[serde(default)]
    game_creation_date: String,
}

impl HistoryGame {
    fn key(&self) -> String {
        game_key(&self.platform_id, self.game_id)
    }
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GameflowSession {
    #[serde(default)]
    game_data: GameData,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GameData {
    #[serde(default)]
    game_id: u64,
    #[serde(default)]
    queue: QueueInfo,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct QueueInfo {
    #[serde(default)]
    id: i64,
    #[serde(default)]
    game_mode: String,
}

struct Session {
    app: AppHandle,
    shared: Arc<Shared>,
    lcu: Lcu,
    me: CurrentSummoner,
    sync_trigger: Notify,
}

pub async fn run(app: AppHandle, shared: Arc<Shared>) {
    let mut sys = match System::new() {
        Ok(sys) => Some(sys),
        Err(err) => {
            warn!("No puedo listar procesos ({err}); busco solo el lockfile");
            None
        }
    };

    loop {
        if let Some(creds) = lcu::discover(sys.as_mut()) {
            match Lcu::new(creds) {
                Ok(lcu) => {
                    if let Err(err) = run_session(&app, &shared, lcu).await {
                        debug!("Sesión con el cliente terminada: {err:#}");
                    }
                }
                Err(err) => warn!("No pude crear el cliente del LCU: {err:#}"),
            }
            shared.set_lcu(None);
            update_status(&app, |s| {
                s.client = ClientState::Waiting;
                s.summoner = None;
                s.phase = None;
                s.syncing = false;
            });
        }
        sleep(DISCOVER_EVERY).await;
    }
}

async fn run_session(app: &AppHandle, shared: &Arc<Shared>, lcu: Lcu) -> Result<()> {
    let me = wait_for_login(app, &lcu).await?;
    info!("Conectado a LoL como {}", me.riot_id());

    shared.set_lcu(Some(lcu.clone()));
    shared.account_rejected.store(false, Ordering::SeqCst);
    if let Err(err) = shared
        .cache
        .upsert_account(&me.puuid, &me.game_name, &me.tag_line, me.profile_icon_id, now_ms() as i64)
    {
        warn!("No pude guardar la cuenta: {err:#}");
    }
    update_status(app, |s| {
        s.client = ClientState::Connected;
        s.puuid = Some(me.puuid.clone());
        s.summoner = Some(me.riot_id());
        s.phase = None;
        if !shared.app_rejected.load(Ordering::SeqCst) {
            s.problem = None;
        }
    });
    let _ = app.emit("accounts-updated", ());

    let data_app = app.clone();
    let data_lcu = lcu.clone();
    let data_dir = shared.dir.clone();
    tokio::spawn(async move {
        match assets::refresh_game_data(&data_lcu, &data_dir).await {
            Ok(()) => {
                let _ = data_app.emit("game-data-updated", ());
            }
            Err(err) => warn!("No pude actualizar los datos del juego: {err:#}"),
        }
    });

    let session = Arc::new(Session {
        app: app.clone(),
        shared: shared.clone(),
        lcu,
        me,
        sync_trigger: Notify::new(),
    });

    session.sync_trigger.notify_one();
    let worker = tokio::spawn(sync_worker(session.clone()));

    let result = presence_loop(&session).await;

    worker.abort();
    session.send_presence(&Presence::offline(&session.me.puuid)).await;
    info!("Cliente de LoL cerrado");
    result
}

async fn wait_for_login(app: &AppHandle, lcu: &Lcu) -> Result<CurrentSummoner> {
    let mut announced = false;
    loop {
        if let Some(me) = lcu.get_opt("/lol-summoner/v1/current-summoner").await? {
            return Ok(me);
        }
        if !announced {
            update_status(app, |s| {
                s.client = ClientState::Connected;
                s.summoner = None;
            });
            announced = true;
        }
        sleep(LOGIN_POLL_EVERY).await;
    }
}

fn in_game(phase: &str) -> bool {
    matches!(phase, "GameStart" | "InProgress" | "Reconnect" | "WaitingForStats" | "PreEndOfGame")
}

fn has_game_data(phase: &str) -> bool {
    matches!(phase, "ChampSelect" | "GameStart" | "InProgress" | "Reconnect")
}

async fn presence_loop(session: &Arc<Session>) -> Result<()> {
    let mut prev_phase = String::new();
    let mut champion: Option<i64> = None;
    let mut last_sent: Option<(Presence, Instant)> = None;

    loop {
        let phase: String = session.lcu.get("/lol-gameflow/v1/gameflow-phase").await?;

        match phase.as_str() {
            "ChampSelect" => {
                if let Ok(Some(id)) = session.lcu.get_opt::<i64>("/lol-champ-select/v1/current-champion").await {
                    if id > 0 {
                        champion = Some(id);
                    }
                }
            }
            p if in_game(p) || p == "EndOfGame" => {}
            _ => champion = None,
        }

        if phase != prev_phase {
            debug!("Fase: {prev_phase} → {phase}");
            update_status(&session.app, |s| s.phase = Some(phase.clone()));
            if in_game(&prev_phase) && !in_game(&phase) {
                session.trigger_sync_after_game();
            }
        }

        let due = match &last_sent {
            None => true,
            Some((sent, at)) => {
                sent.phase != phase || sent.champion_id != champion || at.elapsed() >= PRESENCE_HEARTBEAT
            }
        };
        if due {
            let presence = session.build_presence(&phase, champion).await;
            session.send_presence(&presence).await;
            last_sent = Some((presence, Instant::now()));
        }

        prev_phase = phase;
        sleep(PHASE_POLL_EVERY).await;
    }
}

impl Session {
    async fn build_presence(&self, phase: &str, champion_id: Option<i64>) -> Presence {
        let mut presence = Presence {
            phase: phase.to_string(),
            champion_id,
            ..Presence::offline(&self.me.puuid)
        };
        if has_game_data(phase) {
            if let Ok(Some(gameflow)) = self.lcu.get_opt::<GameflowSession>("/lol-gameflow/v1/session").await {
                let data = gameflow.game_data;
                presence.queue_id = (data.queue.id > 0).then_some(data.queue.id);
                presence.game_mode = (!data.queue.game_mode.is_empty()).then_some(data.queue.game_mode);
                presence.game_id = (data.game_id > 0).then_some(data.game_id);
            }
        }
        presence
    }

    fn usable_config(&self) -> Option<Config> {
        let config = self.shared.config();
        let blocked = self.shared.app_rejected.load(Ordering::SeqCst)
            || self.shared.account_rejected.load(Ordering::SeqCst);
        (config.is_ready() && !blocked).then_some(config)
    }

    async fn send_presence(&self, presence: &Presence) {
        let Some(config) = self.usable_config() else { return };
        if let Err(err) = self.shared.api.post_presence(&config, presence).await {
            self.handle_api_error(err);
        }
    }

    fn handle_api_error(&self, err: ApiError) {
        match err {
            ApiError::Unauthorized => {
                warn!("El servidor rechazó la clave de la app");
                self.shared.app_rejected.store(true, Ordering::SeqCst);
                update_status(&self.app, |s| {
                    s.problem = Some("Esta versión de Squad Stats ya no es válida. Descarga la última.".to_string())
                });
            }
            ApiError::Forbidden => {
                warn!("{} no está registrada en el bot", self.me.riot_id());
                self.shared.account_rejected.store(true, Ordering::SeqCst);
                let riot_id = self.me.riot_id();
                update_status(&self.app, |s| {
                    s.problem = Some(format!("{riot_id} no está registrada. Usa /registrar en Discord."))
                });
            }
            ApiError::Other(err) => warn!("Error del servidor: {err:#}"),
        }
    }

    fn trigger_sync_after_game(self: &Arc<Self>) {
        self.sync_trigger.notify_one();
        let session = self.clone();
        tokio::spawn(async move {
            sleep(RESYNC_AFTER_GAME).await;
            session.sync_trigger.notify_one();
        });
    }
}

async fn sync_worker(session: Arc<Session>) {
    loop {
        tokio::select! {
            _ = session.sync_trigger.notified() => {}
            _ = session.shared.sync_now.notified() => {}
            _ = sleep(SYNC_EVERY) => {}
        }
        sync_once(&session).await;
    }
}

async fn sync_once(session: &Session) {
    update_status(&session.app, |s| s.syncing = true);

    let cached = cache_new_games(session).await;
    if let Err(err) = snapshot_rank(session).await {
        warn!("No pude leer el rango: {err:#}");
    }
    let uploaded = match session.usable_config() {
        Some(config) => upload_pending(session, &config).await,
        None => Ok(0),
    };

    for err in [cached.as_ref().err(), uploaded.as_ref().err()].into_iter().flatten() {
        warn!("Sincronización con errores: {err:#}");
    }
    update_status(&session.app, |s| {
        s.syncing = false;
        s.last_sync_at = Some(now_ms());
        s.last_sync_cached = *cached.as_ref().unwrap_or(&0);
        s.last_sync_uploaded = *uploaded.as_ref().unwrap_or(&0);
        s.last_sync_error = cached
            .as_ref()
            .err()
            .or(uploaded.as_ref().err())
            .map(|e| format!("{e:#}"));
    });
}

async fn snapshot_rank(session: &Session) -> Result<()> {
    let mut changed = false;
    for queue in ranked::current(&session.lcu).await? {
        changed |= session
            .shared
            .cache
            .add_rank_snapshot(&session.me.puuid, &queue, now_ms() as i64)?;
    }
    if changed {
        let _ = session.app.emit("ranked-updated", ());
    }
    Ok(())
}

async fn cache_new_games(session: &Session) -> Result<usize> {
    let pending = find_uncached(session).await?;
    if pending.is_empty() {
        return Ok(0);
    }
    info!("{} partidas nuevas en el historial", pending.len());

    let mut cached = 0;
    for game in pending.into_iter().rev() {
        let path = format!("/lol-match-history/v1/games/{}", game.game_id);
        let detail: Value = session.lcu.get_with_timeout(&path, GAME_TIMEOUT).await?;
        let key = session.shared.cache.insert(&detail)?;
        fetch_timeline(session, &key, game.game_id).await;
        cached += 1;
        let total = session.shared.cache.len();
        update_status(&session.app, |s| s.cached_total = total);
        let _ = session.app.emit("matches-updated", ());
    }
    Ok(cached)
}

async fn fetch_timeline(session: &Session, key: &str, game_id: u64) {
    if session.shared.cache.has_timeline(key) {
        return;
    }
    let path = format!("/lol-match-history/v1/game-timelines/{game_id}");
    match session.lcu.get_opt_slow::<Value>(&path).await {
        Ok(Some(raw)) => {
            if let Err(err) = session.shared.cache.insert_timeline(key, &raw) {
                warn!("No pude guardar la línea de tiempo de {key}: {err:#}");
            }
        }
        Ok(None) => {}
        Err(err) => debug!("Sin línea de tiempo para {key}: {err:#}"),
    }
}

async fn find_uncached(session: &Session) -> Result<Vec<HistoryGame>> {
    let history = fetch_history(&session.lcu).await?;
    debug!("El cliente devolvió {} partidas del historial", history.len());
    let mut seen = HashSet::new();
    Ok(history
        .into_iter()
        .filter(|game| seen.insert(game.key()) && !session.shared.cache.contains(&game.key()))
        .collect())
}

async fn upload_pending(session: &Session, config: &Config) -> Result<usize> {
    let keys: Vec<String> = session
        .shared
        .cache
        .keys_for(&session.me.puuid)
        .into_iter()
        .filter(|key| !session.shared.is_synced(key))
        .collect();
    if keys.is_empty() {
        return Ok(0);
    }

    let mut uploaded = 0;
    for key in keys {
        let Some(raw) = session.shared.cache.raw(&key)? else { continue };
        match session.shared.api.post_match(config, &session.me.puuid, &raw).await {
            Ok(()) => {
                let total = session.shared.mark_synced(key)?;
                uploaded += 1;
                update_status(&session.app, |s| s.uploaded_total = total);
            }
            Err(err @ (ApiError::Unauthorized | ApiError::Forbidden)) => {
                session.handle_api_error(err);
                break;
            }
            Err(ApiError::Other(err)) => return Err(err),
        }
    }
    info!("{uploaded} partidas subidas al servidor");
    Ok(uploaded)
}

async fn fetch_history(lcu: &Lcu) -> Result<Vec<HistoryGame>> {
    let path = format!(
        "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex={}",
        HISTORY_SIZE - 1
    );
    let history: History = lcu.get_with_timeout(&path, HISTORY_TIMEOUT).await?;
    Ok(history.games.games)
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or_default()
}

pub async fn dump(dir: PathBuf, count: usize) -> Result<()> {
    let mut sys = System::new().ok();
    let creds = lcu::discover(sys.as_mut())
        .ok_or_else(|| anyhow::anyhow!("No encontré el cliente de LoL abierto"))?;
    let lcu = Lcu::new(creds)?;

    let me: CurrentSummoner = lcu.get("/lol-summoner/v1/current-summoner").await?;
    println!("Cliente abierto como {}", me.riot_id());
    tokio::fs::create_dir_all(&dir).await?;

    let path = format!(
        "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex={}",
        count.max(1) - 1
    );
    let history: History = lcu.get_with_timeout(&path, HISTORY_TIMEOUT).await?;

    for game in history.games.games.iter().take(count) {
        let detail: Value = lcu
            .get_with_timeout(&format!("/lol-match-history/v1/games/{}", game.game_id), GAME_TIMEOUT)
            .await?;
        let file = dir.join(format!("{}.json", game.key()));
        tokio::fs::write(&file, serde_json::to_vec_pretty(&detail)?).await?;
        println!(
            "{}  cola {:>4}  {:<10} {}  → {}",
            game.key(),
            game.queue_id,
            game.game_mode,
            game.game_creation_date,
            file.display()
        );
    }

    let phase: String = lcu.get("/lol-gameflow/v1/gameflow-phase").await?;
    println!("Fase actual: {phase}");
    if let Some(session) = lcu.get_opt::<Value>("/lol-gameflow/v1/session").await? {
        let file = dir.join("gameflow-session.json");
        tokio::fs::write(&file, serde_json::to_vec_pretty(&session)?).await?;
        println!("Sesión del gameflow → {}", file.display());
    }
    Ok(())
}
