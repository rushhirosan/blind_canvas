"""E2E専用の起動スクリプト（本番の起動経路ではない）。

ローカルのfake AmiVoice(ws://127.0.0.1:8765)と、それに接続する中継サーバ(:8100)を1プロセスで起動する。
実APIにもインターネットにも接続せず、APIキーも使わない。本番の load_settings() は ws:// を拒否するため、
E2Eでは Settings を直接組み立てる。
"""

import asyncio

import uvicorn
from websockets.asyncio.server import serve

from app.config import Settings
from app.main import create_app
from tests.fakes import a_event, u_event

FAKE_PORT = 8765
RELAY_PORT = 8100  # 開発用バックエンド(8000)と衝突しない
WEB_ORIGIN = "http://localhost:5174"  # E2E用のVite


async def fake_amivoice(ws) -> None:
    audio_chunks = 0
    async for message in ws:
        if isinstance(message, str):
            if message.startswith("s "):
                await ws.send("s")
            elif message == "e":
                await ws.send(a_event("右に青い四角"))
                await ws.send("e")
        else:
            assert message[:1] == b"p" and len(message) % 2 == 1  # 'p' + 16bit PCM
            audio_chunks += 1
            if audio_chunks == 3:  # 実際のマイク音声（疑似デバイス）が届いたら認識結果を返す
                await ws.send(u_event("中央に赤い"))
                await ws.send(a_event("中央に赤い丸を描いて"))


async def main() -> None:
    settings = Settings(
        speech_provider="amivoice",
        allowed_origins=(WEB_ORIGIN,),
        max_draw_seconds=180,
        max_concurrent_sessions=5,
        daily_audio_seconds_limit=1800,
        amivoice_ws_url=f"ws://127.0.0.1:{FAKE_PORT}/v1/nolog/",
        amivoice_api_key="e2e-dummy-key",
        max_games_per_hour=1000,
        max_sessions_per_ip=5,
    )
    async with serve(fake_amivoice, "127.0.0.1", FAKE_PORT):
        server = uvicorn.Server(uvicorn.Config(create_app(settings), host="127.0.0.1", port=RELAY_PORT, log_level="warning"))
        await server.serve()


if __name__ == "__main__":
    asyncio.run(main())
