"""Google sometimes shows its Flights home page in place of an itinerary. No browser here."""

import asyncio

import pytest

from lodestar_fares.browser import HOME_MARKER, LABEL_SELECTOR, BookingBrowser, BookingPageError

TFS = "A" * 20
LABEL = "Continue to book with Southwest, Basic for 353 US dollars"


class FakePage:
    def __init__(self, kind: str) -> None:
        self.kind = kind

    async def goto(self, *_args, **_kwargs) -> None: ...

    async def wait_for_timeout(self, _ms: int) -> None: ...

    async def wait_for_selector(self, selector: str, **_kwargs) -> None:
        assert LABEL_SELECTOR in selector and HOME_MARKER in selector
        if self.kind == "slow":
            raise TimeoutError

    async def eval_on_selector_all(self, *_args) -> list[str]:
        return [LABEL] if self.kind == "sellers" else []

    async def inner_text(self, _selector: str) -> str:
        return "Book with Southwest\nAirline\nBasic\n$353"


class FakeBrowser:
    def __init__(self, kinds: list[str]) -> None:
        self.kinds, self.loads, self.closed = kinds, 0, 0

    async def new_context(self, **_kwargs):
        return self

    async def new_page(self) -> FakePage:
        self.loads += 1
        return FakePage(self.kinds[self.loads - 1])

    async def close(self) -> None:
        self.closed += 1


def read(monkeypatch, kinds: list[str]):
    fake = FakeBrowser(kinds)
    reader = BookingBrowser()

    async def ensure():
        return fake

    monkeypatch.setattr(reader, "_ensure", ensure)
    try:
        return asyncio.run(reader.read(TFS)), fake
    except BookingPageError as exc:
        return exc, fake


def test_a_good_page_is_loaded_once(monkeypatch) -> None:
    result, fake = read(monkeypatch, ["sellers"])
    assert [s.name for s in result.sellers] == ["Southwest"]
    assert (fake.loads, fake.closed) == (1, 1)


def test_the_home_page_is_tried_once_more(monkeypatch) -> None:
    result, fake = read(monkeypatch, ["home", "sellers"])
    assert [s.name for s in result.sellers] == ["Southwest"]
    assert (fake.loads, fake.closed) == (2, 2)


def test_gives_up_after_the_second_home_page(monkeypatch) -> None:
    result, fake = read(monkeypatch, ["home", "home"])
    assert isinstance(result, BookingPageError)
    assert (fake.loads, fake.closed) == (2, 2)


def test_a_page_that_never_loads_is_not_tried_again(monkeypatch) -> None:
    result, fake = read(monkeypatch, ["slow"])
    assert isinstance(result, BookingPageError)
    assert (fake.loads, fake.closed) == (1, 1)
