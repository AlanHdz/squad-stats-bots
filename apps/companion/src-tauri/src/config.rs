use std::{
    collections::BTreeSet,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize, de::DeserializeOwned};

pub const BUILT_IN_SERVER_URL: &str = match option_env!("COMPANION_SERVER_URL") {
    Some(url) => url,
    None => "",
};

pub const APP_KEY: &str = match option_env!("COMPANION_APP_KEY") {
    Some(key) => key,
    None => "",
};

const CONFIG_FILE: &str = "config.json";
const SYNCED_FILE: &str = "synced.json";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    #[serde(default)]
    pub server_url: String,
    #[serde(default)]
    pub install_id: String,
}

impl Config {
    pub fn server_url(&self) -> &str {
        let custom = self.server_url.trim();
        if custom.is_empty() { BUILT_IN_SERVER_URL } else { custom }
    }

    pub fn is_ready(&self) -> bool {
        !self.server_url().is_empty() && !APP_KEY.is_empty() && !self.install_id.is_empty()
    }
}

pub fn config_exists(dir: &Path) -> bool {
    dir.join(CONFIG_FILE).exists()
}

pub fn load_config(dir: &Path) -> Result<Config> {
    let mut config: Config = read_json(&dir.join(CONFIG_FILE)).unwrap_or_default();
    if config.install_id.is_empty() {
        config.install_id = uuid::Uuid::new_v4().to_string();
        save_config(dir, &config)?;
    }
    Ok(config)
}

pub fn save_config(dir: &Path, config: &Config) -> Result<()> {
    write_json(&dir.join(CONFIG_FILE), config)
}

pub fn load_synced(dir: &Path) -> BTreeSet<String> {
    read_json(&dir.join(SYNCED_FILE)).unwrap_or_default()
}

pub fn save_synced(dir: &Path, synced: &BTreeSet<String>) -> Result<()> {
    write_json(&dir.join(SYNCED_FILE), synced)
}

fn read_json<T: DeserializeOwned>(path: &Path) -> Option<T> {
    let raw = std::fs::read_to_string(path).ok()?;
    match serde_json::from_str(&raw) {
        Ok(value) => Some(value),
        Err(err) => {
            log::warn!("{} está dañado, lo ignoro: {err}", path.display());
            None
        }
    }
}

fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<()> {
    let tmp: PathBuf = path.with_extension("json.tmp");
    let json = serde_json::to_vec_pretty(value)?;
    std::fs::write(&tmp, json).with_context(|| format!("No pude escribir {}", tmp.display()))?;
    std::fs::rename(&tmp, path).with_context(|| format!("No pude reemplazar {}", path.display()))?;
    Ok(())
}
