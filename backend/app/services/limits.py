"""接続数・レート・日次音声秒数の制限（REQ-SEC-002）。単一プロセス前提で再起動でリセットされる。"""

import time
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import datetime, timezone

Clock = Callable[[], float]


class SessionLimits:
    """全体の同時接続数とIPごとの同時接続数。"""

    def __init__(self, max_total: int, max_per_ip: int) -> None:
        self._max_total = max_total
        self._max_per_ip = max_per_ip
        self._total = 0
        self._per_ip: dict[str, int] = defaultdict(int)

    def try_acquire(self, ip: str) -> bool:
        if self._total >= self._max_total or self._per_ip[ip] >= self._max_per_ip:
            return False
        self._total += 1
        self._per_ip[ip] += 1
        return True

    def release(self, ip: str) -> None:
        if self._per_ip[ip] > 0:
            self._per_ip[ip] -= 1
            self._total -= 1
        if self._per_ip[ip] == 0:
            del self._per_ip[ip]

    @property
    def active(self) -> int:
        return self._total


class GameRateLimiter:
    """IPごとの1時間あたりのゲーム開始回数。"""

    WINDOW_SECONDS = 3600.0

    def __init__(self, max_games: int, clock: Clock = time.monotonic) -> None:
        self._max = max_games
        self._clock = clock
        self._starts: dict[str, deque[float]] = defaultdict(deque)

    def try_start(self, ip: str) -> bool:
        now = self._clock()
        starts = self._starts[ip]
        while starts and now - starts[0] >= self.WINDOW_SECONDS:
            starts.popleft()
        if len(starts) >= self._max:
            return False
        starts.append(now)
        return True


def _utc_day() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


class DailyAudioBudget:
    """UTC日次の送信音声秒数の上限。課金時間そのものではなく保守的なアプリ側上限。"""

    def __init__(self, limit_seconds: float, today: Callable[[], str] = _utc_day) -> None:
        self._limit = limit_seconds
        self._today = today
        self._day = today()
        self._used = 0.0

    def _roll(self) -> None:
        day = self._today()
        if day != self._day:
            self._day = day
            self._used = 0.0

    @property
    def used(self) -> float:
        self._roll()
        return self._used

    def exhausted(self) -> bool:
        self._roll()
        return self._used >= self._limit

    def add(self, seconds: float) -> bool:
        """音声秒数を加算する。上限を超えたら False（超過分も記録する）。"""
        self._roll()
        self._used += seconds
        return self._used <= self._limit
