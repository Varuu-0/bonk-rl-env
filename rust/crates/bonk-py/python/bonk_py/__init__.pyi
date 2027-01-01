"""Type stubs for the `bonk_py` Rust extension module.

Action bitmask (uint8 per player):
  1  (1 << 0): left
  2  (1 << 1): right
  4  (1 << 2): up
  8  (1 << 3): down
  16 (1 << 4): action (heavy / kick)
  32 (1 << 5): action2 (grapple / arrow fire)
"""

from typing import List, Literal, Optional, Sequence, Tuple, TypedDict
import numpy as np
from numpy.typing import NDArray

OBS_DIM: int
EXTRAS_BODY_DIM: int
EXTRAS_CAP_DIM: int
EXTRAS_PROJ_DIM: int
EXTRAS_SWING_DIM: int
FOOTBALL_OBS_DIM: int
FOOTBALL_BALL_DIM: int

class SwingState(TypedDict):
    b: int
    p: List[float]
    l: float

class DiscState(TypedDict):
    id: int
    x: float
    y: float
    xv: float
    yv: float
    angle: float
    angularVelocity: float
    radius: float
    energy: float
    heavy: bool
    alive: bool
    lhid: int
    lht: int
    sx: float
    sy: float
    sxv: float
    syv: float
    ni: bool
    ds: int
    da: float
    vt: int
    swing: Optional[SwingState]

class BodyState(TypedDict):
    id: int
    p: List[float]
    a: float
    lv: List[float]
    av: float

class ProjectileState(TypedDict):
    x: float
    y: float
    xv: float
    yv: float
    a: float
    av: float
    fte: int
    did: int
    team: int

class CapZoneState(TypedDict):
    i: int
    ty: int
    l: float
    p: float
    o: int
    ot: int
    f: int

class SessionPlayerState(TypedDict):
    id: int
    team: int
    spectator: bool
    balance: int

class DeathEvent(TypedDict):
    i: int
    x: float
    y: float
    xv: float
    yv: float
    f: int
    m: int

class RoundResult(TypedDict):
    winner: Optional[int]
    draw: bool
    score: Optional[int]

class CapZoneContact(TypedDict):
    zone: int
    fixtureId: int
    disc: int

class CapZoneTeamGoal(TypedDict):
    zone: int
    team: int

class ClassicState(TypedDict):
    tick: int
    roundTick: int
    seed: int
    ftu: int
    fte: int
    rl: int
    rc: int
    lscr: int
    winner: Optional[int]
    draw: bool
    scores: List[Optional[int]]
    players: List[Optional[SessionPlayerState]]
    discs: List[Optional[DiscState]]
    bodies: List[BodyState]
    projectiles: List[Optional[ProjectileState]]
    capZones: List[CapZoneState]
    shrinkShapes: List[List[float]]
    aliveJoints: List[int]
    discDeaths: List[DeathEvent]
    phase: Literal["countdown", "active", "round-result"]
    matchComplete: bool
    roundResult: Optional[RoundResult]
    lastRoundResult: Optional[RoundResult]

class ClassicEvents(TypedDict):
    deaths: List[DeathEvent]
    respawns: List[int]
    roundResult: Optional[RoundResult]
    lastRoundResult: Optional[RoundResult]
    newRound: bool
    capZoneContacts: List[CapZoneContact]
    capZoneTeamGoals: List[CapZoneTeamGoal]

class FootballBallState(TypedDict):
    x: float
    y: float
    xv: float
    yv: float

class FootballDiscState(TypedDict):
    x: float
    y: float
    xv: float
    yv: float
    team: int
    kickReady: bool

class FootballPlayerState(TypedDict):
    id: int
    team: int

class FootballSound(TypedDict):
    i: str
    v: Optional[float]
    p: Optional[str]
    pl: Optional[int]
    f: int

class FootballState(TypedDict):
    scores: List[float]
    goalHeight: int
    borderThickness: int
    borderThicknessXInner: int
    borderThicknessYInner: int
    ppm: float
    fte: int
    ftu: int
    lscr: int
    ni: bool
    ball: FootballBallState
    players: List[Optional[FootballPlayerState]]
    seed: int
    discs: List[Optional[FootballDiscState]]
    sts: List[FootballSound]
    rc: Optional[int]

class FootballEvents(TypedDict):
    goal: bool
    scorerTeam: Optional[int]
    scoreRed: float
    scoreBlue: float
    sounds: List[FootballSound]

class BonkSession:
    """Single-match synchronous session with full state, events, checkpoints, and raw map support."""

    def __init__(
        self,
        map_or_arena_json: str,
        num_players: int = 2,
        mode: str = "b",
        seed: int = 1,
        teams_enabled: bool = False,
        rounds_to_win: int = 3,
        countdown_ticks: int = 90,
    ) -> None: ...
    def reset(self, seed: Optional[int] = None) -> ClassicState: ...
    def step(self, actions: Sequence[int]) -> Tuple[ClassicState, ClassicEvents]: ...
    def get_state(self) -> ClassicState: ...
    def get_events(self) -> ClassicEvents: ...
    def save_state(self) -> str: ...
    def restore_state(self, snapshot: str) -> None: ...
    @property
    def tick(self) -> int: ...
    @property
    def player_count(self) -> int: ...

class FootballSession:
    """Single-match synchronous Football (`f`) session with full state, events, and checkpoints."""

    def __init__(self, num_players: int = 2, seed: int = 0) -> None: ...
    def reset(self, seed: Optional[int] = None) -> FootballState: ...
    def step(self, actions: Sequence[int]) -> Tuple[FootballState, FootballEvents]: ...
    def get_state(self) -> FootballState: ...
    def save_state(self) -> str: ...
    def restore_state(self, snapshot: str) -> None: ...

class BonkVecEnv:
    """GIL-free, Rayon-parallel vectorized Classic/Grapple/Arrow/VTOL environment."""

    def __init__(
        self,
        num_envs: int,
        max_players: int = 2,
        mode: str = "b",
        rounds_to_win: int = 3,
        countdown_ticks: int = 5,
        teams_enabled: bool = False,
        auto_reset: bool = True,
        base_seed: int = 1,
        num_threads: Optional[int] = None,
    ) -> None: ...
    @property
    def obs_dim(self) -> int: ...
    @property
    def num_envs(self) -> int: ...
    @property
    def max_players(self) -> int: ...
    @property
    def num_maps(self) -> int: ...
    def load_maps(self, json_list: List[str]) -> int:
        """Accepts pre-normalized arena JSON OR raw authored Bonk map JSON strings."""
        ...
    def reset(
        self,
        env_ids: Optional[List[int]] = None,
        seeds: Optional[List[int]] = None,
        map_indices: Optional[List[int]] = None,
    ) -> Tuple[NDArray[np.float32], NDArray[np.bool_]]: ...
    def step(
        self, actions: NDArray[np.uint8]
    ) -> Tuple[NDArray[np.float32], NDArray[np.float32], NDArray[np.bool_], NDArray[np.bool_]]: ...
    def step_into(
        self,
        actions: NDArray[np.uint8],
        obs_out: NDArray[np.float32],
        rewards_out: NDArray[np.float32],
        dones_out: NDArray[np.bool_],
        alive_out: NDArray[np.bool_],
    ) -> None: ...
    def step_random_into(
        self,
        obs_out: NDArray[np.float32],
        rewards_out: NDArray[np.float32],
        dones_out: NDArray[np.bool_],
        alive_out: NDArray[np.bool_],
        hold_max: int = 24,
        actions_out: Optional[NDArray[np.uint8]] = None,
    ) -> None: ...
    def tick_counts(self) -> NDArray[np.uint64]: ...
    def read_extras_into(
        self,
        bodies_out: NDArray[np.float32],
        body_mask_out: NDArray[np.bool_],
        caps_out: NDArray[np.float32],
        cap_mask_out: NDArray[np.bool_],
        projs_out: NDArray[np.float32],
        proj_mask_out: NDArray[np.bool_],
        swings_out: NDArray[np.float32],
        shrink_out: NDArray[np.float32],
        timers_out: NDArray[np.float32],
    ) -> None: ...

class FootballVecEnv:
    """GIL-free, Rayon-parallel vectorized Football (`f`) environment."""

    def __init__(
        self,
        num_envs: int,
        max_players: int = 2,
        base_seed: int = 0,
        auto_reset: bool = True,
        num_threads: Optional[int] = None,
    ) -> None: ...
    @property
    def num_envs(self) -> int: ...
    @property
    def max_players(self) -> int: ...
    @property
    def obs_dim(self) -> int: ...
    @property
    def ball_dim(self) -> int: ...
    def reset(
        self,
        env_ids: Optional[List[int]] = None,
        seeds: Optional[List[int]] = None,
    ) -> Tuple[NDArray[np.float32], NDArray[np.float32]]: ...
    def step(
        self, actions: NDArray[np.uint8]
    ) -> Tuple[NDArray[np.float32], NDArray[np.float32], NDArray[np.float32], NDArray[np.bool_]]: ...
    def step_into(
        self,
        actions: NDArray[np.uint8],
        obs_out: NDArray[np.float32],
        ball_out: NDArray[np.float32],
        rewards_out: NDArray[np.float32],
        dones_out: NDArray[np.bool_],
    ) -> None: ...
