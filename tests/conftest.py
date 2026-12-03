"""Fixtures for the Life Dashboard Wake tests.

Every test runs in Europe/Amsterdam with a fixed clock, so wake times, midnight and the
change of the clocks are exact. `setup_wake` adds a wake-up light with two night lamps,
`light_calls` holds every light command it sends, and `move_to` moves the clock and
lets the timers that are due fire.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant, ServiceCall
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
)

from custom_components.life_dashboard_wake.const import CONF_LIGHTS, DOMAIN

AMSTERDAM = ZoneInfo("Europe/Amsterdam")

LEFT = "light.night_lamp_left"
RIGHT = "light.night_lamp_right"

COLOR_TEMP_LIGHT = {
    "supported_color_modes": ["color_temp"],
    "min_color_temp_kelvin": 2000,
    "max_color_temp_kelvin": 6500,
}

LightCalls = dict[str, list[ServiceCall]]
SetupWake = Callable[..., Awaitable[MockConfigEntry]]
MoveTo = Callable[[datetime], Awaitable[None]]
Restart = Callable[[MockConfigEntry, datetime], Awaitable[None]]


def local(value: str) -> datetime:
    """A moment on the Amsterdam wall clock."""
    return datetime.fromisoformat(value).replace(tzinfo=AMSTERDAM)


def sent(call: ServiceCall) -> dict[str, Any]:
    """What a light command carried."""
    return dict(call.data)


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: None) -> None:
    """Enable loading custom integrations in every test."""


@pytest.fixture(autouse=True)
def storage(hass_storage: dict[str, Any]) -> dict[str, Any]:
    """Keep .storage in memory, so a reload reads what the unload wrote."""
    return hass_storage


@pytest.fixture(autouse=True)
async def amsterdam(hass: HomeAssistant) -> None:
    """Run Home Assistant in Amsterdam time."""
    await hass.config.async_set_time_zone("Europe/Amsterdam")


@pytest.fixture
def light_calls(hass: HomeAssistant) -> LightCalls:
    """Catch light.turn_on and light.turn_off."""
    return {
        "on": async_mock_service(hass, "light", "turn_on"),
        "off": async_mock_service(hass, "light", "turn_off"),
    }


@pytest.fixture
def move_to(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> MoveTo:
    """Move the clock to a moment and let the timers that are due fire."""

    async def _move_to(moment: datetime) -> None:
        freezer.move_to(moment)
        # Twice: a timer that was set again by one that fired, and is due as well.
        for _ in range(2):
            async_fire_time_changed(hass)
            await hass.async_block_till_done()

    return _move_to


@pytest.fixture
def setup_wake(hass: HomeAssistant, light_calls: LightCalls) -> SetupWake:
    """Add a wake-up light, by default with two night lamps, and load it."""

    async def _setup(
        *,
        options: dict[str, Any] | None = None,
        data: dict[str, Any] | None = None,
        title: str = "Wake",
        lights: dict[str, dict[str, Any]] | None = None,
    ) -> MockConfigEntry:
        if lights is None:
            lights = {LEFT: COLOR_TEMP_LIGHT, RIGHT: COLOR_TEMP_LIGHT}
        for entity_id, attributes in lights.items():
            hass.states.async_set(entity_id, "off", attributes)
        entry = MockConfigEntry(
            domain=DOMAIN,
            title=title,
            data={CONF_LIGHTS: list(lights), **(data or {})},
            options=options or {},
        )
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        return entry

    return _setup


@pytest.fixture
def restart(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> Restart:
    """Unload a wake-up light and load it again at a later moment, as a restart does."""

    async def _restart(entry: MockConfigEntry, moment: datetime) -> None:
        assert await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
        freezer.move_to(moment)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    return _restart
