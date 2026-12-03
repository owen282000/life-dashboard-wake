"""Skipping the next wake-up with one tap, and taking that back."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError

from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import LightCalls, MoveTo, Restart, SetupWake, local

NEXT = "sensor.wake_next"
SWITCH = "switch.wake_skip_next"
# Thursday evening; the next wake-up is Friday at 07:00.
EVENING = local("2026-12-03 18:00:00")
FRIDAY = {"date": "2026-12-04", "wake": "2026-12-04T06:00:00+00:00"}


def state(hass: HomeAssistant, entity_id: str) -> str:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.state


def attribute(hass: HomeAssistant, name: str) -> Any:
    found = hass.states.get(NEXT)
    assert found is not None
    return found.attributes[name]


async def respond(hass: HomeAssistant, service: str, **data: Any) -> Any:
    response = await hass.services.async_call(
        DOMAIN, service, data, blocking=True, return_response=True
    )
    await hass.async_block_till_done()
    return response


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


async def switch(hass: HomeAssistant, service: str) -> None:
    await hass.services.async_call("switch", service, {"entity_id": SWITCH}, blocking=True)
    await hass.async_block_till_done()


async def test_skip_next_skips_the_next_wake_up_once(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    assert state(hass, SWITCH) == "off"
    assert attribute(hass, "skipped_next") is None

    assert await respond(hass, "skip_next") == {"skipped": True, **FRIDAY}
    assert state(hass, SWITCH) == "on"
    assert attribute(hass, "skipped_next") == FRIDAY
    # Friday is skipped, so the next is Monday.
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    assert attribute(hass, "exceptions") == [
        {"date": "2026-12-04", "skip": True, "effective": None}
    ]

    # A second tap does not skip Monday as well.
    assert await respond(hass, "skip_next") == {"skipped": True, **FRIDAY}
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"

    assert await respond(hass, "unskip_next") == {"unskipped": True}
    assert state(hass, SWITCH) == "off"
    assert attribute(hass, "skipped_next") is None
    assert attribute(hass, "exceptions") == []
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert await respond(hass, "unskip_next") == {"unskipped": False}


async def test_the_switch_skips_and_takes_it_back(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await switch(hass, "turn_on")
    assert state(hass, SWITCH) == "on"
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    await switch(hass, "turn_off")
    assert state(hass, SWITCH) == "off"
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"


async def test_the_switch_says_so_when_nothing_is_coming(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True
    )
    with pytest.raises(ServiceValidationError) as raised:
        await switch(hass, "turn_on")
    assert raised.value.translation_key == "nothing_to_skip"
    assert state(hass, SWITCH) == "off"
    assert await respond(hass, "skip_next") == {"skipped": False}


async def test_taking_it_back_restores_the_exception_that_was_there(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", time="06:15:00")
    assert await respond(hass, "skip_next") == {
        "skipped": True,
        "date": "2026-12-04",
        "wake": "2026-12-04T05:15:00+00:00",
    }
    await switch(hass, "turn_off")
    assert attribute(hass, "exceptions") == [
        {"date": "2026-12-04", "time": "06:15", "effective": "06:15"}
    ]
    assert state(hass, NEXT) == "2026-12-04T05:15:00+00:00"


async def test_another_exception_on_that_date_ends_the_skip(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await call(hass, "skip_next")
    await call(hass, "clear_exception", date="2026-12-04")
    assert state(hass, SWITCH) == "off"
    assert await respond(hass, "unskip_next") == {"unskipped": False}

    await call(hass, "skip_next")
    await call(hass, "set_exception", date="2026-12-04", shift_minutes=30)
    assert state(hass, SWITCH) == "off"
    # Nothing is put back over the shift.
    await switch(hass, "turn_off")
    assert attribute(hass, "exceptions")[0]["shift_minutes"] == 30


async def test_the_skip_ends_when_its_moment_has_passed(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await call(hass, "skip_next")
    await move_to(local("2026-12-04 06:59:00"))
    assert state(hass, SWITCH) == "on"
    await move_to(local("2026-12-04 07:00:00"))
    assert state(hass, SWITCH) == "off"
    assert not light_calls["on"]
    # The skip itself stays for the day, as any exception does.
    assert attribute(hass, "exceptions")[0]["skip"] is True
    assert await respond(hass, "unskip_next") == {"unskipped": False}
    assert attribute(hass, "exceptions")[0]["skip"] is True


async def test_a_vacation_over_the_skipped_date_keeps_it_without_a_time(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await call(hass, "skip_next")
    await call(hass, "set_vacation", start="2026-12-04", end="2026-12-05")
    assert attribute(hass, "skipped_next") == {"date": "2026-12-04", "wake": None}
    await call(hass, "clear_vacation")
    assert attribute(hass, "skipped_next") == FRIDAY


async def test_during_a_wake_up_it_skips_the_one_after(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await move_to(local("2026-12-04 07:01:00"))
    assert state(hass, "sensor.wake_status") == "ramping"
    assert await respond(hass, "skip_next") == {
        "skipped": True,
        "date": "2026-12-07",
        "wake": "2026-12-07T06:00:00+00:00",
    }
    # The wake-up that is going goes on.
    assert state(hass, "sensor.wake_status") == "ramping"


async def test_the_skip_survives_a_restart(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, restart: Restart
) -> None:
    freezer.move_to(EVENING)
    entry = await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", time="06:15:00")
    await call(hass, "skip_next")
    await restart(entry, local("2026-12-03 22:00:00"))
    assert state(hass, SWITCH) == "on"
    await switch(hass, "turn_off")
    assert attribute(hass, "exceptions")[0]["time"] == "06:15"


async def test_a_damaged_skip_is_forgotten(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, storage: dict[str, Any]
) -> None:
    freezer.move_to(EVENING)
    entry = await setup_wake()
    await hass.config_entries.async_unload(entry.entry_id)
    key = f"{DOMAIN}.{entry.entry_id}"
    storage[key]["data"]["skip_next"] = {"date": "not a date"}
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert state(hass, SWITCH) == "off"
    assert entry.runtime_data.diagnostics()["skip_next"] is None


async def test_two_wake_up_lights_answer_each(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    bedroom = await setup_wake(title="Bedroom")
    await setup_wake(title="Kids", lights={"light.kids": {}})
    response = await respond(hass, "skip_next", entity_id=["switch.bedroom", "switch.kids"])
    assert response["skipped"] is True
    assert response["entries"][bedroom.entry_id] == {"skipped": True, **FRIDAY}
    assert state(hass, "switch.kids_skip_next") == "on"
