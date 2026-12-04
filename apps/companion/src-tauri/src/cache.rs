use std::{
    collections::HashMap,
    path::Path,
    sync::{Arc, Mutex, RwLock},
};

use anyhow::Result;
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;
use serde_json::Value;

use crate::{
    model::{GameView, LcuGame, MatchRow},
    ranked::{RankSnapshot, RankedQueue},
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    pub profile_icon: i64,
    pub last_seen_ms: i64,
    pub games: usize,
}

pub struct Cache {
    conn: Mutex<Connection>,
    games: RwLock<HashMap<String, Arc<GameView>>>,
}

impl Cache {
    pub fn open(dir: &Path) -> Result<Self> {
        let conn = Connection::open(dir.join("cache.sqlite3"))?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             CREATE TABLE IF NOT EXISTS games (
                 key TEXT PRIMARY KEY,
                 created_ms INTEGER NOT NULL,
                 raw TEXT NOT NULL
             );
             CREATE TABLE IF NOT EXISTS accounts (
                 puuid TEXT PRIMARY KEY,
                 game_name TEXT NOT NULL,
                 tag_line TEXT NOT NULL,
                 profile_icon INTEGER NOT NULL,
                 last_seen_ms INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS rank_history (
                 puuid TEXT NOT NULL,
                 queue_type TEXT NOT NULL,
                 tier TEXT NOT NULL,
                 division TEXT NOT NULL,
                 league_points INTEGER NOT NULL,
                 wins INTEGER NOT NULL,
                 losses INTEGER NOT NULL,
                 taken_ms INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS timelines (
                 key TEXT PRIMARY KEY,
                 raw TEXT NOT NULL
             );
             CREATE INDEX IF NOT EXISTS rank_history_puuid ON rank_history (puuid, queue_type, taken_ms);",
        )?;

        let mut games = HashMap::new();
        {
            let mut stmt = conn.prepare("SELECT key, raw FROM games")?;
            let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
            for row in rows {
                let (key, raw) = row?;
                match serde_json::from_str::<LcuGame>(&raw) {
                    Ok(game) => {
                        games.insert(key, Arc::new(GameView::from_lcu(&game)));
                    }
                    Err(err) => log::warn!("Partida {key} en caché ilegible: {err}"),
                }
            }
        }

        Ok(Self {
            conn: Mutex::new(conn),
            games: RwLock::new(games),
        })
    }

    pub fn len(&self) -> usize {
        self.games.read().unwrap().len()
    }

    pub fn contains(&self, key: &str) -> bool {
        self.games.read().unwrap().contains_key(key)
    }

    pub fn insert(&self, raw: &Value) -> Result<String> {
        let game: LcuGame = serde_json::from_value(raw.clone())?;
        let key = game.key();
        self.conn.lock().unwrap().execute(
            "INSERT OR REPLACE INTO games (key, created_ms, raw) VALUES (?1, ?2, ?3)",
            params![key, game.game_creation, raw.to_string()],
        )?;
        self.games
            .write()
            .unwrap()
            .insert(key.clone(), Arc::new(GameView::from_lcu(&game)));
        Ok(key)
    }

    pub fn raw(&self, key: &str) -> Result<Option<Value>> {
        let raw: Option<String> = self
            .conn
            .lock()
            .unwrap()
            .query_row("SELECT raw FROM games WHERE key = ?1", params![key], |r| r.get(0))
            .optional()?;
        Ok(raw.map(|r| serde_json::from_str(&r)).transpose()?)
    }

    pub fn keys_for(&self, puuid: &str) -> Vec<String> {
        let games = self.games.read().unwrap();
        let mut found: Vec<(i64, String)> = games
            .values()
            .filter(|g| g.has_player(puuid))
            .map(|g| (g.created_at, g.key.clone()))
            .collect();
        found.sort();
        found.into_iter().map(|(_, key)| key).collect()
    }

    pub fn rows_for(&self, puuid: &str) -> Vec<MatchRow> {
        let games = self.games.read().unwrap();
        let mut rows: Vec<MatchRow> = games.values().filter_map(|g| g.row_for(puuid)).collect();
        rows.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        rows
    }

    pub fn game(&self, key: &str) -> Option<GameView> {
        self.games.read().unwrap().get(key).map(|g| (**g).clone())
    }

    pub fn upsert_account(&self, puuid: &str, game_name: &str, tag_line: &str, profile_icon: i64, seen_ms: i64) -> Result<()> {
        self.conn.lock().unwrap().execute(
            "INSERT INTO accounts (puuid, game_name, tag_line, profile_icon, last_seen_ms)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(puuid) DO UPDATE SET
                 game_name = excluded.game_name,
                 tag_line = excluded.tag_line,
                 profile_icon = excluded.profile_icon,
                 last_seen_ms = excluded.last_seen_ms",
            params![puuid, game_name, tag_line, profile_icon, seen_ms],
        )?;
        Ok(())
    }

    pub fn accounts(&self) -> Result<Vec<Account>> {
        let mut accounts: Vec<Account> = {
            let conn = self.conn.lock().unwrap();
            let mut stmt = conn.prepare(
                "SELECT puuid, game_name, tag_line, profile_icon, last_seen_ms
                 FROM accounts ORDER BY last_seen_ms DESC",
            )?;
            stmt.query_map([], |r| {
                Ok(Account {
                    puuid: r.get(0)?,
                    game_name: r.get(1)?,
                    tag_line: r.get(2)?,
                    profile_icon: r.get(3)?,
                    last_seen_ms: r.get(4)?,
                    games: 0,
                })
            })?
            .collect::<Result<_, _>>()?
        };

        let games = self.games.read().unwrap();
        for account in &mut accounts {
            account.games = games.values().filter(|g| g.has_player(&account.puuid)).count();
        }
        Ok(accounts)
    }

    pub fn add_rank_snapshot(&self, puuid: &str, queue: &RankedQueue, taken_ms: i64) -> Result<bool> {
        let conn = self.conn.lock().unwrap();
        let last: Option<(String, String, i64, i64, i64)> = conn
            .query_row(
                "SELECT tier, division, league_points, wins, losses FROM rank_history
                 WHERE puuid = ?1 AND queue_type = ?2 ORDER BY taken_ms DESC LIMIT 1",
                params![puuid, queue.queue_type],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .optional()?;
        let current = (
            queue.tier.clone(),
            queue.division.clone(),
            queue.league_points,
            queue.wins,
            queue.losses,
        );
        if last.as_ref() == Some(&current) {
            return Ok(false);
        }
        conn.execute(
            "INSERT INTO rank_history (puuid, queue_type, tier, division, league_points, wins, losses, taken_ms)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                puuid,
                queue.queue_type,
                queue.tier,
                queue.division,
                queue.league_points,
                queue.wins,
                queue.losses,
                taken_ms
            ],
        )?;
        Ok(true)
    }

    pub fn rank_history(&self, puuid: &str) -> Result<Vec<RankSnapshot>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT queue_type, tier, division, league_points, wins, losses, taken_ms
             FROM rank_history WHERE puuid = ?1 ORDER BY taken_ms",
        )?;
        let rows = stmt
            .query_map(params![puuid], |r| {
                Ok(RankSnapshot {
                    queue_type: r.get(0)?,
                    tier: r.get(1)?,
                    division: r.get(2)?,
                    league_points: r.get(3)?,
                    wins: r.get(4)?,
                    losses: r.get(5)?,
                    taken_ms: r.get(6)?,
                })
            })?
            .collect::<Result<_, _>>()?;
        Ok(rows)
    }

    pub fn has_timeline(&self, key: &str) -> bool {
        self.conn
            .lock()
            .unwrap()
            .query_row("SELECT 1 FROM timelines WHERE key = ?1", params![key], |_| Ok(()))
            .optional()
            .ok()
            .flatten()
            .is_some()
    }

    pub fn insert_timeline(&self, key: &str, raw: &Value) -> Result<()> {
        self.conn.lock().unwrap().execute(
            "INSERT OR REPLACE INTO timelines (key, raw) VALUES (?1, ?2)",
            params![key, raw.to_string()],
        )?;
        Ok(())
    }

    pub fn timeline(&self, key: &str) -> Result<Option<Value>> {
        let raw: Option<String> = self
            .conn
            .lock()
            .unwrap()
            .query_row("SELECT raw FROM timelines WHERE key = ?1", params![key], |r| r.get(0))
            .optional()?;
        Ok(raw.map(|r| serde_json::from_str(&r)).transpose()?)
    }
}
