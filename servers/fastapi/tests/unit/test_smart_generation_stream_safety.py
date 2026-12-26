import asyncio
import threading
import time
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from llmai.shared import UserMessage

from services.configured_llm import ResolvedLLM
from utils import llm_utils
from utils.llm_calls import generate_smart_presentation as smart


class _ClosableClient:
    def __init__(self) -> None:
        self.closed = threading.Event()

    def close(self) -> None:
        self.closed.set()


class _BlockingLLMClient:
    """Mimics an llmai client whose worker thread blocks on a provider stream."""

    def __init__(self) -> None:
        self._client = _ClosableClient()
        self.worker_stopped = threading.Event()

    def generate(self, **_kwargs):
        def events():
            try:
                while not self._client.closed.is_set():
                    yield SimpleNamespace(type="content", chunk="chunk")
                    time.sleep(0.02)
            finally:
                self.worker_stopped.set()

        return events()


def test_stream_generate_events_aborts_provider_when_consumer_stops_early():
    async def scenario() -> None:
        client = _BlockingLLMClient()
        stream = llm_utils.stream_generate_events(client, model="m", messages=[])
        first = await asyncio.wait_for(stream.__anext__(), timeout=2)
        assert first.chunk == "chunk"

        await asyncio.wait_for(stream.aclose(), timeout=2)
        assert client._client.closed.is_set()
        assert client.worker_stopped.wait(timeout=2)

    asyncio.run(scenario())


def test_stream_deck_response_times_out_stalled_stream(monkeypatch):
    closed = {"value": False}

    async def stalled_stream(_client, **_kwargs):
        try:
            yield SimpleNamespace(type="content", chunk="<!-- SLIDE_START -->")
            await asyncio.sleep(30)
        finally:
            closed["value"] = True

    monkeypatch.setattr(smart, "stream_generate_events", stalled_stream)
    monkeypatch.setattr(smart, "get_generate_kwargs", lambda **kwargs: kwargs)
    monkeypatch.setattr(smart, "_stream_idle_timeout_seconds", lambda: 0.2)

    async def scenario():
        chunks = []

        async def on_chunk(chunk: str) -> None:
            chunks.append(chunk)

        with pytest.raises(HTTPException) as error:
            await smart._stream_deck_response(
                object(),
                "local-model",
                [UserMessage(content="Build a deck")],
                on_chunk,
            )
        return error.value, chunks

    error, chunks = asyncio.run(scenario())
    assert error.status_code == 504
    assert "stopped responding" in str(error.detail)
    assert chunks == ["<!-- SLIDE_START -->"]
    assert closed["value"] is True


def test_smart_generation_aborts_oversized_unfinished_slide(monkeypatch):
    attempts = 0
    retries: list[tuple[int, str]] = []

    async def fake_stream_response(_client, _model, _messages, on_chunk, **_kwargs):
        nonlocal attempts
        attempts += 1
        oversized = "<!-- SLIDE_START -->" + "x" * (
            smart.SMART_MAX_UNFINISHED_SLIDE_CHARS + 100
        )
        await on_chunk(oversized)
        return oversized, SimpleNamespace(finish_reason=None)

    async def capture_retry(index: int, error: str) -> None:
        retries.append((index, error))

    monkeypatch.setattr(
        smart,
        "resolve_configured_llm",
        lambda **_kwargs: ResolvedLLM(
            object(),
            "local-model",
            None,
            None,
            SimpleNamespace(generation=SimpleNamespace(max_output_tokens=None)),
        ),
    )
    monkeypatch.setattr(
        smart, "get_smart_reasoning_config", lambda _model, _client=None: (None, False)
    )
    monkeypatch.setattr(smart, "_stream_deck_response", fake_stream_response)

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            smart.generate_smart_presentation(
                content="Build a two-slide deck",
                n_slides=2,
                language="English",
                tone=None,
                verbosity=None,
                instructions=None,
                include_title_slide=True,
                include_table_of_contents=False,
                on_retry=capture_retry,
            )
        )

    assert error.value.status_code == 500
    assert "2 valid slides" not in str(error.value.detail)
    assert attempts == smart.SMART_GENERATION_MAX_ATTEMPTS
    assert [index for index, _ in retries] == [0] * (attempts - 1)
    assert all("without finishing" in message for _, message in retries)


def test_stream_generate_events_closes_active_provider_response():
    closed = threading.Event()

    class _ProviderClient:
        def generate(self, **_kwargs):
            stream = SimpleNamespace(response=SimpleNamespace(close=closed.set))
            yield SimpleNamespace(type="content", chunk="first")
            # Mimic a worker blocked on the provider socket read.
            closed.wait(timeout=5)
            raise RuntimeError("provider stream closed")

    async def scenario() -> None:
        client = _ProviderClient()
        stream = llm_utils.stream_generate_events(client, model="m", messages=[])
        first = await asyncio.wait_for(stream.__anext__(), timeout=2)
        assert first.chunk == "first"
        await asyncio.wait_for(stream.aclose(), timeout=3)

    asyncio.run(scenario())
    assert closed.is_set()


def test_smart_generation_retry_resolves_fresh_client_after_abort(monkeypatch):
    resolved_clients: list[_BlockingLLMClient] = []
    streamed_clients: list[_BlockingLLMClient] = []
    deck_html = (
        "<!-- PRESENTATION_TITLE: Retry deck -->"
        "<!-- SLIDE_START -->"
        '<section data-slide-type="title" data-slide-title="Cover" '
        'class="relative h-[720px] w-[1280px] overflow-hidden">'
        '<img data-image-prompt="abstract cover photo" data-image-aspect="landscape" '
        'class="h-full w-full object-cover" alt="" />'
        "<h1>Cover</h1></section>"
        "<!-- SLIDE_END -->"
    )

    def fake_resolve(**_kwargs):
        client = _BlockingLLMClient()
        resolved_clients.append(client)
        return ResolvedLLM(
            client,
            "local-model",
            None,
            None,
            SimpleNamespace(generation=SimpleNamespace(max_output_tokens=None)),
        )

    async def fake_stream_response(client, _model, _messages, on_chunk, **_kwargs):
        if client._client.closed.is_set():
            raise RuntimeError("reused a closed LLM client")
        streamed_clients.append(client)
        if len(streamed_clients) == 1:
            # Simulate the consumer aborting the provider request on timeout.
            llm_utils._abort_client_request(client)
            raise HTTPException(status_code=504, detail="idle timeout")
        await on_chunk(deck_html)
        return deck_html, SimpleNamespace(finish_reason="stop")

    monkeypatch.setattr(smart, "resolve_configured_llm", fake_resolve)
    monkeypatch.setattr(
        smart, "get_smart_reasoning_config", lambda _model, _client=None: (None, False)
    )
    monkeypatch.setattr(smart, "_stream_deck_response", fake_stream_response)

    deck = asyncio.run(
        smart.generate_smart_presentation(
            content="Build a one-slide deck",
            n_slides=1,
            language="English",
            tone=None,
            verbosity=None,
            instructions=None,
            include_title_slide=True,
            include_table_of_contents=False,
        )
    )

    assert deck["title"] == "Retry deck"
    assert len(resolved_clients) == 2
    assert streamed_clients == resolved_clients
    assert resolved_clients[0]._client.closed.is_set()
    assert not resolved_clients[1]._client.closed.is_set()


def test_smart_generation_resume_accepts_saved_local_image_urls(monkeypatch):
    saved_title_slide = (
        '<section data-slide-type="title" data-slide-title="Cover" '
        'class="relative h-[720px] w-[1280px] overflow-hidden">'
        '<img class="h-full w-full object-cover" alt="" '
        'src="http://127.0.0.1:8000/app_data/images/users/u/hero.jpg"/>'
        "</section>"
    )
    continuation = (
        "<!-- PRESENTATION_TITLE: Saved deck -->"
        "<!-- SLIDE_START -->"
        '<section data-slide-type="closing" data-slide-title="Conclusion" '
        'class="relative h-[720px] w-[1280px] overflow-hidden">'
        "Thank you</section>"
        "<!-- SLIDE_END -->"
    )

    async def fake_stream_response(_client, _model, _messages, on_chunk, **_kwargs):
        await on_chunk(continuation)
        return continuation, SimpleNamespace(finish_reason=None)

    monkeypatch.setattr(
        smart,
        "resolve_configured_llm",
        lambda **_kwargs: ResolvedLLM(
            object(),
            "local-model",
            None,
            None,
            SimpleNamespace(generation=SimpleNamespace(max_output_tokens=None)),
        ),
    )
    monkeypatch.setattr(
        smart, "get_smart_reasoning_config", lambda _model, _client=None: (None, False)
    )
    monkeypatch.setattr(smart, "_stream_deck_response", fake_stream_response)

    deck = asyncio.run(
        smart.generate_smart_presentation(
            content="Continue the deck",
            n_slides=2,
            language="English",
            tone=None,
            verbosity=None,
            instructions=None,
            include_title_slide=True,
            include_table_of_contents=False,
            existing_slides=[{"html": saved_title_slide}],
            existing_title="Saved deck",
        )
    )

    assert deck["title"] == "Saved deck"
    assert [slide["title"] for slide in deck["slides"]] == ["Cover", "Conclusion"]
    assert 'src="/app_data/images/users/u/hero.jpg"' in deck["slides"][0]["html"]
