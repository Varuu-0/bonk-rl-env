"""End-to-end verification and throughput benchmark for bonk_py."""

import json
import pathlib
import time
import numpy as np
import bonk_py

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
FIXTURES = ROOT / "validation" / "rust" / "session_traces.json"


def test_parity_and_api() -> None:
    traces = json.loads(FIXTURES.read_text(encoding="utf-8"))
    by_name = {t["name"]: t for t in traces}

    # Test static FFA arena parity vs TS session trace (tick-by-tick through OOB & round win).
    sc = by_name["ffa_static_oob_rollover_complete"]
    arena_json = json.dumps(sc["options"]["arena"])
    env = bonk_py.BonkVecEnv(
        num_envs=1,
        max_players=2,
        mode=sc["options"]["mode"],
        rounds_to_win=sc["options"]["roundsToWin"],
        countdown_ticks=sc["options"]["countdownTicks"],
        teams_enabled=sc["options"]["teamsEnabled"],
        auto_reset=False,
        base_seed=sc["options"]["seed"],
        num_threads=1,
    )
    assert env.obs_dim == 14
    assert env.load_maps([arena_json]) == 1
    obs, alive = env.reset(seeds=[sc["options"]["seed"]])
    assert obs.shape == (1, 2, 14) and obs.dtype == np.float32
    assert alive.shape == (1, 2) and alive.dtype == np.bool_

    max_diff = 0.0
    checked_steps = 0
    for s in sc["steps"]:
        acts = np.zeros((1, 2), dtype=np.uint8)
        for k, v in s["inputs"].items():
            acts[0, int(k)] = int(v)
        obs, rew, done, alive = env.step(acts)
        exp_state = s["state"]
        for pid in range(2):
            exp_d = exp_state["discs"][pid] if pid < len(exp_state["discs"]) else None
            if exp_d is None:
                assert not alive[0, pid], f"t={s['tick']} p={pid}: expected dead"
            else:
                assert alive[0, pid], f"t={s['tick']} p={pid}: expected alive"
                got = obs[0, pid]
                exp_vec = np.array(
                    [
                        exp_d["x"],
                        exp_d["y"],
                        exp_d["xv"],
                        exp_d["yv"],
                        exp_d["angle"],
                        exp_d["angularVelocity"],
                        exp_d["radius"],
                        exp_d["energy"],
                        1.0 if exp_d["heavy"] else 0.0,
                        1.0 if exp_d["alive"] else 0.0,
                        exp_d["ds"],
                        exp_d["da"],
                        exp_d["vt"],
                        1.0 if exp_d.get("swing") is not None else 0.0,
                    ],
                    dtype=np.float32,
                )
                diff = float(np.max(np.abs(got - exp_vec)))
                max_diff = max(max_diff, diff)
                assert diff == 0.0, f"t={s['tick']} p={pid}: f32 diff={diff} got={got} exp={exp_vec}"
        checked_steps += 1
        if done[0]:
            break

    print(f"[PASS] parity vs TS (ffa_static): {checked_steps} steps checked, max f32 diff={max_diff:.3e}")

    # Test step_into matches step identically on multi-env batch with auto_reset=True.
    multi_maps = [
        json.dumps(by_name["ffa_static_oob_rollover_complete"]["options"]["arena"]),
        json.dumps(by_name["dynamic_timed_cap_zone"]["options"]["arena"]),
        json.dumps(by_name["dynamic_sp_grapple_swing"]["options"]["arena"]),
    ]
    n_envs = 8
    env_a = bonk_py.BonkVecEnv(num_envs=n_envs, max_players=2, mode="b", auto_reset=True, base_seed=10, num_threads=1)
    env_b = bonk_py.BonkVecEnv(num_envs=n_envs, max_players=2, mode="b", auto_reset=True, base_seed=10, num_threads=4)
    env_a.load_maps(multi_maps)
    env_b.load_maps(multi_maps)
    obs_a0, alive_a0 = env_a.reset()
    obs_b0, alive_b0 = env_b.reset()
    assert np.array_equal(obs_a0, obs_b0)
    assert np.array_equal(alive_a0, alive_b0)

    obs_buf = np.empty((n_envs, 2, 14), dtype=np.float32)
    rew_buf = np.empty((n_envs, 2), dtype=np.float32)
    done_buf = np.empty((n_envs,), dtype=np.bool_)
    alive_buf = np.empty((n_envs, 2), dtype=np.bool_)

    rng = np.random.default_rng(42)
    for step_idx in range(60):
        acts = rng.integers(0, 32, size=(n_envs, 2), dtype=np.uint8)
        oa, ra, da, aa = env_a.step(acts)
        env_b.step_into(acts, obs_buf, rew_buf, done_buf, alive_buf)
        assert np.array_equal(oa, obs_buf), f"obs mismatch at step {step_idx}"
        assert np.array_equal(ra, rew_buf), f"rew mismatch at step {step_idx}"
        assert np.array_equal(da, done_buf), f"done mismatch at step {step_idx}"
        assert np.array_equal(aa, alive_buf), f"alive mismatch at step {step_idx}"

    print("[PASS] step() vs step_into() (1-thread vs 4-thread Rayon): 60 batched steps bit-identical")

    # Test validation errors.
    bad_env = bonk_py.BonkVecEnv(num_envs=2, max_players=2, mode="b")
    try:
        bad_env.reset()
        raise AssertionError("expected ValueError when resetting without maps")
    except ValueError:
        pass
    print("[PASS] validation error checks")


def benchmark() -> None:
    traces = json.loads(FIXTURES.read_text(encoding="utf-8"))
    by_name = {t["name"]: t for t in traces}
    simple_json = json.dumps(by_name["ffa_static_oob_rollover_complete"]["options"]["arena"])
    mixed_jsons = [
        json.dumps(by_name["ffa_static_oob_rollover_complete"]["options"]["arena"]),
        json.dumps(by_name["dynamic_timed_cap_zone"]["options"]["arena"]),
        json.dumps(by_name["dynamic_instant_team_goal"]["options"]["arena"]),
        json.dumps(by_name["dynamic_ard_draw_fire_and_kill"]["options"]["arena"]),
    ]

    for label, maps in [("simple_static", [simple_json]), ("mixed_dynamic", mixed_jsons)]:
        for n_envs, n_threads, n_steps in [(64, 1, 500), (64, 4, 500), (256, 8, 250)]:
            env = bonk_py.BonkVecEnv(
                num_envs=n_envs,
                max_players=2,
                mode="b",
                rounds_to_win=3,
                countdown_ticks=5,
                auto_reset=True,
                base_seed=1,
                num_threads=n_threads,
            )
            env.load_maps(maps)
            env.reset()
            obs_buf = np.empty((n_envs, 2, 14), dtype=np.float32)
            rew_buf = np.empty((n_envs, 2), dtype=np.float32)
            done_buf = np.empty((n_envs,), dtype=np.bool_)
            alive_buf = np.empty((n_envs, 2), dtype=np.bool_)
            acts = np.zeros((n_envs, 2), dtype=np.uint8)
            acts[:, 0] = 2
            acts[:, 1] = 1
            # Warmup
            for _ in range(10):
                env.step_into(acts, obs_buf, rew_buf, done_buf, alive_buf)
            t0 = time.perf_counter()
            for _ in range(n_steps):
                env.step_into(acts, obs_buf, rew_buf, done_buf, alive_buf)
            elapsed = time.perf_counter() - t0
            sps = (n_envs * n_steps) / elapsed
            print(f"[BENCH] {label:<14} envs={n_envs:<3} threads={n_threads} steps={n_steps:<3} elapsed={elapsed:.3f}s SPS={sps:,.0f}")


def test_football_vec_env() -> None:
    assert bonk_py.FOOTBALL_OBS_DIM == 6
    assert bonk_py.FOOTBALL_BALL_DIM == 4

    n_envs = 8
    env_a = bonk_py.FootballVecEnv(num_envs=n_envs, max_players=2, base_seed=7, auto_reset=True, num_threads=1)
    env_b = bonk_py.FootballVecEnv(num_envs=n_envs, max_players=2, base_seed=7, auto_reset=True, num_threads=4)
    obs_a0, ball_a0 = env_a.reset()
    obs_b0, ball_b0 = env_b.reset()
    assert obs_a0.shape == (n_envs, 2, 6) and ball_a0.shape == (n_envs, 4)
    assert np.array_equal(obs_a0, obs_b0)
    assert np.array_equal(ball_a0, ball_b0)

    obs_buf = np.empty((n_envs, 2, 6), dtype=np.float32)
    ball_buf = np.empty((n_envs, 4), dtype=np.float32)
    rew_buf = np.empty((n_envs, 2), dtype=np.float32)
    done_buf = np.empty((n_envs,), dtype=np.bool_)

    rng = np.random.default_rng(123)
    for _ in range(200):
        acts = rng.integers(0, 64, size=(n_envs, 2), dtype=np.uint8)
        oa, ba, ra, da = env_a.step(acts)
        env_b.step_into(acts, obs_buf, ball_buf, rew_buf, done_buf)
        assert np.array_equal(oa, obs_buf)
        assert np.array_equal(ba, ball_buf)
        assert np.array_equal(ra, rew_buf)
        assert np.array_equal(da, done_buf)

    # Validation check
    try:
        bonk_py.FootballVecEnv(num_envs=4, max_players=1)
        raise AssertionError("expected ValueError for max_players < 2")
    except ValueError:
        pass

    print("[PASS] FootballVecEnv step() vs step_into() (1T vs 4T Rayon): 200 steps bit-identical")

    # Quick Football SPS benchmark
    for n_envs, n_threads, n_steps in [(64, 1, 500), (256, 8, 250)]:
        env = bonk_py.FootballVecEnv(num_envs=n_envs, max_players=2, base_seed=1, num_threads=n_threads)
        env.reset()
        obs_b = np.empty((n_envs, 2, 6), dtype=np.float32)
        ball_b = np.empty((n_envs, 4), dtype=np.float32)
        rew_b = np.empty((n_envs, 2), dtype=np.float32)
        done_b = np.empty((n_envs,), dtype=np.bool_)
        acts = np.zeros((n_envs, 2), dtype=np.uint8)
        acts[:, 0] = 2 | 16
        acts[:, 1] = 1 | 16
        for _ in range(10):
            env.step_into(acts, obs_b, ball_b, rew_b, done_b)
        t0 = time.perf_counter()
        for _ in range(n_steps):
            env.step_into(acts, obs_b, ball_b, rew_b, done_b)
        elapsed = time.perf_counter() - t0
        sps = (n_envs * n_steps) / elapsed
        print(f"[BENCH] {'football_f':<14} envs={n_envs:<3} threads={n_threads} steps={n_steps:<3} elapsed={elapsed:.3f}s SPS={sps:,.0f}")


if __name__ == "__main__":
    test_parity_and_api()
    test_football_vec_env()
    benchmark()
