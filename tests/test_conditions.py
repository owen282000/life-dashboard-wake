"""What keeps a wake-up from going, where else its time comes from, and what it tells."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant, ServiceCall, SupportsResponse, callback
from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.life_dashboard_wake.const import (
    CONF_BLOCKERS,
    CONF_CALENDAR,
    CONF_CALENDAR_KEYWORD,
    CONF_DRY_RUN,
    CONF_PHONE_ALARM,
    CONF_PRESENCE,
    CONF_SKIP_IF_LIGHT_ON,
    DOMAIN,
    EVENT_SKIPPED,
    EVENT_STARTED,
    EVENT_STEP,
    EVENT_STOPPED,
    EVENTS,
)

from .conftest import COLOR_TEMP_LIGHT, LEFT, LightCalls, MoveTo, SetupWake, local

NEXT = "sensor.wake_next"
TODAY = "sensor.wake_today"
WAKE = local("2026-12-04 07:00:00")
BEFORE = local("2026-12-03 18:00:00")


def state(hass: HomeAssistant, entity_id: str) -> str:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.state


def attribute(hass: HomeAssistant, entity_id: str, name: str) -> Any:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.attributes[name]


async def schedule_of(hass: HomeAssistant, days: int = 1) -> list[dict[str, Any]]:
    response = await hass.services.async_call(
        DOMAIN, "get_schedule", {"days": days}, blocking=True, return_response=True
    )
    assert response is not None
    return list(response["days"])


@pytest.mark.parametrize(
    ("options", "states", "reason"),
    [
        ({CONF_PRESENCE: ["person.owen"]}, {"person.owen": "not_home"}, "away"),
        ({CONF_BLOCKERS: ["input_boolean.day_off"]}, {"input_boolean.day_off": "on"}, "blocked"),
        ({CONF_BLOCKERS: ["person.night_shift"]}, {"person.night_shift": "home"}, "blocked"),
        ({CONF_SKIP_IF_LIGHT_ON: True}, {LEFT: "on"}, "light_on"),
    ],
)
async def test_a_wake_up_that_does_not_go_is_told(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
    options: dict[str, Any],
    states: dict[str, str],
    reason: str,
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options=options)
    for entity_id, value in states.items():
        hass.states.async_set(entity_id, value, COLOR_TEMP_LIGHT if entity_id == LEFT else {})
    skipped = async_capture_events(hass, EVENT_SKIPPED)
    await move_to(WAKE)
    assert not light_calls["on"]
    assert len(skipped) == 1
    assert skipped[0].data["reason"] == reason
    assert skipped[0].data["date"] == "2026-12-04"
    assert skipped[0].data["wake_time"] == "2026-12-04T06:00:00+00:00"
    assert skipped[0].data["dry_run"] is False
    # Today shows it as passed over, and why.
    assert state(hass, TODAY) == "unknown"
    assert attribute(hass, TODAY, "source") == reason
    assert await schedule_of(hass) == [
        {
            "date": "2026-12-04",
            "wake": None,
            "ramp_start": None,
            "source": reason,
            "skipped_reason": reason,
        }
    ]
    # The next day is a day like any other.
    await move_to(local("2026-12-05 00:00:00"))
    assert attribute(hass, TODAY, "source") == "off"


async def test_blockers_that_are_off_or_gone_hold_nothing_back(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    hass.states.async_set("input_boolean.day_off", "off")
    await setup_wake(options={CONF_BLOCKERS: ["input_boolean.day_off", "input_boolean.gone"]})
    await move_to(WAKE)
    assert len(light_calls["on"]) == 1


async def test_a_light_that_is_on_only_holds_back_when_asked(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    hass.states.async_set(LEFT, "on", COLOR_TEMP_LIGHT)
    await move_to(WAKE)
    assert len(light_calls["on"]) == 1


@pytest.fixture
def calendar(hass: HomeAssistant) -> dict[str, Any]:
    """A calendar.get_events that answers with the appointments in `events`."""
    found: dict[str, Any] = {"events": [], "calls": 0, "fail": False}

    async def get_events(call: ServiceCall) -> dict[str, Any]:
        found["calls"] += 1
        if found["fail"]:
            from homeassistant.exceptions import HomeAssistantError

            raise HomeAssistantError("calendar is down")
        entity_ids = call.data["entity_id"]
        if isinstance(entity_ids, str):
            entity_ids = [entity_ids]
        return {entity_id: {"events": found["events"]} for entity_id in entity_ids}

    hass.services.async_register(
        "calendar", "get_events", get_events, supports_response=SupportsResponse.ONLY
    )
    hass.states.async_set("calendar.shifts", "off")
    return found


async def test_a_day_with_an_appointment_is_skipped(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
    calendar: dict[str, Any],
) -> None:
    freezer.move_to(BEFORE)
    calendar["events"] = [
        {"summary": "Day off", "start": "2026-12-04", "end": "2026-12-05"},
        # Timed, without a keyword: it does not count.
        {"summary": "Dentist", "start": "2026-12-07T09:00:00+01:00", "end": "2026-12-07T10:00"},
        "nonsense",
        {"summary": "Broken", "start": "someday"},
        {"summary": "Broken too", "start": "2026-99-99"},
    ]
    await setup_wake(options={CONF_CALENDAR: "calendar.shifts"})
    await hass.async_block_till_done(wait_background_tasks=True)
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    days = await schedule_of(hass, 2)
    assert days[1] == {
        "date": "2026-12-04",
        "wake": None,
        "ramp_start": None,
        "source": "calendar",
        "skipped_reason": "calendar",
    }

    skipped = async_capture_events(hass, EVENT_SKIPPED)
    await move_to(WAKE)
    assert not light_calls["on"]
    assert [event.data["reason"] for event in skipped] == ["calendar"]
    assert attribute(hass, TODAY, "source") == "calendar"

    # The appointment is gone after a change of the calendar: Monday goes as planned.
    calendar["events"] = []
    hass.states.async_set("calendar.shifts", "on")
    await hass.async_block_till_done(wait_background_tasks=True)
    await move_to(local("2026-12-07 07:00:00"))
    assert len(light_calls["on"]) == 1


async def test_a_keyword_counts_timed_appointments_on_the_day_they_begin(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, calendar: dict[str, Any]
) -> None:
    freezer.move_to(BEFORE)
    calendar["events"] = [
        {"summary": "Night shift", "start": "2026-12-04T22:00:00+01:00", "end": "x"},
        {"summary": "Birthday", "start": "2026-12-07", "end": "2026-12-08"},
        {"summary": "NIGHT", "start": "2026-12-08", "end": ""},
    ]
    await setup_wake(options={CONF_CALENDAR: "calendar.shifts", CONF_CALENDAR_KEYWORD: "night"})
    await hass.async_block_till_done(wait_background_tasks=True)
    sources = [day["source"] for day in await schedule_of(hass, 6)]
    # Thursday to Tuesday; the birthday has no keyword.
    assert sources == ["schedule", "calendar", "off", "off", "schedule", "calendar"]


async def test_a_calendar_that_cannot_be_read_keeps_what_it_knew(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    calendar: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    freezer.move_to(BEFORE)
    calendar["events"] = [{"summary": "Off", "start": "2026-12-04", "end": "2026-12-05"}]
    await setup_wake(options={CONF_CALENDAR: "calendar.shifts"})
    await hass.async_block_till_done(wait_background_tasks=True)
    calendar["fail"] = True
    # Read again every half hour.
    await move_to(BEFORE + timedelta(minutes=31))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert calendar["calls"] == 2
    assert "could not read calendar.shifts" in caplog.text
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"


async def test_the_alarm_of_the_phone_sets_the_time(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    hass.states.async_set("sensor.phone_next_alarm", "2026-12-04T05:40:00+00:00")
    await setup_wake(options={CONF_PHONE_ALARM: "sensor.phone_next_alarm"})
    assert state(hass, NEXT) == "2026-12-04T05:40:00+00:00"
    assert attribute(hass, NEXT, "source") == "phone"
    assert attribute(hass, NEXT, "reason") == "phone"

    # A new alarm on the phone plans again; one that is gone leaves the schedule.
    hass.states.async_set("sensor.phone_next_alarm", "2026-12-04T04:50:00+00:00")
    await hass.async_block_till_done()
    assert state(hass, NEXT) == "2026-12-04T04:50:00+00:00"
    hass.states.async_set("sensor.phone_next_alarm", "unavailable")
    await hass.async_block_till_done()
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "source") == "schedule"

    hass.states.async_set("sensor.phone_next_alarm", "2026-12-04T05:40:00+00:00")
    await hass.async_block_till_done()
    started = async_capture_events(hass, EVENT_STARTED)
    await move_to(local("2026-12-04 06:40:00"))
    assert started[0].data["reason"] == "phone"
    # The phone moves on to its next alarm; the schedule of that day does not go again.
    hass.states.async_set("sensor.phone_next_alarm", "2026-12-07T05:40:00+00:00")
    await move_to(WAKE)
    assert len(started) == 1


async def test_every_event_carries_who_and_what(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_DRY_RUN: True})
    events: list[Any] = []

    @callback
    def capture(event: Any) -> None:
        events.append(event)

    for event_type in EVENTS:
        hass.bus.async_listen(event_type, capture)

    caller = Context(user_id="owen")
    await hass.services.async_call(DOMAIN, "start", {}, blocking=True, context=caller)
    await move_to(BEFORE + timedelta(minutes=2))
    await hass.services.async_call(DOMAIN, "snooze", {}, blocking=True, context=caller)
    await hass.services.async_call(DOMAIN, "stop", {}, blocking=True, context=caller)
    await hass.async_block_till_done()

    assert [event.event_type.removeprefix(f"{DOMAIN}_") for event in events] == [
        "started",
        "step",
        "step",
        "snoozed",
        "stopped",
    ]
    device = events[0].data["device_id"]
    for event in events:
        assert event.data["device_id"] == device is not None
        assert event.data["entry_id"] == entry.entry_id
        assert event.data["name"] == "Wake"
        assert event.data["dry_run"] is True
    # What the caller did carries the caller as its parent.
    for event in (events[0], events[3], events[4]):
        assert event.context.parent_id == caller.id
        assert event.context.user_id == "owen"
    assert events[1].data["step"] == 1
    assert events[1].data["step_count"] == 5
    assert events[1].data["progress"] == 0
    assert events[2].data | {"progress": 0.25, "brightness": 15, "kelvin": 2200} == events[2].data
    assert events[0].data["lights"] == ["light.night_lamp_left", "light.night_lamp_right"]
    assert events[0].data["step_count"] == 5


async def test_switching_a_light_off_names_who_did_it(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    steps = async_capture_events(hass, EVENT_STEP)
    await move_to(WAKE)
    hass.states.async_set(LEFT, "on", COLOR_TEMP_LIGHT)
    hand = Context(user_id="sam")
    hass.states.async_set(LEFT, "off", COLOR_TEMP_LIGHT, context=hand)
    await hass.async_block_till_done()
    assert stopped[0].data["reason"] == "light_off"
    assert stopped[0].context.parent_id == hand.id
    assert stopped[0].context.user_id == "sam"
    assert len(steps) == 1


async def test_a_ramp_of_one_step_is_done_at_once(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={"steps": [{"brightness": 60, "kelvin": 3000}]})
    steps = async_capture_events(hass, EVENT_STEP)
    await hass.services.async_call(DOMAIN, "start", {"duration": 5}, blocking=True)
    await hass.async_block_till_done()
    assert steps[0].data["progress"] == 1.0


async def test_switching_the_wake_up_light_off_ends_a_wake_up_that_is_going(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
    hass_admin_user,
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    caller = Context(user_id=hass_admin_user.id)
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True, context=caller
    )
    await hass.async_block_till_done()
    assert state(hass, "sensor.wake_status") == "off"
    assert stopped[0].data["reason"] == "disabled"
    assert stopped[0].context.parent_id == caller.id
    assert levels_of(light_calls)[-1] == 40


async def test_a_time_for_the_date_wakes_on_a_day_the_calendar_skips(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
    calendar: dict[str, Any],
) -> None:
    freezer.move_to(BEFORE)
    calendar["events"] = [{"summary": "Off", "start": "2026-12-04", "end": "2026-12-05"}]
    await setup_wake(options={CONF_CALENDAR: "calendar.shifts"})
    await hass.async_block_till_done(wait_background_tasks=True)
    # The card sends the time of the schedule itself to wake on that day after all.
    await hass.services.async_call(
        DOMAIN, "set_exception", {"date": "2026-12-04", "time": "07:00:00"}, blocking=True
    )
    await hass.async_block_till_done()
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "source") == "exception"
    await move_to(WAKE)
    assert len(light_calls["on"]) == 1


def levels_of(light_calls: LightCalls) -> list[int]:
    return [call.data["brightness_pct"] for call in light_calls["on"]]
