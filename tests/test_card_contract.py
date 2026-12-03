"""What the card counts on: how it finds the entities, what it reads and what it sends."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.life_dashboard_wake.const import (
    CONF_AUTO_OFF,
    CONF_RAMP_TIMING,
    DOMAIN,
    TIMING_FINISH,
    WEEKDAYS,
)

from .conftest import MoveTo, SetupWake, local

NEXT = "sensor.wake_next"
STATUS = "sensor.wake_status"


def attributes(hass: HomeAssistant, entity_id: str) -> dict[str, Any]:
    found = hass.states.get(entity_id)
    assert found is not None
    return dict(found.attributes)


async def test_the_entities_are_found_by_device_and_translation_key(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    device = dr.async_get(hass).async_get_device(identifiers={(DOMAIN, entry.entry_id)})
    assert device is not None
    entries = er.async_entries_for_device(er.async_get(hass), device.id)
    assert {item.platform for item in entries} == {DOMAIN}
    keys = {(item.domain, item.translation_key) for item in entries}
    assert keys == {
        *(("time", day) for day in WEEKDAYS),
        *(("switch", day) for day in WEEKDAYS),
        # The master switch is the one switch that is not a day.
        ("switch", "enabled"),
        ("sensor", "next"),
        ("sensor", "today"),
        ("sensor", "status"),
    }


async def test_the_attributes_are_there_without_a_next_wake_up(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake(options={CONF_RAMP_TIMING: TIMING_FINISH, CONF_AUTO_OFF: 0})
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True
    )
    await hass.async_block_till_done()
    assert hass.states.get(NEXT).state == "unknown"
    found = attributes(hass, NEXT)
    assert found["ramp_start"] is None
    assert found["exceptions"] == []
    assert found["vacation"] is None
    assert found["presence_ok"] is True
    assert found["ramp_minutes"] == 8
    # Done at the wake time: the ramp starts its own length before it.
    assert found["ramp_lead_minutes"] == 8
    # The lights stay on.
    assert found["hold_minutes"] == 0
    assert len(found["ramp_steps"]) == 5
    assert set(found["ramp_steps"][0]) == {"brightness", "kelvin"}


async def test_the_services_take_the_device_in_their_data(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake(title="Wake")
    await setup_wake(title="Kids", lights={"light.kids": {}})
    device = dr.async_get(hass).async_get_device(identifiers={(DOMAIN, entry.entry_id)})
    assert device is not None

    async def call(service: str, **data: Any) -> None:
        await hass.services.async_call(
            DOMAIN, service, {"device_id": device.id, **data}, blocking=True
        )
        await hass.async_block_till_done()

    await call("set_exception", date="2026-12-04", shift_minutes=-120)
    await call("set_exception", date="2026-12-07", skip=True)
    await call("set_exception", date="2026-12-08", time="06:15:00")
    assert attributes(hass, NEXT)["exceptions"] == [
        {"date": "2026-12-04", "shift_minutes": -120},
        {"date": "2026-12-07", "skip": True},
        {"date": "2026-12-08", "time": "06:15"},
    ]
    # A shift is set as given, not added to the one that was there.
    await call("set_exception", date="2026-12-04", shift_minutes=30)
    assert attributes(hass, NEXT)["exceptions"][0] == {"date": "2026-12-04", "shift_minutes": 30}
    await call("clear_exception", date="2026-12-04")
    await call("clear_exception", date="2026-12-07")
    await call("clear_exception", date="2026-12-08")
    assert attributes(hass, NEXT)["exceptions"] == []

    await call("set_vacation", start="2026-12-09", end="2026-12-23")
    assert attributes(hass, NEXT)["vacation"] == {"start": "2026-12-09", "end": "2026-12-23"}
    await call("clear_vacation")
    assert attributes(hass, NEXT)["vacation"] is None

    await call("start")
    assert hass.states.get(STATUS).state == "ramping"
    found = attributes(hass, STATUS)
    assert found["ramp_start"] == "2026-12-03T17:00:00+00:00"
    assert found["ramp_end"] == "2026-12-03T17:08:00+00:00"
    assert found["ends_at"] == "2026-12-03T17:48:00+00:00"
    assert found["step"] == 1
    assert found["step_count"] == 5

    await call("snooze")
    assert hass.states.get(STATUS).state == "snoozed"
    found = attributes(hass, STATUS)
    assert found["ends_at"] == "2026-12-03T17:09:00+00:00"
    assert found["ramp_start"] is not None
    assert found["ramp_end"] is not None
    assert found["step_count"] == 5

    await call("stop")
    assert hass.states.get(STATUS).state == "scheduled"
    # The other wake-up light was never touched.
    assert hass.states.get("sensor.kids_status").state == "scheduled"
    assert attributes(hass, "sensor.kids_next")["exceptions"] == []


async def test_a_day_that_is_off_only_goes_with_a_time_of_its_own(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    # Friday evening; Saturday and Sunday are off.
    freezer.move_to(local("2026-12-04 18:00:00"))
    await setup_wake()

    async def call(service: str, **data: Any) -> None:
        await hass.services.async_call(DOMAIN, service, data, blocking=True)
        await hass.async_block_till_done()

    await call("set_exception", date="2026-12-05", shift_minutes=60)
    assert hass.states.get(NEXT).state == "2026-12-07T06:00:00+00:00"
    await call("set_exception", date="2026-12-05", skip=True)
    assert hass.states.get(NEXT).state == "2026-12-07T06:00:00+00:00"
    await call("set_exception", date="2026-12-05", time="09:00:00")
    assert hass.states.get(NEXT).state == "2026-12-05T08:00:00+00:00"
    assert attributes(hass, NEXT)["reason"] == "shifted"


async def test_a_shift_that_would_leave_the_day_stops_at_its_edge(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await hass.services.async_call(
        DOMAIN, "set_exception", {"date": "2026-12-04", "shift_minutes": -500}, blocking=True
    )
    await hass.async_block_till_done()
    # The exceptions carry the shift as given; the card stops it at midnight as the
    # integration does, so both show Friday at 00:00.
    assert attributes(hass, NEXT)["exceptions"] == [{"date": "2026-12-04", "shift_minutes": -500}]
    assert hass.states.get(NEXT).state == "2026-12-03T23:00:00+00:00"
    assert attributes(hass, NEXT)["shift_minutes"] == -420
