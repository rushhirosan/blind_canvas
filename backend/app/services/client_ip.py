"""クライアントIPの取得。プロキシ背後では信頼できる場合のみ X-Forwarded-For を使う。"""

from fastapi import WebSocket


def client_ip(ws: WebSocket, *, trust_proxy: bool) -> str:
    """
    TRUST_PROXY=1 のときだけ先頭の X-Forwarded-For を使う。
    信頼できない入口で有効にすると制限をすり抜けられるため、逆プロキシ直後でのみ有効化する。
    """
    if trust_proxy:
        forwarded = ws.headers.get("x-forwarded-for")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first
    return ws.client.host if ws.client else "unknown"
