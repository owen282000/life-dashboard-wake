"""What the card counts on: how it finds the entities, what it reads and what it sends.

This is the contract of 0.2.0 between the integration and the card, written down as
tests: the attributes, the sources, the services with their answers and the events.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.life_dashboard_wake.const import (
    CONF_AUTO_OFF,
    CONF_RAMP_TIMING,
    DOMAIN,
    EVENTS,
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
        ("switch", "skip_next"),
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
    assert found["vacations"] == []
    assert found["presence_ok"] is True
    assert found["ramp_minutes"] == 8
    # Done at the wake time: the ramp starts its own length before it.
    assert found["ramp_lead_minutes"] == 8
    # The lights stay on.
    assert found["hold_minutes"] == 0
    assert len(found["ramp_steps"]) == 5
    assert set(found["ramp_steps"][0]) == {"brightness", "kelvin", "hs_color"}
    assert found["ramp_steps"][0]["hs_color"] is None
    assert found["sunrise_color"] is False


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
        {"date": "2026-12-04", "shift_minutes": -120, "effective": "05:00"},
        {"date": "2026-12-07", "skip": True, "effective": None},
        {"date": "2026-12-08", "time": "06:15", "effective": "06:15"},
    ]
    # A shift is set as given, not added to the one that was there.
    await call("set_exception", date="2026-12-04", shift_minutes=30)
    assert attributes(hass, NEXT)["exceptions"][0] == {
        "date": "2026-12-04",
        "shift_minutes": 30,
        "effective": "07:30",
    }
    await call("clear_exception", date="2026-12-04")
    await call("clear_exception", date="2026-12-07")
    await call("clear_exception", date="2026-12-08")
    assert attributes(hass, NEXT)["exceptions"] == []

    await call("set_vacation", start="2026-12-09", end="2026-12-23")
    assert attributes(hass, NEXT)["vacations"] == [{"start": "2026-12-09", "end": "2026-12-23"}]
    await call("clear_vacation")
    assert attributes(hass, NEXT)["vacations"] == []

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
    # The exceptions carry the shift as given, and the time it comes to: Friday 00:00.
    assert attributes(hass, NEXT)["exceptions"] == [
        {"date": "2026-12-04", "shift_minutes": -500, "effective": "00:00"}
    ]
    assert hass.states.get(NEXT).state == "2026-12-03T23:00:00+00:00"
    assert attributes(hass, NEXT)["shift_minutes"] == -420


# The contract of 0.2.0 with the card, as one list per place the card reads.
NEXT_ATTRIBUTES = {
    "ramp_start",
    "reason",
    "shift_minutes",
    "source",
    "presence_ok",
    "ramp_minutes",
    "ramp_lead_minutes",
    "hold_minutes",
    "ramp_steps",
    "exceptions",
    "vacations",
    "dry_run",
    "control_lights",
    "skipped_next",
    "sunrise_color",
}
STATUS_ATTRIBUTES = {
    "step",
    "step_count",
    "brightness",
    "kelvin",
    "ramp_start",
    "ramp_end",
    "ends_at",
    "wake_time",
    "reason",
    "dry_run",
    "unavailable_lights",
}
SOURCES = {
    "schedule",
    "exception",
    "shift",
    "once",
    "off",
    "vacation",
    "away",
    "calendar",
    "phone",
}
EVENT_DATA = {"device_id", "entry_id", "name", "dry_run"}


async def test_the_contract_of_the_sensors(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert set(attributes(hass, NEXT)) >= NEXT_ATTRIBUTES
    assert set(attributes(hass, STATUS)) >= STATUS_ATTRIBUTES
    assert attributes(hass, STATUS)["unavailable_lights"] == []
    assert attributes(hass, STATUS)["dry_run"] is False
    assert attributes(hass, NEXT)["source"] in SOURCES
    assert attributes(hass, "sensor.wake_today")["source"] in SOURCES

    async def call(service: str, **data: Any) -> None:
        await hass.services.async_call(DOMAIN, service, data, blocking=True)
        await hass.async_block_till_done()

    # One of skip, time and shift_minutes, with the time it comes to; a time on a day
    # that is off is a one-off wake-up.
    await call("set_exception", date="2026-12-05", end_date="2026-12-06", time="09:00:00")
    await call("set_vacation", start="2026-12-21", end="2026-12-24")
    await call("set_vacation", start="2026-12-23", end="2026-12-27")
    await call("set_vacation", start="2027-01-10", end="2027-01-11")
    found = attributes(hass, NEXT)
    assert found["exceptions"] == [
        {"date": "2026-12-05", "time": "09:00", "effective": "09:00"},
        {"date": "2026-12-06", "time": "09:00", "effective": "09:00"},
    ]
    assert found["vacations"] == [
        {"start": "2026-12-21", "end": "2026-12-27"},
        {"start": "2027-01-10", "end": "2027-01-11"},
    ]
    response = await hass.services.async_call(
        DOMAIN, "get_schedule", {"days": 3}, blocking=True, return_response=True
    )
    assert response is not None
    assert [day["source"] for day in response["days"]] == ["schedule", "schedule", "once"]
    for day in response["days"]:
        assert (
            {"date", "wake", "ramp_start", "source"}
            <= set(day)
            <= {
                "date",
                "wake",
                "ramp_start",
                "source",
                "skipped_reason",
            }
        )
    await call("clear_exception", date="2026-12-05", end_date="2026-12-06")
    await call("clear_vacation", start="2026-12-22")
    assert attributes(hass, NEXT)["vacations"] == [{"start": "2027-01-10", "end": "2027-01-11"}]


async def test_the_contract_of_the_services_and_events(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    device = dr.async_get(hass).async_get_device(identifiers={(DOMAIN, entry.entry_id)})
    assert device is not None
    events: list[Any] = []

    @callback
    def capture(event: Any) -> None:
        events.append(event)

    for event_type in EVENTS:
        hass.bus.async_listen(event_type, capture)

    async def respond(service: str, **data: Any) -> Any:
        return await hass.services.async_call(
            DOMAIN, service, {"device_id": device.id, **data}, blocking=True, return_response=True
        )

    assert await respond("start", duration=4, auto_off=5) == {"started": True}
    assert await respond("snooze", duration=5) == {"snoozed": True}
    assert await respond("stop") == {"stopped": True}
    assert (await respond("get_schedule", days=31))["days"][30]["date"] == "2027-01-02"
    await hass.async_block_till_done()
    assert [event.event_type for event in events] == [
        "life_dashboard_wake_started",
        "life_dashboard_wake_step",
        "life_dashboard_wake_snoozed",
        "life_dashboard_wake_stopped",
    ]
    for event in events:
        assert set(event.data) >= EVENT_DATA
        assert event.data["device_id"] == device.id
    assert set(events[1].data) >= {"step", "step_count", "brightness", "kelvin", "progress"}
    assert "reason" in events[3].data
