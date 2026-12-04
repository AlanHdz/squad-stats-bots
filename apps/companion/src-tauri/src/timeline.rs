use std::collections::HashMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Default, Deserialize)]
struct LcuTimeline {
    #[serde(default)]
    frames: Vec<LcuFrame>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct LcuFrame {
    events: Vec<LcuEvent>,
    participant_frames: HashMap<String, LcuParticipantFrame>,
    timestamp: i64,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct LcuParticipantFrame {
    participant_id: i64,
    total_gold: i64,
    xp: i64,
    minions_killed: i64,
    jungle_minions_killed: i64,
    level: i64,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct LcuEvent {
    #[serde(rename = "type")]
    kind: String,
    timestamp: i64,
    killer_id: i64,
    victim_id: i64,
    assisting_participant_ids: Vec<i64>,
    team_id: i64,
    building_type: String,
    tower_type: String,
    lane_type: String,
    monster_type: String,
    monster_sub_type: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerFrame {
    pub participant_id: i64,
    pub gold: i64,
    pub xp: i64,
    pub cs: i64,
    pub level: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FrameView {
    pub at_ms: i64,
    pub players: Vec<PlayerFrame>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EventView {
    pub at_ms: i64,
    pub kind: String,
    pub killer_id: i64,
    pub victim_id: i64,
    pub assists: Vec<i64>,
    pub team_id: i64,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelineView {
    pub frames: Vec<FrameView>,
    pub events: Vec<EventView>,
}

pub fn parse(raw: &serde_json::Value) -> anyhow::Result<TimelineView> {
    let timeline: LcuTimeline = serde_json::from_value(raw.clone())?;
    let mut frames = Vec::new();
    let mut events = Vec::new();

    for frame in timeline.frames {
        let mut players: Vec<PlayerFrame> = frame
            .participant_frames
            .values()
            .map(|p| PlayerFrame {
                participant_id: p.participant_id,
                gold: p.total_gold,
                xp: p.xp,
                cs: p.minions_killed + p.jungle_minions_killed,
                level: p.level,
            })
            .collect();
        players.sort_by_key(|p| p.participant_id);
        frames.push(FrameView {
            at_ms: frame.timestamp,
            players,
        });

        for e in frame.events {
            let detail = match e.kind.as_str() {
                "BUILDING_KILL" => {
                    if e.building_type == "TOWER_BUILDING" {
                        format!("{}|{}", e.tower_type, e.lane_type)
                    } else {
                        format!("{}|{}", e.building_type, e.lane_type)
                    }
                }
                "ELITE_MONSTER_KILL" => format!("{}|{}", e.monster_type, e.monster_sub_type),
                _ => String::new(),
            };
            events.push(EventView {
                at_ms: e.timestamp,
                kind: e.kind,
                killer_id: e.killer_id,
                victim_id: e.victim_id,
                assists: e.assisting_participant_ids,
                team_id: e.team_id,
                detail,
            });
        }
    }
    events.sort_by_key(|e| e.at_ms);
    Ok(TimelineView { frames, events })
}
