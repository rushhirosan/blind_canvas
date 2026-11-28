"""実AmiVoice APIのスモークテスト（TASK-009）。課金対象の実API呼び出しを行う。

起動中の中継サーバ(`SPEECH_PROVIDER=amivoice`)へWebSocketで接続し、WAVを実時間のペースで送って
途中結果・確定結果・終了までのメッセージと遅延を表示する。APIキーは扱わない（サーバだけが持つ）。
必ずユーザーの許可を得てから、`--i-understand-this-calls-the-real-api` を付けて実行する。

使い方:
  python -m tools.real_api_smoke --i-understand-this-calls-the-real-api \
      --url ws://localhost:8010/ws/speech u1.wav u2.wav
"""

import argparse
import asyncio
import json
import time
import wave

import websockets

CHUNK_BYTES = 3200  # 100ms @ 16kHz mono s16le


def load_pcm(path: str) -> bytes:
    with wave.open(path, "rb") as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (16000, 1, 2), "16kHz/mono/16bit のWAVが必要"
        return w.readframes(w.getnframes())


async def run(url: str, origin: str, wavs: list[str], gap: float, tail: float, abort_after: float | None) -> int:
    t0 = time.monotonic()
    log: list[tuple[float, dict]] = []
    audio_sent_seconds = 0.0

    def now() -> float:
        return time.monotonic() - t0

    async with websockets.connect(url, additional_headers={"Origin": origin}, open_timeout=10) as ws:
        async def reader() -> None:
            try:
                async for raw in ws:
                    log.append((now(), json.loads(raw)))
            except websockets.ConnectionClosed:
                pass

        task = asyncio.create_task(reader())

        async def wait_for(kind: str, timeout: float) -> dict | None:
            end = now() + timeout
            while now() < end:
                for _, m in log:
                    if m["type"] in (kind, "error"):
                        return m
                await asyncio.sleep(0.02)
            return None

        await ws.send(json.dumps({"type": "prepare"}))
        m = await wait_for("ready", 10)
        print(f"[{now():5.2f}s] prepare -> {m}")
        if not m or m["type"] != "ready":
            return 1
        await ws.send(json.dumps({"type": "start", "drawSeconds": 30}))
        t_start = now()
        m = await wait_for("started", 15)
        print(f"[{now():5.2f}s] start -> {m}  (上流接続+s応答まで {now() - t_start:.2f}s)")
        if not m or m["type"] != "started":
            await asyncio.sleep(0.3)
            return 1

        async def stream(pcm: bytes) -> None:
            nonlocal audio_sent_seconds
            for i in range(0, len(pcm), CHUNK_BYTES):
                await ws.send(pcm[i : i + CHUNK_BYTES])
                audio_sent_seconds += CHUNK_BYTES / 32000
                await asyncio.sleep(0.1)  # 実時間のペース
                if abort_after is not None and audio_sent_seconds >= abort_after:
                    print(f"[{now():5.2f}s] 意図的に切断します（切断処理の確認）")
                    await ws.close(code=1001)
                    return

        for i, path in enumerate(wavs):
            print(f"[{now():5.2f}s] 発話{i + 1}を送信: {path}")
            await stream(load_pcm(path))
            if abort_after is not None and audio_sent_seconds >= abort_after:
                return 0
            print(f"[{now():5.2f}s] 発話{i + 1}の送信完了（無音{gap}秒で自然な確定を待つ）")
            await stream(b"\x00\x00" * int(16000 * gap))
        await stream(b"\x00\x00" * int(16000 * tail))

        print(f"[{now():5.2f}s] stop を送信（送信音声 {audio_sent_seconds:.1f}秒）")
        t_stop = now()
        await ws.send(json.dumps({"type": "stop"}))
        for _ in range(100):
            if any(m["type"] in ("ended", "error") for _, m in log):
                break
            await asyncio.sleep(0.1)
        ended = [t for t, m in log if m["type"] == "ended"]
        print(f"[{now():5.2f}s] stop→ended {ended[0] - t_stop:.2f}s" if ended else "ended を受信できませんでした")
        task.cancel()

    print("\n--- 受信メッセージ（時刻順）")
    for t, m in log:
        print(f"[{t:5.2f}s] {json.dumps(m, ensure_ascii=False)}")
    finals = [m for _, m in log if m["type"] == "final"]
    partials = [m for _, m in log if m["type"] == "partial"]
    print(f"\npartial={len(partials)}件 final={len(finals)}件 ended={'あり' if ended else 'なし'} 送信音声={audio_sent_seconds:.1f}秒")
    return 0 if finals and ended else 2


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--i-understand-this-calls-the-real-api", action="store_true", required=True)
    p.add_argument("--url", default="ws://localhost:8000/ws/speech")
    p.add_argument("--origin", default="http://localhost:5173")
    p.add_argument("--gap", type=float, default=1.2, help="発話間の無音(秒)")
    p.add_argument("--tail", type=float, default=0.0, help="最後の発話後の追加無音(秒)")
    p.add_argument("--abort-after", type=float, default=None, help="この秒数送ったら突然切断する")
    p.add_argument("wavs", nargs="+")
    a = p.parse_args()
    raise SystemExit(asyncio.run(run(a.url, a.origin, a.wavs, a.gap, a.tail, a.abort_after)))


if __name__ == "__main__":
    main()
