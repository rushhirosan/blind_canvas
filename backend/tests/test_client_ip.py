from app.services.client_ip import client_ip


class _FakeWs:
    def __init__(self, headers: dict[str, str], host: str | None):
        self.headers = headers
        self.client = type("C", (), {"host": host})() if host is not None else None


def test_direct_client_host_when_proxy_not_trusted():
    ws = _FakeWs({"x-forwarded-for": "203.0.113.9, 10.0.0.1"}, "127.0.0.1")
    assert client_ip(ws, trust_proxy=False) == "127.0.0.1"


def test_xff_first_hop_when_proxy_trusted():
    ws = _FakeWs({"x-forwarded-for": "203.0.113.9, 10.0.0.1"}, "127.0.0.1")
    assert client_ip(ws, trust_proxy=True) == "203.0.113.9"


def test_falls_back_when_xff_missing():
    ws = _FakeWs({}, "192.0.2.10")
    assert client_ip(ws, trust_proxy=True) == "192.0.2.10"


def test_unknown_without_client():
    ws = _FakeWs({}, None)
    assert client_ip(ws, trust_proxy=False) == "unknown"
