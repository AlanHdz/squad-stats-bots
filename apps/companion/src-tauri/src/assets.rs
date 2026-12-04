use std::{
    collections::BTreeMap,
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use anyhow::Result;
use serde::Serialize;
use serde_json::Value;
use tauri::http::{Response, StatusCode};

use crate::{lcu::Lcu, state::Shared};

const DATA_FILES: [&str; 6] = [
    "champion-summary.json",
    "items.json",
    "cherry-augments.json",
    "summoner-spells.json",
    "perks.json",
    "perkstyles.json",
];
const ASSET_PREFIX: &str = "/lol-game-data/assets/";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    name: String,
    icon: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    rarity: Option<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    tags: Vec<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    event: bool,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameData {
    champions: BTreeMap<i64, Entry>,
    items: BTreeMap<i64, Entry>,
    augments: BTreeMap<i64, Entry>,
    spells: BTreeMap<i64, Entry>,
    perks: BTreeMap<i64, Entry>,
    perk_styles: Vec<PerkStyle>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PerkStyle {
    id: i64,
    name: String,
    icon: String,
    slots: Vec<Vec<i64>>,
}

fn perk_styles(value: Option<Value>) -> Vec<PerkStyle> {
    let Some(value) = value else { return Vec::new() };
    value
        .get("styles")
        .and_then(Value::as_array)
        .map(|styles| {
            styles
                .iter()
                .filter_map(|s| {
                    let slots = s
                        .get("slots")?
                        .as_array()?
                        .iter()
                        .filter(|slot| slot.get("type").and_then(Value::as_str) != Some("kStatMod"))
                        .filter_map(|slot| {
                            Some(slot.get("perks")?.as_array()?.iter().filter_map(Value::as_i64).collect())
                        })
                        .collect();
                    Some(PerkStyle {
                        id: s.get("id")?.as_i64()?,
                        name: s.get("name").and_then(Value::as_str).unwrap_or_default().to_string(),
                        icon: s.get("iconPath").and_then(Value::as_str).unwrap_or_default().to_string(),
                        slots,
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

fn data_dir(dir: &Path) -> PathBuf {
    dir.join("assets").join("data")
}

fn image_dir(dir: &Path) -> PathBuf {
    dir.join("assets").join("img")
}

pub async fn refresh_game_data(lcu: &Lcu, dir: &Path) -> Result<()> {
    let target = data_dir(dir);
    tokio::fs::create_dir_all(&target).await?;
    for file in DATA_FILES {
        let path = format!("/lol-game-data/assets/v1/{file}");
        if let Some(bytes) = lcu.get_bytes(&path, Duration::from_secs(30)).await? {
            tokio::fs::write(target.join(file), bytes).await?;
        }
    }
    Ok(())
}

pub fn load_game_data(dir: &Path) -> GameData {
    let read = |file: &str| -> Vec<Value> {
        std::fs::read(data_dir(dir).join(file))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    };
    let text = |v: &Value, key: &str| v.get(key).and_then(Value::as_str).unwrap_or_default().to_string();
    let name_of = |v: &Value, key: &str| {
        let name = text(v, key);
        if !name.trim().is_empty() {
            return name;
        }
        let fallback = text(v, "augmentNameId");
        fallback
            .trim_start_matches("ARAM_")
            .trim_start_matches("Kiwi_")
            .replace('_', " ")
    };
    let collect = |rows: Vec<Value>, name: &str, icon: &str, rarity: Option<&str>| -> BTreeMap<i64, Entry> {
        rows.iter()
            .filter_map(|v| {
                let id = v.get("id")?.as_i64()?;
                Some((
                    id,
                    Entry {
                        name: name_of(v, name),
                        event: text(v, "augmentNameId").starts_with("GoH_"),
                        icon: text(v, icon),
                        rarity: rarity.map(|key| text(v, key)),
                        tags: v
                            .get("augmentDisplayTags")
                            .and_then(Value::as_array)
                            .map(|tags| tags.iter().filter_map(Value::as_str).map(str::to_string).collect())
                            .unwrap_or_default(),
                    },
                ))
            })
            .collect()
    };

    GameData {
        champions: collect(read("champion-summary.json"), "name", "squarePortraitPath", None),
        items: collect(read("items.json"), "name", "iconPath", None),
        augments: collect(
            read("cherry-augments.json"),
            "nameTRA",
            "augmentLargeIconPath",
            Some("rarity"),
        ),
        spells: collect(read("summoner-spells.json"), "name", "iconPath", None),
        perks: collect(read("perks.json"), "name", "iconPath", None),
        perk_styles: perk_styles(
            std::fs::read(data_dir(dir).join("perkstyles.json"))
                .ok()
                .and_then(|bytes| serde_json::from_slice(&bytes).ok()),
        ),
    }
}

pub async fn serve_image(shared: Arc<Shared>, path: String) -> Response<Vec<u8>> {
    let path = path.replace("%20", " ");
    if !path.to_lowercase().starts_with(ASSET_PREFIX) || path.contains("..") {
        return empty(StatusCode::NOT_FOUND);
    }

    let file = image_dir(&shared.dir).join(path.trim_start_matches('/').to_lowercase());
    if let Ok(bytes) = tokio::fs::read(&file).await {
        return image(bytes, &path);
    }

    let lcu = shared.lcu.lock().unwrap().clone();
    let Some(lcu) = lcu else {
        return empty(StatusCode::NOT_FOUND);
    };
    match lcu.get_bytes(&path, Duration::from_secs(15)).await {
        Ok(Some(bytes)) => {
            if let Some(parent) = file.parent() {
                let _ = tokio::fs::create_dir_all(parent).await;
            }
            let _ = tokio::fs::write(&file, &bytes).await;
            image(bytes, &path)
        }
        _ => empty(StatusCode::NOT_FOUND),
    }
}

fn image(bytes: Vec<u8>, path: &str) -> Response<Vec<u8>> {
    let lower = path.to_lowercase();
    let mime = if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else {
        "application/octet-stream"
    };
    Response::builder()
        .status(StatusCode::OK)
        .header("Content-Type", mime)
        .header("Cache-Control", "max-age=31536000, immutable")
        .header("Access-Control-Allow-Origin", "*")
        .body(bytes)
        .unwrap()
}

fn empty(status: StatusCode) -> Response<Vec<u8>> {
    Response::builder().status(status).body(Vec::new()).unwrap()
}
