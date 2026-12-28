//! Exact 1:1 port of `src/core/native-spawns.ts` (`dealNativeSpawns`).

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NativeTeam {
    Spectator = 0,
    Ffa = 1,
    Red = 2,
    Blue = 3,
    Green = 4,
    Yellow = 5,
}

impl NativeTeam {
    pub fn from_u8(v: u8) -> Option<Self> {
        match v {
            0 => Some(Self::Spectator),
            1 => Some(Self::Ffa),
            2 => Some(Self::Red),
            3 => Some(Self::Blue),
            4 => Some(Self::Green),
            5 => Some(Self::Yellow),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeSpawn {
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
    pub priority: i64,
    pub ffa: bool,
    pub red: bool,
    pub blue: bool,
    pub green: bool,
    pub yellow: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NativeSpawnPlayer {
    pub id: u32,
    pub team: NativeTeam,
    pub spectator: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeSpawnAssignment {
    pub player_id: u32,
    pub spawn_index: usize,
    pub x: f64,
    pub y: f64,
    pub xv: f64,
    pub yv: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct NativeSpawnDeal {
    pub seed: u64,
    pub assignments: Vec<NativeSpawnAssignment>,
}

fn eligible(spawn: &NativeSpawn, team: NativeTeam, has_green: bool, has_yellow: bool) -> bool {
    match team {
        NativeTeam::Spectator => false,
        NativeTeam::Ffa => spawn.ffa,
        NativeTeam::Red => spawn.red,
        NativeTeam::Blue => spawn.blue,
        NativeTeam::Green => {
            if has_green {
                spawn.green
            } else {
                spawn.red
            }
        }
        NativeTeam::Yellow => {
            if has_yellow {
                spawn.yellow
            } else {
                spawn.blue
            }
        }
    }
}

/// Exact port of `dealNativeSpawns` (`src/core/native-spawns.ts`).
pub fn deal_native_spawns(
    spawns: &[NativeSpawn],
    players: &[NativeSpawnPlayer],
    initial_seed: u64,
    teams_enabled: bool,
) -> NativeSpawnDeal {
    assert!(!spawns.is_empty() && spawns.len() <= 1024, "spawns must be non-empty <= 1024");
    let mut seed = initial_seed;

    let has_green = spawns.iter().any(|s| s.green);
    let has_yellow = spawns.iter().any(|s| s.yellow);

    let mut ranked: Vec<(usize, f64, &NativeSpawn)> = spawns
        .iter()
        .enumerate()
        .map(|(spawn_index, spawn)| {
            seed = (seed * 7) % 101;
            let priority = spawn.priority as f64 + ((seed % 10) as f64) / 10.0;
            (spawn_index, priority, spawn)
        })
        .collect();

    ranked.sort_by(|a, b| {
        b.1.partial_cmp(&a.1)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.0.cmp(&b.0))
    });

    let mut pending: Vec<u32> = players
        .iter()
        .filter(|p| {
            !p.spectator
                && (!teams_enabled || (p.team as u8) >= 2)
                && spawns.iter().any(|s| eligible(s, p.team, has_green, has_yellow))
        })
        .map(|p| p.id)
        .collect();
    assert!(!pending.is_empty(), "no active player has an eligible spawn");

    let mut chosen: Vec<Option<NativeSpawnAssignment>> = vec![None; players.len()];

    while !pending.is_empty() {
        let before = pending.len();
        for &(spawn_index, _prio, spawn) in &ranked {
            if pending.is_empty() {
                break;
            }
            let candidates: Vec<u32> = pending
                .iter()
                .copied()
                .filter(|id| {
                    let p = players.iter().find(|pl| pl.id == *id).unwrap();
                    eligible(spawn, p.team, has_green, has_yellow)
                })
                .collect();
            if candidates.is_empty() {
                continue;
            }
            let choice = loop {
                seed = (seed * 7) % 101;
                let idx = ((((seed % 10) as f64) / 9.0) * (candidates.len() as f64)).floor() as usize;
                if let Some(&id) = candidates.get(idx) {
                    break id;
                }
            };
            let pos = players.iter().position(|pl| pl.id == choice).unwrap();
            chosen[pos] = Some(NativeSpawnAssignment {
                player_id: choice,
                spawn_index,
                x: spawn.x,
                y: spawn.y,
                xv: spawn.xv,
                yv: spawn.yv,
            });
            if let Some(rm) = pending.iter().position(|id| *id == choice) {
                pending.remove(rm);
            }
        }
        assert!(pending.len() != before, "spawn dealing made no progress");
    }

    let assignments = chosen.into_iter().flatten().collect();
    NativeSpawnDeal { seed, assignments }
}
