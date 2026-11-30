from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_static_dir_serves_index_and_keeps_health(tmp_path: Path):
    (tmp_path / "index.html").write_text("<html>blind-canvas</html>", encoding="utf-8")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")

    settings = Settings(
        speech_provider="mock",
        allowed_origins=("http://localhost:8000",),
        max_draw_seconds=180,
        max_concurrent_sessions=5,
        daily_audio_seconds_limit=1800,
        static_dir=str(tmp_path),
    )
    client = TestClient(create_app(settings))
    assert client.get("/api/health").json() == {"status": "ok", "speechProvider": "mock"}
    assert "blind-canvas" in client.get("/").text
    assert client.get("/assets/app.js").text == "console.log(1)"
    # SPA fallback
    assert "blind-canvas" in client.get("/play/anything").text
