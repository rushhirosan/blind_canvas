import logging
import time
from collections.abc import Callable
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.speech import router as speech_router
from app.config import Settings, load_settings
from app.services.limits import DailyAudioBudget
from app.services.relay import UpstreamConnector, build_context
from app.services.upstream_ws import connect_amivoice


def _configure_logging() -> None:
    """中継の使用量ログ(blind_canvas.*)をINFOで出す。内容は件数・秒数・コードのみ。"""
    logger = logging.getLogger("blind_canvas")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(levelname)s:     %(name)s %(message)s"))
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)


def _mount_static(app: FastAPI, static_dir: str) -> None:
    """本番用: Vite ビルド成果物を同一オリジンで配信する（ARCHITECTURE / TASK-012）。"""
    root = Path(static_dir).resolve()
    if not root.is_dir():
        raise FileNotFoundError(f"STATIC_DIR does not exist: {static_dir}")

    assets = root / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    worklets = root / "worklets"
    if worklets.is_dir():
        app.mount("/worklets", StaticFiles(directory=worklets), name="worklets")

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(root / "index.html")

    @app.get("/{full_path:path}")
    def spa(full_path: str) -> FileResponse:
        # API / WS 以外の未知パスは SPA の index へ（存在ファイルがあればそれを返す）。
        candidate = root / full_path
        if full_path and candidate.is_file() and root in candidate.resolve().parents:
            return FileResponse(candidate)
        return FileResponse(root / "index.html")


def create_app(
    settings: Settings | None = None,
    *,
    connector: UpstreamConnector | None = None,
    clock: Callable[[], float] = time.monotonic,
    budget: DailyAudioBudget | None = None,
) -> FastAPI:
    # 設定が不正（例: amivoiceモードでキー未設定）なら ConfigError で起動を失敗させる。
    settings = settings or load_settings()
    _configure_logging()
    app = FastAPI(title="Blind Canvas API")
    # 上流接続の実装は既定でAmiVoiceへのWebSocket。テストではfakeを注入する。
    app.state.relay = build_context(settings, connector or connect_amivoice, clock, budget)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        # 秘密情報は返さない。mockかどうかだけ公開する。
        return {"status": "ok", "speechProvider": settings.speech_provider}

    app.include_router(speech_router)

    if settings.static_dir:
        _mount_static(app, settings.static_dir)

    return app


app = create_app()
