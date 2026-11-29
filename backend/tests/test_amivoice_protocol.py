import asyncio

import pytest

from app.services.amivoice import (
    AmiVoiceSession,
    DEFAULT_PROFILE_WORDS,
    DEFAULT_SEGMENTER_PROPERTIES,
    UpstreamEnded,
    UpstreamError,
    UpstreamFinal,
    UpstreamPartial,
    classify_error,
    validate_profile_words,
    validate_segmenter_properties,
)
from tests.fakes import FakeUpstream, a_event, u_event


def run(coro):
    return asyncio.run(coro)


def test_start_sends_s_command_without_api_key_and_accepts_s():
    async def go():
        fake = FakeUpstream()
        session = AmiVoiceSession(fake, "-a-general")
        await session.start()
        return fake.sent_text

    sent = run(go())
    assert sent == [
        f's LSB16K -a-general resultUpdatedInterval=1000 segmenterProperties="{DEFAULT_SEGMENTER_PROPERTIES}"'
    ]
    assert "authorization" not in sent[0]


@pytest.mark.parametrize(
    ("reply", "code"),
    [
        ("s can't verify service authorization", "UPSTREAM_AUTH"),
        ("s can’t validate service authorization", "UPSTREAM_AUTH"),
        ("s service authorization has expired: 2026 3600", "UPSTREAM_AUTH"),
        ("s can't connect to recognizer server", "UPSTREAM_AUTH"),
        ("s can't connect to recognizer server (can't find available servers because all requested servers are busy)", "UPSTREAM_BUSY"),
        ("s can't connect to recognizer server (can't find available servers because maximum allowed clients has reached)", "UPSTREAM_BUSY"),
        ("s session timeout occurred", "UPSTREAM_TIMEOUT"),
        ("s received unsupported audio format", "UPSTREAM_ERROR"),
    ],
)
def test_start_failure_is_not_treated_as_success(reply, code):
    async def go():
        session = AmiVoiceSession(FakeUpstream(start_reply=reply))
        await session.start()

    with pytest.raises(UpstreamError) as e:
        run(go())
    assert e.value.code == code
    assert reply not in str(e.value)  # 生の上流メッセージを保持しない


def test_classify_error_is_pure():
    assert classify_error("e timeout occurred") == "UPSTREAM_TIMEOUT"
    assert classify_error("???") == "UPSTREAM_ERROR"


def test_audio_is_sent_as_binary_with_p_prefix_and_e_ends():
    async def go():
        fake = FakeUpstream(events_on_end=[a_event("最後の発話")])
        session = AmiVoiceSession(fake)
        await session.start()
        await session.send_audio(b"\x01\x02\x03\x04")
        await session.finish()
        events = [e async for e in session.events()]
        return fake, events

    fake, events = run(go())
    assert fake.sent_bytes == [b"p\x01\x02\x03\x04"]
    assert fake.sent_text[-1] == "e"
    assert events == [UpstreamFinal("最後の発話"), UpstreamEnded()]


def test_events_partial_final_and_ignored_kinds():
    async def go():
        fake = FakeUpstream(
            events_on_end=[
                "G", "S 250", "C", "R",
                u_event("中央に赤い"),
                u_event(""),  # 空の途中結果は無視
                "E 900",
                a_event("中央に赤い丸"),
                a_event("", code="o", message="rejected"),  # 棄却は無視
                a_event("   "),  # 空白のみは無視
                "A",  # ペイロードなしも無視
                "A {broken json",
            ]
        )
        session = AmiVoiceSession(fake)
        await session.start()
        await session.finish()
        return [e async for e in session.events()]

    assert run(go()) == [UpstreamPartial("中央に赤い"), UpstreamFinal("中央に赤い丸"), UpstreamEnded()]


@pytest.mark.parametrize(("code", "expected"), [("-", "UPSTREAM_AUTH"), ("!", "UPSTREAM_ERROR"), ("$", "UPSTREAM_ERROR")])
def test_fatal_a_error_codes_raise(code, expected):
    async def go():
        fake = FakeUpstream(events_on_end=[a_event("", code=code, message="x")])
        session = AmiVoiceSession(fake)
        await session.start()
        await session.finish()
        return [e async for e in session.events()]

    with pytest.raises(UpstreamError) as e:
        run(go())
    assert e.value.code == expected


def test_p_error_response_raises():
    async def go():
        fake = FakeUpstream(events_on_end=["p can't feed audio data to recognizer server"])
        session = AmiVoiceSession(fake)
        await session.start()
        await session.finish()
        return [e async for e in session.events()]

    with pytest.raises(UpstreamError):
        run(go())


def test_start_command_includes_default_segmenter_and_optional_profile_words():
    plain = AmiVoiceSession(FakeUpstream(), "-a-general")
    assert plain.start_command() == (
        f's LSB16K -a-general resultUpdatedInterval=1000 segmenterProperties="{DEFAULT_SEGMENTER_PROPERTIES}"'
    )
    with_words = AmiVoiceSession(FakeUpstream(), "-a-general", "中央 ちゅうおう|水色 みずいろ")
    assert with_words.start_command() == (
        's LSB16K -a-general resultUpdatedInterval=1000 '
        f'segmenterProperties="{DEFAULT_SEGMENTER_PROPERTIES}" '
        'profileWords="中央 ちゅうおう|水色 みずいろ"'
    )
    stock_vad = AmiVoiceSession(FakeUpstream(), segmenter_properties="")
    assert stock_vad.start_command() == "s LSB16K -a-general resultUpdatedInterval=1000"


def test_default_profile_words_are_valid_and_do_not_contain_stage_content():
    validate_profile_words(DEFAULT_PROFILE_WORDS)
    assert "中央 ちゅうおう" in DEFAULT_PROFILE_WORDS
    assert "丸 まる" in DEFAULT_PROFILE_WORDS
    assert "灰色 はいいろ" in DEFAULT_PROFILE_WORDS
    assert "家" not in DEFAULT_PROFILE_WORDS  # お題の内容は含めない


def test_default_segmenter_properties_are_valid():
    assert validate_segmenter_properties(DEFAULT_SEGMENTER_PROPERTIES) == "postTime=2500"


@pytest.mark.parametrize(
    "bad",
    ['中央 ちゅうおう" authorization=x', "中央 ちゅうおう\ne", "中央", "中央  ちゅうおう", "a:b あ", "a b c d"],
)
def test_profile_words_are_validated_against_command_injection(bad):
    with pytest.raises(ValueError):
        validate_profile_words(bad)
    with pytest.raises(ValueError):
        AmiVoiceSession(FakeUpstream(), profile_words=bad)


@pytest.mark.parametrize(
    "bad",
    ['postTime=1500" authorization=x', "postTime=1500\ne", "postTime", "postTime=", "=1500", "post Time=1500"],
)
def test_segmenter_properties_are_validated_against_command_injection(bad):
    with pytest.raises(ValueError):
        validate_segmenter_properties(bad)
    with pytest.raises(ValueError):
        AmiVoiceSession(FakeUpstream(), segmenter_properties=bad)
