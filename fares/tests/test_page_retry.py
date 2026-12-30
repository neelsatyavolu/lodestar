"""Google sometimes answers with a page that has no flights on it. No network here."""

import pytest
from fli.search import SearchFlights
from fli.search.exceptions import SearchConnectionError, SearchParseError

from lodestar_fares import search
from lodestar_fares.search import PAGE_TRIES, RetryingSearch


@pytest.fixture
def pages(monkeypatch):
    """Queues what each page load gives back, and counts the loads."""
    answers: list = []
    loads: list = []

    def fetch(self, filters, **kwargs):
        loads.append(kwargs)
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(SearchFlights, "_fetch_flights", fetch)
    monkeypatch.setattr(search.time, "sleep", lambda _: None)
    return answers, loads


def fetch(first_page: bool):
    return RetryingSearch()._fetch_flights(None, currency=None, language=None, country=None, capture_session=first_page)


@pytest.mark.parametrize("bad", [None, [], SearchParseError("no flights array")])
def test_loads_an_empty_page_again(pages, bad) -> None:
    answers, loads = pages
    answers.extend([bad, ["flight"]])
    assert fetch(first_page=True) == ["flight"]
    assert len(loads) == 2


def test_a_good_page_is_loaded_once(pages) -> None:
    answers, loads = pages
    answers.append(["flight"])
    assert fetch(first_page=True) == ["flight"]
    assert len(loads) == 1


def test_a_return_page_that_stays_bad_is_skipped(pages) -> None:
    answers, loads = pages
    answers.extend([SearchParseError("bad")] * PAGE_TRIES)
    assert fetch(first_page=False) is None
    assert len(loads) == PAGE_TRIES


def test_a_first_page_that_stays_bad_is_an_error(pages) -> None:
    answers, _ = pages
    answers.extend([SearchParseError("bad")] * PAGE_TRIES)
    with pytest.raises(SearchParseError):
        fetch(first_page=True)


def test_a_route_with_no_flights_is_not_an_error(pages) -> None:
    answers, _ = pages
    answers.extend([None] * PAGE_TRIES)
    assert fetch(first_page=True) is None


def test_other_failures_are_not_retried_here(pages) -> None:
    answers, loads = pages
    answers.append(SearchConnectionError("offline"))
    with pytest.raises(SearchConnectionError):
        fetch(first_page=False)
    assert len(loads) == 1
