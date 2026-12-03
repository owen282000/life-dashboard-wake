"""Which wake-up light a service call is meant for."""

from __future__ import annotations

from typing import Any

import pytest
import voluptuous as vol
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr

from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import SetupWake, local

SERVICES = (
    "start",
    "stop",
    "snooze",
    "set_exception",
    "clear_exception",
    "set_vacation",
    "clear_vacation",
    "get_schedule",
    "skip_next",
    "unskip_next",
    "get_settings",
    "configure",
)


def status(hass: HomeAssistant, name: str) -> str:
    found = hass.states.get(f"sensor.{name}_status")
    assert found is not None
    return found.state


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


async def test_all_services_are_registered(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert set(hass.services.async_services_for_domain(DOMAIN)) == set(SERVICES)


async def test_one_wake_up_light_needs_no_target(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "start")
    assert status(hass, "wake") == "ramping"


async def test_two_wake_up_lights_need_a_choice(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    bedroom = await setup_wake(title="Bedroom")
    kids = await setup_wake(title="Kids", lights={"light.kids": {}})
    assert hass.states.get("switch.bedroom") is not None
    assert hass.states.get("time.kids_monday") is not None

    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start")
    assert raised.value.translation_key == "choose_a_wake"

    # By config entry.
    await call(hass, "start", config_entry=kids.entry_id)
    assert status(hass, "kids") == "ramping"
    assert status(hass, "bedroom") == "scheduled"
    await call(hass, "stop", config_entry=kids.entry_id)

    # By one of its entities.
    await call(hass, "start", entity_id="sensor.bedroom_status")
    assert status(hass, "bedroom") == "ramping"
    assert status(hass, "kids") == "scheduled"
    await call(hass, "stop", entity_id="switch.bedroom")
    assert status(hass, "bedroom") == "scheduled"

    # By its device.
    device = dr.async_get(hass).async_get_device(identifiers={(DOMAIN, kids.entry_id)})
    assert device is not None
    await call(hass, "set_exception", device_id=device.id, date="2026-12-04", skip=True)
    assert hass.states.get("sensor.kids_next").attributes["exceptions"] == [
        {"date": "2026-12-04", "skip": True, "effective": None}
    ]
    assert hass.states.get("sensor.bedroom_next").attributes["exceptions"] == []

    # Both at once.
    await call(hass, "start", entity_id=["switch.bedroom", "switch.kids"])
    assert status(hass, "bedroom") == "ramping"
    assert status(hass, "kids") == "ramping"
    assert bedroom.entry_id != kids.entry_id


async def test_a_target_that_is_no_wake_up_light_is_refused(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start", config_entry="nothing")
    assert raised.value.translation_key == "wake_not_loaded"
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start", entity_id="light.night_lamp_left")
    assert raised.value.translation_key == "wake_not_loaded"
    assert status(hass, "wake") == "scheduled"


async def test_a_wake_up_light_that_is_unloaded_is_refused(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "stop")
    assert raised.value.translation_key == "wake_not_loaded"


async def test_removing_a_wake_up_light_removes_what_it_stored(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, storage: dict[str, Any]
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    key = f"{DOMAIN}.{entry.entry_id}"
    assert storage[key]["data"]["schedule"]["days"]["0"] == {"time": "07:00:00", "enabled": True}
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert key not in storage


async def respond(hass: HomeAssistant, service: str, **data: Any) -> Any:
    response = await hass.services.async_call(
        DOMAIN, service, data, blocking=True, return_response=True
    )
    await hass.async_block_till_done()
    return response


async def test_start_stop_and_snooze_answer(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert await respond(hass, "stop") == {"stopped": False}
    assert await respond(hass, "snooze") == {"snoozed": False}
    assert await respond(hass, "start") == {"started": True}
    assert await respond(hass, "start") == {"started": False, "reason": "already_running"}
    assert await respond(hass, "snooze", duration=3) == {"snoozed": True}
    found = hass.states.get("sensor.wake_status")
    assert found.attributes["ends_at"] == "2026-12-03T17:03:00+00:00"
    assert await respond(hass, "snooze") == {"snoozed": False}
    assert await respond(hass, "stop") == {"stopped": True}
    # Without asking for an answer they work as before.
    await call(hass, "start")
    # The name of the first version still works for the snooze length.
    await call(hass, "snooze", minutes=4)
    found = hass.states.get("sensor.wake_status")
    assert found.attributes["ends_at"] == "2026-12-03T17:04:00+00:00"


async def test_more_than_one_answers_per_wake_up_light(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    bedroom = await setup_wake(title="Bedroom")
    kids = await setup_wake(title="Kids", lights={"light.kids": {}})
    await call(hass, "start", config_entry=kids.entry_id)
    response = await respond(hass, "start", entity_id=["switch.bedroom", "switch.kids"])
    assert response == {
        "started": True,
        "entries": {
            bedroom.entry_id: {"started": True},
            kids.entry_id: {"started": False, "reason": "already_running"},
        },
    }
    days = await respond(hass, "get_schedule", entity_id=["switch.bedroom", "switch.kids"])
    assert set(days["entries"]) == {bedroom.entry_id, kids.entry_id}


async def test_start_for_this_time_only(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to, light_calls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    hass.states.async_set("light.desk", "off")
    # Four minutes over five steps, only the desk lamp, off ten minutes after the last.
    await call(hass, "start", duration=4, lights=["light.desk"], auto_off=10)
    hass.states.async_set("light.desk", "on")
    found = hass.states.get("sensor.wake_status").attributes
    assert found["ramp_end"] == "2026-12-03T17:04:00+00:00"
    assert found["ends_at"] == "2026-12-03T17:14:00+00:00"
    await move_to(local("2026-12-03 18:01:00"))
    assert [dict(c.data)["entity_id"] for c in light_calls["on"]] == [
        ["light.desk"],
        ["light.desk"],
    ]
    await move_to(local("2026-12-03 18:14:00"))
    await move_to(local("2026-12-03 18:14:02"))
    assert [dict(c.data)["entity_id"] for c in light_calls["off"]] == [["light.desk"]]
    # The next run has the settings again.
    light_calls["on"].clear()
    await call(hass, "start")
    assert dict(light_calls["on"][0].data)["entity_id"] == [
        "light.night_lamp_left",
        "light.night_lamp_right",
    ]
    assert hass.states.get("sensor.wake_status").attributes["ramp_end"] == (
        "2026-12-03T17:22:02+00:00"
    )


async def test_start_takes_only_lights(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    with pytest.raises(vol.Invalid):
        await call(hass, "start", lights=["switch.wake"])


async def test_get_schedule(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    # Thursday evening.
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", skip=True)
    await call(hass, "set_exception", date="2026-12-05", time="09:30:00")
    await call(hass, "set_exception", date="2026-12-07", shift_minutes=-15)
    await call(hass, "set_exception", date="2026-12-08", time="06:45:00")
    await call(hass, "set_vacation", start="2026-12-09", end="2026-12-10")
    response = await respond(hass, "get_schedule", days=8)
    assert response == {
        "days": [
            {
                "date": "2026-12-03",
                "wake": "2026-12-03T06:00:00+00:00",
                "ramp_start": "2026-12-03T06:00:00+00:00",
                "source": "schedule",
            },
            {
                "date": "2026-12-04",
                "wake": None,
                "ramp_start": None,
                "source": "exception",
                "skipped_reason": "exception",
            },
            {
                "date": "2026-12-05",
                "wake": "2026-12-05T08:30:00+00:00",
                "ramp_start": "2026-12-05T08:30:00+00:00",
                "source": "once",
            },
            {"date": "2026-12-06", "wake": None, "ramp_start": None, "source": "off"},
            {
                "date": "2026-12-07",
                "wake": "2026-12-07T05:45:00+00:00",
                "ramp_start": "2026-12-07T05:45:00+00:00",
                "source": "shift",
            },
            {
                "date": "2026-12-08",
                "wake": "2026-12-08T05:45:00+00:00",
                "ramp_start": "2026-12-08T05:45:00+00:00",
                "source": "exception",
            },
            {
                "date": "2026-12-09",
                "wake": None,
                "ramp_start": None,
                "source": "vacation",
                "skipped_reason": "vacation",
            },
            {
                "date": "2026-12-10",
                "wake": None,
                "ramp_start": None,
                "source": "vacation",
                "skipped_reason": "vacation",
            },
        ]
    }
    assert len((await respond(hass, "get_schedule"))["days"]) == 14
    with pytest.raises(vol.Invalid):
        await respond(hass, "get_schedule", days=32)
    # Only with an answer.
    with pytest.raises(ServiceValidationError):
        await call(hass, "get_schedule")


async def test_an_exception_for_a_run_of_dates(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-07", end_date="2026-12-09", time="05:30")
    exceptions = hass.states.get("sensor.wake_next").attributes["exceptions"]
    assert [item["date"] for item in exceptions] == ["2026-12-07", "2026-12-08", "2026-12-09"]
    assert {item["effective"] for item in exceptions} == {"05:30"}
    await call(hass, "clear_exception", date="2026-12-08", end_date="2026-12-09")
    exceptions = hass.states.get("sensor.wake_next").attributes["exceptions"]
    assert [item["date"] for item in exceptions] == ["2026-12-07"]

    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "set_exception", date="2026-12-09", end_date="2026-12-08", skip=True)
    assert raised.value.translation_key == "end_before_start"
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "set_exception", date="2026-12-09", end_date="2027-12-10", skip=True)
    assert raised.value.translation_key == "range_too_long"
    assert raised.value.translation_placeholders == {"days": "366"}


async def test_vacations_add_up_and_go_one_by_one(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_vacation", start="2026-12-21", end="2026-12-27")
    await call(hass, "set_vacation", start="2027-02-15", end="2027-02-19")
    # Overlapping the first: one longer vacation.
    await call(hass, "set_vacation", start="2026-12-26", end="2027-01-03")
    vacations = hass.states.get("sensor.wake_next").attributes["vacations"]
    assert vacations == [
        {"start": "2026-12-21", "end": "2027-01-03"},
        {"start": "2027-02-15", "end": "2027-02-19"},
    ]
    await call(hass, "clear_vacation", start="2027-02-17")
    vacations = hass.states.get("sensor.wake_next").attributes["vacations"]
    assert vacations == [{"start": "2026-12-21", "end": "2027-01-03"}]
    await call(hass, "clear_vacation")
    assert hass.states.get("sensor.wake_next").attributes["vacations"] == []
