use std::collections::HashMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LcuGame {
    pub game_id: u64,
    pub platform_id: String,
    #[serde(default)]
    pub game_creation: i64,
    #[serde(default)]
    pub game_duration: i64,
    #[serde(default)]
    pub game_mode: String,
    #[serde(default)]
    pub game_type: String,
    #[serde(default)]
    pub game_version: String,
    #[serde(default)]
    pub queue_id: i64,
    #[serde(default)]
    pub participants: Vec<LcuParticipant>,
    #[serde(default)]
    pub participant_identities: Vec<LcuIdentity>,
}

impl LcuGame {
    pub fn key(&self) -> String {
        game_key(&self.platform_id, self.game_id)
    }
}

pub fn game_key(platform_id: &str, game_id: u64) -> String {
    format!("{platform_id}_{game_id}")
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LcuParticipant {
    pub participant_id: i64,
    pub champion_id: i64,
    pub team_id: i64,
    pub spell1_id: i64,
    pub spell2_id: i64,
    pub stats: LcuStats,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LcuStats {
    pub win: bool,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub champ_level: i64,
    pub item0: i64,
    pub item1: i64,
    pub item2: i64,
    pub item3: i64,
    pub item4: i64,
    pub item5: i64,
    pub item6: i64,
    pub player_augment1: i64,
    pub player_augment2: i64,
    pub player_augment3: i64,
    pub player_augment4: i64,
    pub player_augment5: i64,
    pub player_augment6: i64,
    pub total_damage_dealt_to_champions: i64,
    pub total_damage_taken: i64,
    pub damage_self_mitigated: i64,
    pub total_heal: i64,
    pub gold_earned: i64,
    pub total_minions_killed: i64,
    pub neutral_minions_killed: i64,
    pub vision_score: i64,
    pub double_kills: i64,
    pub triple_kills: i64,
    pub quadra_kills: i64,
    pub penta_kills: i64,
    pub game_ended_in_early_surrender: bool,
    #[serde(rename = "timeCCingOthers")]
    pub time_cc_others: i64,
    pub turret_kills: i64,
    pub first_blood_kill: bool,
    pub largest_critical_strike: i64,
    pub largest_killing_spree: i64,
    pub damage_dealt_to_objectives: i64,
    pub perk0: i64,
    pub perk1: i64,
    pub perk2: i64,
    pub perk3: i64,
    pub perk4: i64,
    pub perk5: i64,
    pub perk_primary_style: i64,
    pub perk_sub_style: i64,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LcuIdentity {
    pub participant_id: i64,
    pub player: LcuPlayer,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LcuPlayer {
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    pub profile_icon: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerLine {
    pub participant_id: i64,
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    pub profile_icon: i64,
    pub champion_id: i64,
    pub team_id: i64,
    pub win: bool,
    pub champ_level: i64,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub kill_participation: f64,
    pub damage_share: f64,
    pub damage: i64,
    pub taken: i64,
    pub mitigated: i64,
    pub healed: i64,
    pub gold: i64,
    pub cs: i64,
    pub vision: i64,
    pub items: Vec<i64>,
    pub spells: Vec<i64>,
    pub augments: Vec<i64>,
    pub perks: Vec<i64>,
    pub primary_style: i64,
    pub sub_style: i64,
    pub doubles: i64,
    pub triples: i64,
    pub quadras: i64,
    pub pentas: i64,
    pub cc_time: i64,
    pub turret_kills: i64,
    pub first_blood: bool,
    pub largest_crit: i64,
    pub largest_spree: i64,
    pub objective_damage: i64,
    pub score: f64,
    pub badge: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameView {
    pub key: String,
    pub game_id: u64,
    pub created_at: i64,
    pub duration_sec: i64,
    pub queue_id: i64,
    pub game_mode: String,
    pub category: String,
    pub patch: String,
    pub remake: bool,
    pub players: Vec<PlayerLine>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mate {
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    pub profile_icon: i64,
    pub champion_id: i64,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub damage: i64,
    pub score: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchRow {
    pub key: String,
    pub created_at: i64,
    pub duration_sec: i64,
    pub queue_id: i64,
    pub game_mode: String,
    pub category: String,
    pub patch: String,
    pub remake: bool,
    pub me: PlayerLine,
    pub teammates: Vec<Mate>,
    pub opponents: Vec<Mate>,
}

pub fn category(queue_id: i64, game_mode: &str, game_type: &str) -> &'static str {
    if game_type == "CUSTOM_GAME" {
        return "custom";
    }
    match queue_id {
        420 => "solo",
        440 => "flex",
        400 | 430 | 480 | 490 => "normal",
        450 => "aram",
        2400 => "mayhem",
        1700 | 1710 => "arena",
        830..=899 => "bots",
        _ => match game_mode {
            "KIWI" => "mayhem",
            "CHERRY" => "arena",
            "ARAM" => "aram",
            _ => "other",
        },
    }
}

fn patch(version: &str) -> String {
    version.split('.').take(2).collect::<Vec<_>>().join(".")
}

fn non_zero(ids: &[i64]) -> Vec<i64> {
    ids.iter().copied().filter(|&id| id > 0).collect()
}

impl GameView {
    pub fn from_lcu(game: &LcuGame) -> Self {
        let identities: HashMap<i64, &LcuPlayer> = game
            .participant_identities
            .iter()
            .map(|i| (i.participant_id, &i.player))
            .collect();

        let mut team_kills: HashMap<i64, i64> = HashMap::new();
        let mut team_damage: HashMap<i64, i64> = HashMap::new();
        for p in &game.participants {
            *team_kills.entry(p.team_id).or_default() += p.stats.kills;
            *team_damage.entry(p.team_id).or_default() += p.stats.total_damage_dealt_to_champions;
        }

        let mut players: Vec<PlayerLine> = game
            .participants
            .iter()
            .map(|p| {
                let s = &p.stats;
                let player = identities.get(&p.participant_id).copied();
                let kills_of_team = team_kills.get(&p.team_id).copied().unwrap_or(0).max(1);
                let damage_of_team = team_damage.get(&p.team_id).copied().unwrap_or(0).max(1);
                PlayerLine {
                    participant_id: p.participant_id,
                    puuid: player.map(|x| x.puuid.clone()).unwrap_or_default(),
                    game_name: player.map(|x| x.game_name.clone()).unwrap_or_default(),
                    tag_line: player.map(|x| x.tag_line.clone()).unwrap_or_default(),
                    profile_icon: player.map(|x| x.profile_icon).unwrap_or_default(),
                    champion_id: p.champion_id,
                    team_id: p.team_id,
                    win: s.win,
                    champ_level: s.champ_level,
                    kills: s.kills,
                    deaths: s.deaths,
                    assists: s.assists,
                    kill_participation: ((s.kills + s.assists) as f64 / kills_of_team as f64).min(1.0),
                    damage_share: s.total_damage_dealt_to_champions as f64 / damage_of_team as f64,
                    damage: s.total_damage_dealt_to_champions,
                    taken: s.total_damage_taken,
                    mitigated: s.damage_self_mitigated,
                    healed: s.total_heal,
                    gold: s.gold_earned,
                    cs: s.total_minions_killed + s.neutral_minions_killed,
                    vision: s.vision_score,
                    items: vec![s.item0, s.item1, s.item2, s.item3, s.item4, s.item5, s.item6],
                    spells: non_zero(&[p.spell1_id, p.spell2_id]),
                    augments: non_zero(&[
                        s.player_augment1,
                        s.player_augment2,
                        s.player_augment3,
                        s.player_augment4,
                        s.player_augment5,
                        s.player_augment6,
                    ]),
                    perks: non_zero(&[s.perk0, s.perk1, s.perk2, s.perk3, s.perk4, s.perk5]),
                    primary_style: s.perk_primary_style,
                    sub_style: s.perk_sub_style,
                    doubles: s.double_kills,
                    triples: s.triple_kills,
                    quadras: s.quadra_kills,
                    pentas: s.penta_kills,
                    cc_time: s.time_cc_others,
                    turret_kills: s.turret_kills,
                    first_blood: s.first_blood_kill,
                    largest_crit: s.largest_critical_strike,
                    largest_spree: s.largest_killing_spree,
                    objective_damage: s.damage_dealt_to_objectives,
                    score: 0.0,
                    badge: None,
                }
            })
            .collect();

        let remake = game.game_duration < 300
            || game.participants.iter().any(|p| p.stats.game_ended_in_early_surrender);

        score_players(&mut players);
        if !remake {
            assign_badges(&mut players);
        }

        Self {
            key: game.key(),
            game_id: game.game_id,
            created_at: game.game_creation,
            duration_sec: game.game_duration,
            queue_id: game.queue_id,
            game_mode: game.game_mode.clone(),
            category: category(game.queue_id, &game.game_mode, &game.game_type).to_string(),
            patch: patch(&game.game_version),
            remake,
            players,
        }
    }

    pub fn row_for(&self, puuid: &str) -> Option<MatchRow> {
        let me = self.players.iter().find(|p| p.puuid == puuid)?;
        let mate = |p: &PlayerLine| Mate {
            puuid: p.puuid.clone(),
            game_name: p.game_name.clone(),
            tag_line: p.tag_line.clone(),
            profile_icon: p.profile_icon,
            champion_id: p.champion_id,
            kills: p.kills,
            deaths: p.deaths,
            assists: p.assists,
            damage: p.damage,
            score: p.score,
        };
        let others = || self.players.iter().filter(|p| p.puuid != puuid && !p.puuid.is_empty());
        let teammates = others().filter(|p| p.team_id == me.team_id).map(mate).collect();
        let opponents = others().filter(|p| p.team_id != me.team_id).map(mate).collect();

        Some(MatchRow {
            key: self.key.clone(),
            created_at: self.created_at,
            duration_sec: self.duration_sec,
            queue_id: self.queue_id,
            game_mode: self.game_mode.clone(),
            category: self.category.clone(),
            patch: self.patch.clone(),
            remake: self.remake,
            me: me.clone(),
            teammates,
            opponents,
        })
    }

    pub fn has_player(&self, puuid: &str) -> bool {
        self.players.iter().any(|p| p.puuid == puuid)
    }
}

fn kda(p: &PlayerLine) -> f64 {
    (p.kills + p.assists) as f64 / p.deaths.max(1) as f64
}

fn ratio(value: f64, max: f64) -> f64 {
    if max > 0.0 { value / max } else { 0.0 }
}

fn score_players(players: &mut [PlayerLine]) {
    let max = |f: &dyn Fn(&PlayerLine) -> f64| players.iter().map(f).fold(0.0, f64::max);
    let max_damage = max(&|p| p.damage as f64);
    let max_tank = max(&|p| (p.taken + p.mitigated) as f64);
    let max_heal = max(&|p| p.healed as f64);
    let max_kda = max(&kda);
    let max_deaths = max(&|p| p.deaths as f64);

    for p in players.iter_mut() {
        let score = 0.25 * p.kill_participation
            + 0.25 * ratio(p.damage as f64, max_damage)
            + 0.15 * ratio(kda(p), max_kda)
            + 0.15 * ratio((p.taken + p.mitigated) as f64, max_tank)
            + 0.05 * ratio(p.healed as f64, max_heal)
            + 0.15 * (1.0 - ratio(p.deaths as f64, max_deaths));
        p.score = (score * 100.0).round().clamp(0.0, 100.0) / 10.0;
    }
}

fn assign_badges(players: &mut [PlayerLine]) {
    for (win, badge) in [(true, "MVP"), (false, "ACE")] {
        let best = players
            .iter()
            .enumerate()
            .filter(|(_, p)| p.win == win)
            .max_by(|a, b| a.1.score.total_cmp(&b.1.score))
            .map(|(i, _)| i);
        if let Some(i) = best {
            players[i].badge = Some(badge.to_string());
        }
    }
}
