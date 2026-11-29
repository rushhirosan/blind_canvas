"""AmiVoice WebSocket の上流プロトコル（s / p / e コマンドと U / A イベント）。

公式仕様（参照日 2026-11-28、docs.amivoice.com の WebSocket インタフェース）:
- 開始 `s LSB16K -a-general resultUpdatedInterval=1000 segmenterProperties="postTime=2500"`。成功は `s`、失敗は `s <message>`。
  （postTime 既定550msだとコマンド途中の間で確定しやすい。公式 VAD の調整。参照日 2026-11-29）
- 音声はバイナリフレーム `0x70('p') + PCM`。成功時の応答はなく、失敗時のみ `p <message>`。
- 終了 `e`。残りのイベントを返した後に `e`（失敗時は `e <message>`）が届く。
- `U <json>` 途中結果、`A <json>` 確定結果（code=="" かつ text!="" のとき成功）。S/E/C/G/R は無視。
- 認証は HTTP ヘッダ `Authorization: Bearer <key>` をトランスポート側で付与し、`s` にはキーを含めない。
  ※実APIでの動作は TASK-009 で確認する（mockやfake上流の成功は実API成功を意味しない）。

実際のネットワーク接続は UpstreamTransport の実装が担う（TASK-008）。ここは配線に依存しない。
"""

import json
import re
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Protocol


class UpstreamClosed(Exception):
    """上流の接続が閉じた。"""


class UpstreamTransport(Protocol):
    async def send_text(self, text: str) -> None: ...
    async def send_bytes(self, data: bytes) -> None: ...
    async def recv(self) -> str | bytes:
        """次のフレームを返す。閉じたら UpstreamClosed を送出する。"""
        ...

    async def close(self) -> None: ...


class UpstreamError(Exception):
    """上流の失敗。code は自アプリのエラーコード。生の上流メッセージは保持しない（UI・ログに出さない）。"""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class UpstreamPartial:
    text: str


@dataclass(frozen=True)
class UpstreamFinal:
    text: str


@dataclass(frozen=True)
class UpstreamEnded:
    """`e` の応答を受け取った（以降のイベントはない）。"""


UpstreamEvent = UpstreamPartial | UpstreamFinal | UpstreamEnded

# A イベントの code のうち、認識対象がなかっただけで致命的でないもの
# （o: 信頼度が低い/無音で棄却、c: 認識処理がキャンセルされた）。
_BENIGN_A_CODES = {"o", "c"}


def classify_error(message: str) -> str:
    """上流エラー文を自アプリのコードへ分類する（生の文言は返さない）。"""
    m = message.replace("’", "'").lower()
    if "authorization" in m or "can't connect to recognizer server" == m.strip():
        return "UPSTREAM_AUTH"
    if "busy" in m or "maximum allowed clients" in m or "available servers" in m:
        return "UPSTREAM_BUSY"
    if "timeout" in m:
        return "UPSTREAM_TIMEOUT"
    return "UPSTREAM_ERROR"


def _split(frame: str) -> tuple[str, str]:
    head, _, rest = frame.partition(" ")
    return head, rest


# ゲームのコマンド語彙。実音声で「中央」が「順応」、「丸」が「塩」などに誤認識されたため、
# セッション限定の単語登録（profileWords、「表記 よみ|表記 よみ」）で認識を補助する。
# お題の内容は含めない（語彙は固定）。
DEFAULT_PROFILE_WORDS = (
    "中央 ちゅうおう|真ん中 まんなか|左上 ひだりうえ|右上 みぎうえ|左下 ひだりした|右下 みぎした|"
    "右隣 みぎどなり|左隣 ひだりどなり|"
    "丸 まる|円 えん|四角 しかく|三角形 さんかくけい|四角形 しかくけい|"
    "長方形 ちょうほうけい|正方形 せいほうけい|直線 ちょくせん|"
    "灰色 はいいろ|グレー ぐれー|水色 みずいろ|ベージュ べーじゅ|オレンジ おれんじ|"
    "描いて かいて|書いて かいて|大きく おおきく|小さく ちいさく|完成 かんせい"
)

# 公式 segmenterProperties（参照日 2026-11-29、docs.amivoice.com request-parameters）。
# 既定 postTime=550ms だと、コマンドを考えながらの短い間で発話が確定し「真ん中に」だけで拒否される。
# Blind Canvas は「位置＋色＋図形」を1発話で言い切るゲームのため、終了待ちを延ばす（2.5秒）。
DEFAULT_SEGMENTER_PROPERTIES = "postTime=2500"

_FORBIDDEN_IN_QUOTED_PARAM = re.compile(r'[\x00-\x1f\x7f"]')
_SEGMENTER_TOKEN = re.compile(r"^[A-Za-z][A-Za-z0-9_]*=[^\s\"]+$")


def validate_profile_words(value: str) -> str:
    """`s` コマンドへ埋め込める形か検証する（引用符・制御文字を拒否してコマンド注入を防ぐ）。"""
    if _FORBIDDEN_IN_QUOTED_PARAM.search(value):
        raise ValueError("profile words must not contain double quotes or control characters")
    for entry in filter(None, value.split("|")):
        parts = entry.split(" ")
        if len(parts) not in (2, 3) or any(p == "" for p in parts):
            raise ValueError("each profile word must be '表記 よみ' (optionally followed by a class)")
        if ":" in parts[0]:
            raise ValueError("profile word notation must not contain ':'")
    return value


def validate_segmenter_properties(value: str) -> str:
    """`segmenterProperties="..."` に埋め込める形か検証する。"""
    if value == "":
        return value
    if _FORBIDDEN_IN_QUOTED_PARAM.search(value):
        raise ValueError("segmenter properties must not contain double quotes or control characters")
    tokens = value.split()
    if not tokens or any(_SEGMENTER_TOKEN.fullmatch(t) is None for t in tokens):
        raise ValueError("each segmenter property must be key=value (space-separated)")
    return value


class AmiVoiceSession:
    """1ゲーム分の上流セッション。"""

    def __init__(
        self,
        transport: UpstreamTransport,
        engine: str = "-a-general",
        profile_words: str | None = None,
        segmenter_properties: str | None = DEFAULT_SEGMENTER_PROPERTIES,
    ) -> None:
        self._transport = transport
        self._engine = engine
        self._profile_words = validate_profile_words(profile_words) if profile_words else None
        # None → 既定、"" → 付けない（AmiVoice 既定の postTime=550）、それ以外 → 検証して採用。
        if segmenter_properties is None:
            self._segmenter_properties = DEFAULT_SEGMENTER_PROPERTIES
        elif segmenter_properties == "":
            self._segmenter_properties = None
        else:
            self._segmenter_properties = validate_segmenter_properties(segmenter_properties)

    def start_command(self) -> str:
        command = f"s LSB16K {self._engine} resultUpdatedInterval=1000"
        if self._segmenter_properties:
            command += f' segmenterProperties="{self._segmenter_properties}"'
        if self._profile_words:
            command += f' profileWords="{self._profile_words}"'
        return command

    async def start(self) -> None:
        """`s` を送り、成功応答 `s` を待つ。失敗応答は UpstreamError にする。"""
        await self._transport.send_text(self.start_command())
        while True:
            frame = await self._transport.recv()
            if isinstance(frame, bytes):
                continue
            head, rest = _split(frame)
            if head == "s":
                if rest == "":
                    return
                raise UpstreamError(classify_error(rest))
            # `s` の応答前に届く他のイベントは無視する（G など）

    async def send_audio(self, pcm: bytes) -> None:
        """16kHz mono 16bit LE のヘッダなしPCMを `p` 付きバイナリで送る。"""
        await self._transport.send_bytes(b"p" + pcm)

    async def finish(self) -> None:
        await self._transport.send_text("e")

    async def events(self) -> AsyncIterator[UpstreamEvent]:
        """U/A を変換して返す。`e` の応答で UpstreamEnded を返して終了する。"""
        while True:
            frame = await self._transport.recv()
            if isinstance(frame, bytes):
                continue
            head, rest = _split(frame)
            if head == "U":
                text = _text_of(rest)
                if text:
                    yield UpstreamPartial(text)
            elif head == "A":
                final = _final_of(rest)
                if final is not None:
                    yield UpstreamFinal(final)
            elif head == "e":
                # `e <message>` のサーバエラーはセッションが既に終了しているため終了として扱う。
                yield UpstreamEnded()
                return
            elif head in ("p", "s"):
                # p の失敗応答など。以後の音声は受理されない。
                raise UpstreamError(classify_error(rest))
            # S / E / C / G / R などは無視する

    async def close(self) -> None:
        await self._transport.close()


def _parse(payload: str) -> dict[str, object] | None:
    if not payload:
        return None
    try:
        data = json.loads(payload)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _text_of(payload: str) -> str:
    data = _parse(payload)
    text = data.get("text") if data else None
    return text if isinstance(text, str) else ""


def _final_of(payload: str) -> str | None:
    """確定結果の本文。空・棄却は None。致命的な認識エラーは UpstreamError。"""
    data = _parse(payload)
    if data is None:
        return None
    code = data.get("code")
    text = data.get("text")
    if isinstance(code, str) and code != "":
        if code in _BENIGN_A_CODES:
            return None
        raise UpstreamError("UPSTREAM_AUTH" if code == "-" else "UPSTREAM_ERROR")
    if isinstance(text, str) and text.strip() != "":
        return text
    return None
