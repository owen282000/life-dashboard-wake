"""The card is served and loaded when it is there, and not missed when it is not."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
from homeassistant.core import HomeAssistant

from custom_components.life_dashboard_wake import frontend
from custom_components.life_dashboard_wake.const import CARD_FILENAME, CARD_URL, DOMAIN

from .conftest import SetupWake, local

CARD = b"customElements.define('life-dashboard-wake-card', class extends HTMLElement {});\n"


class Urls(set[str]):
    """Stands in for the frontend's list of extra modules."""


@pytest.fixture
def frontend_loaded(hass: HomeAssistant) -> Urls:
    """Pretend the frontend is set up, which the test environment has no package for."""
    urls = Urls()
    hass.data[DATA_EXTRA_MODULE_URL] = urls
    hass.config.components.add("frontend")
    return urls


@pytest.fixture
def card(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A card file where the integration looks for it."""
    path = tmp_path / CARD_FILENAME
    path.write_bytes(CARD)
    monkeypatch.setattr(frontend, "CARD_PATH", path)
    return path


def _version() -> str:
    import json

    manifest = Path(frontend.__file__).parent / "manifest.json"
    return str(json.loads(manifest.read_text())["version"])


async def test_without_a_card_file_everything_still_works(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    frontend_loaded: Urls,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    hass_client,
) -> None:
    monkeypatch.setattr(frontend, "CARD_PATH", tmp_path / "missing" / CARD_FILENAME)
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert hass.data[DOMAIN]["card_url"] is None
    assert not frontend_loaded
    assert hass.states.get("sensor.wake_status").state == "scheduled"
    client = await hass_client()
    assert (await client.get(CARD_URL)).status == 404


async def test_the_card_is_served_and_loaded_with_a_version_in_its_url(
    hass: HomeAssistant,
    setup_wake: SetupWake,
    frontend_loaded: Urls,
    card: Path,
    hass_client,
) -> None:
    await setup_wake()
    url = hass.data[DOMAIN]["card_url"]
    assert url == f"{CARD_URL}?v={_version()}-{hashlib.sha256(CARD).hexdigest()[:8]}"
    assert frontend_loaded == {url}

    client = await hass_client()
    response = await client.get(url)
    assert response.status == 200
    assert await response.read() == CARD
    assert "javascript" in response.headers["Content-Type"]


async def test_a_changed_card_gets_another_url(
    hass: HomeAssistant, card: Path, frontend_loaded: Urls
) -> None:
    first = f"{CARD_URL}?v={_version()}-{hashlib.sha256(CARD).hexdigest()[:8]}"
    card.write_bytes(CARD + b"// changed\n")
    assert await hass.async_add_executor_job(frontend._fingerprint, card) not in first


async def test_the_card_is_served_without_the_frontend(
    hass: HomeAssistant, setup_wake: SetupWake, card: Path, hass_client
) -> None:
    await setup_wake()
    url = hass.data[DOMAIN]["card_url"]
    assert url is not None
    assert DATA_EXTRA_MODULE_URL not in hass.data
    client = await hass_client()
    assert (await client.get(url)).status == 200


async def test_a_second_wake_up_light_does_not_register_the_card_again(
    hass: HomeAssistant, setup_wake: SetupWake, frontend_loaded: Urls, card: Path
) -> None:
    await setup_wake(title="Bedroom")
    await setup_wake(title="Kids", lights={"light.kids": {}})
    assert len(frontend_loaded) == 1


async def test_without_http_there_is_no_card(
    hass: HomeAssistant, card: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # A Home Assistant without its web server, as in some test setups.
    monkeypatch.setattr(hass, "http", None)
    assert await frontend.async_register_card(hass) is None
