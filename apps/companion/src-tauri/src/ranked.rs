use anyhow::Result;
use serde::{Deserialize, Serialize};

use crate::lcu::Lcu;

pub const TRACKED_QUEUES: [&str; 2] = ["RANKED_SOLO_5x5", "RANKED_FLEX_SR"];

#[derive(Debug, Default, Deserialize)]
struct RankedStats {
    #[serde(default)]
    queues: Vec<RankedQueue>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RankedQueue {
    pub queue_type: String,
    pub tier: String,
    pub division: String,
    pub league_points: i64,
    pub wins: i64,
    pub losses: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankSnapshot {
    pub queue_type: String,
    pub tier: String,
    pub division: String,
    pub league_points: i64,
    pub wins: i64,
    pub losses: i64,
    pub taken_ms: i64,
}

pub async fn current(lcu: &Lcu) -> Result<Vec<RankedQueue>> {
    let stats: RankedStats = lcu.get("/lol-ranked/v1/current-ranked-stats").await?;
    Ok(stats
        .queues
        .into_iter()
        .filter(|q| TRACKED_QUEUES.contains(&q.queue_type.as_str()) && !q.tier.is_empty())
        .collect())
}
