"""Diagnostics carry the settings, the schedule and what the wake-up light is doing."""

from __future__ import annotations

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.components.diagnostics import (
    get_diagnostics_for_config_entry,
)

from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import LEFT, RIGHT, SetupWake


# Frozen before the access token of the client is made, so the token is never issued
# after the moment the test runs at.
@pytest.mark.freeze_time("2026-12-03 17:00:00+00:00")
async def test_diagnostics(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, hass_client
) -> None:
    # Before any client exists: the diagnostics views cannot register on a frozen router.
    assert await async_setup_component(hass, "diagnostics", {})
    entry = await setup_wake()
    await hass.services.async_call(
        DOMAIN, "set_exception", {"date": "2026-12-04", "shift_minutes": -30}, blocking=True
    )
    await hass.services.async_call(DOMAIN, "start", {}, blocking=True)
    await hass.async_block_till_done()

    diagnostics = await get_diagnostics_for_config_entry(hass, hass_client, entry)
    assert diagnostics["entry"] == {
        "title": "Wake",
        "data": {"lights": [LEFT, RIGHT]},
        "options": {},
    }
    # The card ships in the integration, so its URL carries the version and a hash.
    assert diagnostics["card_url"].startswith("/life_dashboard_wake/life-dashboard-wake-card.js?v=")
    assert diagnostics["status"] == "ramping"
    assert diagnostics["status_attributes"]["step"] == 1
    assert diagnostics["schedule"]["exceptions"] == {"2026-12-04": {"shift_minutes": -30}}
    assert diagnostics["next"]["wake"] == "2026-12-04T05:30:00+00:00"
    assert diagnostics["today"]["source"] == "schedule"
    assert diagnostics["planned"] == {
        "start": "2026-12-04T05:30:00+00:00",
        "wake": "2026-12-04T05:30:00+00:00",
        "reason": "shifted",
    }
    assert diagnostics["run"]["phase"] == "ramping"
    assert diagnostics["run"]["reason"] == "service"
    assert diagnostics["ramp"] == {
        "steps": [[5, 2200], [15, 2200], [30, 2500], [50, 2800], [70, 3000]],
        "interval": 120.0,
        "transition": 10.0,
        "lead_seconds": 0.0,
    }
    assert diagnostics["presence_ok"] is True
    assert diagnostics["time_zone"] == "Europe/Amsterdam"
