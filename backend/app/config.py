"""環境変数からの設定読込。秘密情報の値はログ・レスポンス・repr に出さない。"""

import os
from dataclasses import dataclass, field

from app.services.amivoice import (
    DEFAULT_PROFILE_WORDS,
    DEFAULT_SEGMENTER_PROPERTIES,
    validate_profile_words,
    validate_segmenter_properties,
)


class ConfigError(ValueError):
    """設定が不正なとき。起動を明示的に失敗させる。"""


@dataclass(frozen=True)
class Settings:
    speech_provider: str
    allowed_origins: tuple[str, ...]
    max_draw_seconds: int
    max_concurrent_sessions: int
    daily_audio_seconds_limit: int
    amivoice_ws_url: str = "wss://acp-api.amivoice.com/v1/nolog/"
    amivoice_engine: str = "-a-general"
    # repr=False: ログ・例外表示にキーが出ないようにする。
    amivoice_api_key: str = field(default="", repr=False)
    # セッション限定の単語登録（AmiVoice profileWords）。空文字=使わない。
    amivoice_profile_words: str = DEFAULT_PROFILE_WORDS
    # 発話区間検出（AmiVoice segmenterProperties）。空文字=パラメータ無し（上流既定）。
    amivoice_segmenter_properties: str = DEFAULT_SEGMENTER_PROPERTIES
    max_games_per_hour: int = 10
    max_sessions_per_ip: int = 1
    # 接続・終了待ちの時間制限（秒）。テストでは短くできる。
    prepare_idle_seconds: float = 120.0
    upstream_start_timeout: float = 10.0
    finalize_timeout: float = 5.0
    # 信頼できる逆プロキシ直後でのみ True。X-Forwarded-For の先頭をクライアントIPにする。
    trust_proxy: bool = False
    # 本番の静的フロント配信ディレクトリ（未設定なら API のみ）。
    static_dir: str = ""


def _int_env(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be an integer") from exc
    if value <= 0:
        raise ConfigError(f"{name} must be positive")
    return value


def load_settings() -> Settings:
    provider = os.environ.get("SPEECH_PROVIDER", "mock")
    if provider not in ("mock", "amivoice"):
        raise ConfigError("SPEECH_PROVIDER must be 'mock' or 'amivoice'")
    origins = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173")
    ws_url = os.environ.get("AMIVOICE_WS_URL", "wss://acp-api.amivoice.com/v1/nolog/")
    api_key = os.environ.get("AMIVOICE_API_KEY", "")

    # AMIVOICE_PROFILE_WORDS: 未設定=ゲーム語彙既定、空=無効、それ以外=上書き。
    if "AMIVOICE_PROFILE_WORDS" in os.environ:
        profile_words = os.environ.get("AMIVOICE_PROFILE_WORDS", "")
    else:
        profile_words = DEFAULT_PROFILE_WORDS
    try:
        validate_profile_words(profile_words)
    except ValueError as exc:
        raise ConfigError(f"AMIVOICE_PROFILE_WORDS is invalid: {exc}") from exc

    # AMIVOICE_SEGMENTER_PROPERTIES: 未設定=ゲーム向け既定(postTime=2500)、空=上流既定、それ以外=上書き。
    if "AMIVOICE_SEGMENTER_PROPERTIES" in os.environ:
        segmenter_properties = os.environ.get("AMIVOICE_SEGMENTER_PROPERTIES", "")
    else:
        segmenter_properties = DEFAULT_SEGMENTER_PROPERTIES
    try:
        validate_segmenter_properties(segmenter_properties)
    except ValueError as exc:
        raise ConfigError(f"AMIVOICE_SEGMENTER_PROPERTIES is invalid: {exc}") from exc

    if provider == "amivoice":
        # AC-SEC-003-01: キー未設定のまま本番認識モードで起動させない。
        if not api_key:
            raise ConfigError("AMIVOICE_API_KEY is required when SPEECH_PROVIDER=amivoice")
        # 上流はログ保存なしエンドポイントに固定する（末尾の / が必須）。
        if not ws_url.startswith("wss://") or not ws_url.endswith("/nolog/"):
            raise ConfigError("AMIVOICE_WS_URL must be a wss:// '/nolog/' endpoint (trailing slash required)")

    trust_raw = os.environ.get("TRUST_PROXY", "").strip().lower()
    trust_proxy = trust_raw in ("1", "true", "yes", "on")

    return Settings(
        speech_provider=provider,
        allowed_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
        max_draw_seconds=_int_env("MAX_DRAW_SECONDS", 180),
        max_concurrent_sessions=_int_env("MAX_CONCURRENT_SESSIONS", 5),
        daily_audio_seconds_limit=_int_env("DAILY_AUDIO_SECONDS_LIMIT", 1800),
        amivoice_ws_url=ws_url,
        amivoice_engine=os.environ.get("AMIVOICE_ENGINE", "-a-general"),
        amivoice_api_key=api_key,
        amivoice_profile_words=profile_words,
        amivoice_segmenter_properties=segmenter_properties,
        max_games_per_hour=_int_env("MAX_GAMES_PER_HOUR", 10),
        max_sessions_per_ip=_int_env("MAX_SESSIONS_PER_IP", 1),
        trust_proxy=trust_proxy,
        static_dir=os.environ.get("STATIC_DIR", "").strip(),
    )
