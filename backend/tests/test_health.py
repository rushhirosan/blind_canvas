import pytest
from fastapi.testclient import TestClient

from app.config import load_settings
from app.main import create_app


def test_health_in_default_mock_mode_without_api_key(monkeypatch):
    # REQ-SP-001: APIキー未設定のmockモードで起動できる
    monkeypatch.delenv("AMIVOICE_API_KEY", raising=False)
    monkeypatch.delenv("SPEECH_PROVIDER", raising=False)
    client = TestClient(create_app())
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "speechProvider": "mock"}


def test_settings_defaults(monkeypatch):
    for name in ("SPEECH_PROVIDER", "ALLOWED_ORIGINS", "MAX_DRAW_SECONDS"):
        monkeypatch.delenv(name, raising=False)
    s = load_settings()
    assert s.max_draw_seconds == 180
    assert s.allowed_origins == ("http://localhost:5173",)


@pytest.mark.parametrize(
    ("name", "value"),
    [("SPEECH_PROVIDER", "other"), ("MAX_DRAW_SECONDS", "abc"), ("MAX_DRAW_SECONDS", "0")],
)
def test_invalid_settings_fail_explicitly(monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(ValueError):
        load_settings()
