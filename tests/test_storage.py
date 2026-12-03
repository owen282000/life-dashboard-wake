"""What .storage holds survives an update and a damaged file."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant

from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import LEFT, LightCalls, SetupWake, local

BEFORE = local("2026-12-03 18:00:00")


def _key(entry_id: str) -> str:
    return f"{DOMAIN}.{entry_id}"


async def test_one_vacation_of_the_first_version_becomes_a_list(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, storage: dict[str, Any]
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    storage[_key(entry.entry_id)] = {
        "version": 1,
        "minor_version": 1,
        "key": _key(entry.entry_id),
        "data": {
            "schedule": {
                "enabled": True,
                "days": {"4": {"time": "06:30:00", "enabled": True}},
                "exceptions": {},
                "vacation": {"start": "2026-12-09", "end": "2026-12-23"},
            },
            "planned": None,
            "done": None,
            "run": None,
        },
    }
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    found = hass.states.get("sensor.wake_next")
    assert found.state == "2026-12-04T05:30:00+00:00"
    assert found.attributes["vacations"] == [{"start": "2026-12-09", "end": "2026-12-23"}]
    stored = storage[_key(entry.entry_id)]
    assert stored["minor_version"] == 2
    assert "vacation" not in stored["data"]["schedule"]


async def test_a_store_of_a_newer_version_is_not_read(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, storage: dict[str, Any]
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    storage[_key(entry.entry_id)] = {
        "version": 2,
        "minor_version": 1,
        "key": _key(entry.entry_id),
        "data": {"schedule": {}},
    }
    # Better no wake-up light than one that overwrites what a newer version stored.
    assert not await hass.config_entries.async_setup(entry.entry_id)


@pytest.mark.parametrize(
    "data",
    [
        "nonsense",
        {"schedule": "nonsense", "planned": [], "done": "someday", "run": "nonsense"},
        {
            "done": 5,
            "skipped": {"date": "later", "reason": "away"},
            "run": {
                "wake": "2026-12-03T06:00:00+00:00",
                "started": "2026-12-03T06:00:00+00:00",
                "ramp_start": "2026-12-03T06:00:00+00:00",
                "interval": "fast",
            },
        },
    ],
)
async def test_a_damaged_store_starts_from_the_defaults(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    storage: dict[str, Any],
    data: Any,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    storage[_key(entry.entry_id)] = {
        "version": 1,
        "minor_version": 2,
        "key": _key(entry.entry_id),
        "data": data,
    }
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.wake_status").state == "scheduled"
    assert hass.states.get("sensor.wake_next").state == "2026-12-04T06:00:00+00:00"
    assert not light_calls["on"]


async def test_a_run_for_this_time_only_survives_a_restart(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    hass.states.async_set("light.desk", "off")
    await hass.services.async_call(
        DOMAIN, "start", {"lights": ["light.desk"], "auto_off": 5, "duration": 4}, blocking=True
    )
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    freezer.move_to(local("2026-12-03 18:03:00"))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    found = hass.states.get("sensor.wake_status").attributes
    assert found["step"] == 4
    assert found["ends_at"] == "2026-12-03T17:09:00+00:00"
    assert dict(light_calls["on"][-1].data)["entity_id"] == ["light.desk"]
    assert LEFT not in dict(light_calls["on"][-1].data)["entity_id"]
