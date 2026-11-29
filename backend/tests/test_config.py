import pytest

from app.config import ConfigError, load_settings
from app.main import create_app


def clear(monkeypatch):
    for name in (
        "SPEECH_PROVIDER",
        "AMIVOICE_API_KEY",
        "AMIVOICE_WS_URL",
        "ALLOWED_ORIGINS",
        "AMIVOICE_PROFILE_WORDS",
        "AMIVOICE_SEGMENTER_PROPERTIES",
    ):
        monkeypatch.delenv(name, raising=False)


def test_ac_sec_003_01_amivoice_without_key_fails_startup(monkeypatch):
    clear(monkeypatch)
    monkeypatch.setenv("SPEECH_PROVIDER", "amivoice")
    with pytest.raises(ConfigError):
        load_settings()
    with pytest.raises(ConfigError):
        create_app()


def test_amivoice_with_key_and_nolog_url_loads_and_hides_key_in_repr(monkeypatch):
    clear(monkeypatch)
    monkeypatch.setenv("SPEECH_PROVIDER", "amivoice")
    monkeypatch.setenv("AMIVOICE_API_KEY", "dummy-key-value")
    s = load_settings()
    assert s.amivoice_api_key == "dummy-key-value"
    assert "dummy-key-value" not in repr(s)


@pytest.mark.parametrize(
    "url",
    ["wss://acp-api.amivoice.com/v1/", "wss://acp-api.amivoice.com/v1/nolog", "ws://acp-api.amivoice.com/v1/nolog/"],
)
def test_upstream_url_must_be_nolog_wss_with_trailing_slash(monkeypatch, url):
    clear(monkeypatch)
    monkeypatch.setenv("SPEECH_PROVIDER", "amivoice")
    monkeypatch.setenv("AMIVOICE_API_KEY", "dummy")
    monkeypatch.setenv("AMIVOICE_WS_URL", url)
    with pytest.raises(ConfigError):
        load_settings()


def test_mock_mode_needs_no_key(monkeypatch):
    clear(monkeypatch)
    assert load_settings().speech_provider == "mock"


def test_profile_words_default_and_override(monkeypatch):
    from app.services.amivoice import DEFAULT_PROFILE_WORDS

    clear(monkeypatch)
    monkeypatch.delenv("AMIVOICE_PROFILE_WORDS", raising=False)
    assert load_settings().amivoice_profile_words == DEFAULT_PROFILE_WORDS  # 未設定=ゲーム語彙
    monkeypatch.setenv("AMIVOICE_PROFILE_WORDS", "")
    assert load_settings().amivoice_profile_words == ""  # 空=無効
    monkeypatch.setenv("AMIVOICE_PROFILE_WORDS", "丸 まる|水色 みずいろ")
    assert load_settings().amivoice_profile_words == "丸 まる|水色 みずいろ"
    monkeypatch.setenv("AMIVOICE_PROFILE_WORDS", 'x y" z')
    with pytest.raises(ConfigError):
        load_settings()


def test_segmenter_properties_default_and_override(monkeypatch):
    clear(monkeypatch)
    assert load_settings().amivoice_segmenter_properties == "postTime=2500"
    monkeypatch.setenv("AMIVOICE_SEGMENTER_PROPERTIES", "postTime=2000")
    assert load_settings().amivoice_segmenter_properties == "postTime=2000"
    monkeypatch.setenv("AMIVOICE_SEGMENTER_PROPERTIES", "")
    assert load_settings().amivoice_segmenter_properties == ""  # 空=上流既定
    monkeypatch.setenv("AMIVOICE_SEGMENTER_PROPERTIES", 'postTime=2500" x')
    with pytest.raises(ConfigError):
        load_settings()
