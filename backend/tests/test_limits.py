from app.services.limits import DailyAudioBudget, GameRateLimiter, SessionLimits


def test_session_limits_total_and_per_ip():
    limits = SessionLimits(max_total=2, max_per_ip=1)
    assert limits.try_acquire("a")
    assert not limits.try_acquire("a")  # 同一IPは同時1接続
    assert limits.try_acquire("b")
    assert not limits.try_acquire("c")  # 全体上限
    limits.release("a")
    assert limits.try_acquire("c")
    assert limits.active == 2


def test_release_is_idempotent_safe():
    limits = SessionLimits(max_total=1, max_per_ip=1)
    limits.release("x")  # 取得していなくても壊れない
    assert limits.active == 0
    assert limits.try_acquire("x")


def test_game_rate_limit_is_per_ip_and_expires_after_an_hour():
    now = [0.0]
    rate = GameRateLimiter(max_games=2, clock=lambda: now[0])
    assert rate.try_start("a") and rate.try_start("a")
    assert not rate.try_start("a")
    assert rate.try_start("b")
    now[0] = 3599.0
    assert not rate.try_start("a")
    now[0] = 3600.0
    assert rate.try_start("a")


def test_daily_audio_budget_and_utc_rollover():
    day = ["2026-11-28"]
    budget = DailyAudioBudget(10, today=lambda: day[0])
    assert budget.add(6) and not budget.exhausted()
    assert not budget.add(5)  # 超過
    assert budget.exhausted()
    day[0] = "2026-11-29"
    assert not budget.exhausted()
    assert budget.used == 0
