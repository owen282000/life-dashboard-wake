"""The planner: one timer on the next start, worked out again at every change."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.life_dashboard_wake.const import (
    CONF_PRESENCE,
    CONF_PRESENCE_MODE,
    CONF_RAMP_TIMING,
    DOMAIN,
    EVENT_STARTED,
    PRESENCE_ALL,
    TIMING_FINISH,
)

from .conftest import LEFT, RIGHT, LightCalls, MoveTo, Restart, SetupWake, local, sent

NEXT = "sensor.wake_next"
TODAY = "sensor.wake_today"
STATUS = "sensor.wake_status"


def state(hass: HomeAssistant, entity_id: str) -> str:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.state


def attribute(hass: HomeAssistant, entity_id: str, name: str) -> Any:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.attributes[name]


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


async def set_time(hass: HomeAssistant, day: str, value: str) -> None:
    await hass.services.async_call(
        "time", "set_value", {"entity_id": f"time.wake_{day}", "time": value}, blocking=True
    )
    await hass.async_block_till_done()


async def switch(hass: HomeAssistant, entity_id: str, on: bool) -> None:
    await hass.services.async_call(
        "switch", "turn_on" if on else "turn_off", {"entity_id": entity_id}, blocking=True
    )
    await hass.async_block_till_done()


async def test_the_entities_of_a_new_wake_up_light(
    hass: HomeAssistant, freezer, setup_wake
) -> None:
    # Thursday evening.
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert state(hass, "switch.wake") == "on"
    for day in ("monday", "tuesday", "wednesday", "thursday", "friday"):
        assert state(hass, f"time.wake_{day}") == "07:00:00"
        assert state(hass, f"switch.wake_{day}") == "on"
    for day in ("saturday", "sunday"):
        assert state(hass, f"time.wake_{day}") == "07:00:00"
        assert state(hass, f"switch.wake_{day}") == "off"
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "ramp_start") == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "reason") == "schedule"
    assert attribute(hass, NEXT, "presence_ok") is True
    assert attribute(hass, NEXT, "exceptions") == []
    assert attribute(hass, NEXT, "vacations") == []
    assert attribute(hass, NEXT, "source") == "schedule"
    assert attribute(hass, NEXT, "dry_run") is False
    assert attribute(hass, NEXT, "control_lights") is True
    # How the light comes on, for the card.
    assert attribute(hass, NEXT, "ramp_minutes") == 8
    assert attribute(hass, NEXT, "ramp_lead_minutes") == 0
    assert attribute(hass, NEXT, "hold_minutes") == 40
    assert attribute(hass, NEXT, "ramp_steps") == [
        {"brightness": 5, "kelvin": 2200, "hs_color": None},
        {"brightness": 15, "kelvin": 2200, "hs_color": None},
        {"brightness": 30, "kelvin": 2500, "hs_color": None},
        {"brightness": 50, "kelvin": 2800, "hs_color": None},
        {"brightness": 70, "kelvin": 3000, "hs_color": None},
    ]
    # Today's wake time stays, also after it has passed.
    assert state(hass, TODAY) == "2026-12-03T06:00:00+00:00"
    assert state(hass, STATUS) == "scheduled"


async def test_it_starts_at_the_wake_time_of_the_day(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)

    await move_to(local("2026-12-04 06:59:59"))
    assert not light_calls["on"]
    assert state(hass, STATUS) == "scheduled"

    await move_to(local("2026-12-04 07:00:00"))
    assert len(light_calls["on"]) == 1
    assert sent(light_calls["on"][0]) == {
        "entity_id": [LEFT, RIGHT],
        "brightness_pct": 5,
        "color_temp_kelvin": 2200,
        "transition": 10,
    }
    assert state(hass, STATUS) == "ramping"
    assert len(started) == 1
    assert started[0].data["entry_id"] == entry.entry_id
    assert started[0].data["name"] == "Wake"
    assert started[0].data["reason"] == "schedule"
    assert started[0].data["wake_time"] == "2026-12-04T06:00:00+00:00"
    assert started[0].data["dry_run"] is False
    assert started[0].data["device_id"] is not None
    # Friday's wake-up is going, the next one is Monday's.
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"


async def test_a_day_that_is_off_is_passed_over(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-04 18:00:00"))
    await setup_wake()
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"

    await switch(hass, "switch.wake_saturday", True)
    assert state(hass, NEXT) == "2026-12-05T06:00:00+00:00"

    await switch(hass, "switch.wake_saturday", False)
    await switch(hass, "switch.wake_monday", False)
    assert state(hass, NEXT) == "2026-12-08T06:00:00+00:00"


async def test_changing_a_time_plans_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await set_time(hass, "friday", "06:15:00")
    assert state(hass, "time.wake_friday") == "06:15:00"
    assert state(hass, NEXT) == "2026-12-04T05:15:00+00:00"

    await move_to(local("2026-12-04 06:15:00"))
    assert len(light_calls["on"]) == 1
    # The old time does nothing any more.
    await call(hass, "stop")
    light_calls["on"].clear()
    await move_to(local("2026-12-04 07:00:00"))
    assert not light_calls["on"]


async def test_a_wake_time_drops_its_seconds(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await set_time(hass, "friday", "06:30:45")
    assert state(hass, "time.wake_friday") == "06:30:00"
    assert state(hass, NEXT) == "2026-12-04T05:30:00+00:00"


async def test_midnight_as_a_wake_time_is_just_midnight(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await set_time(hass, "friday", "00:00:00")
    assert state(hass, NEXT) == "2026-12-03T23:00:00+00:00"
    await move_to(local("2026-12-04 00:00:00"))
    assert len(light_calls["on"]) == 1
    assert state(hass, TODAY) == "2026-12-03T23:00:00+00:00"


async def test_the_master_switch(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await switch(hass, "switch.wake", False)
    assert state(hass, STATUS) == "off"
    assert state(hass, NEXT) == "unknown"
    assert state(hass, TODAY) == "unknown"

    await move_to(local("2026-12-04 07:00:00"))
    assert not light_calls["on"]

    await switch(hass, "switch.wake", True)
    assert state(hass, STATUS) == "scheduled"
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"


async def test_every_day_off_is_status_off(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    for day in ("monday", "tuesday", "wednesday", "thursday", "friday"):
        await switch(hass, f"switch.wake_{day}", False)
    assert state(hass, STATUS) == "off"
    assert state(hass, NEXT) == "unknown"


async def test_midnight_moves_today_on(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo
) -> None:
    # Friday evening: today has a wake time, Saturday has none.
    freezer.move_to(local("2026-12-04 23:50:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", skip=True)
    assert state(hass, TODAY) == "unknown"
    assert attribute(hass, TODAY, "source") == "exception"
    assert attribute(hass, NEXT, "exceptions") == [
        {"date": "2026-12-04", "skip": True, "effective": None}
    ]

    await move_to(local("2026-12-05 00:00:00"))
    assert state(hass, TODAY) == "unknown"
    assert attribute(hass, TODAY, "source") == "off"
    # Yesterday's exception is gone.
    assert attribute(hass, NEXT, "exceptions") == []

    await move_to(local("2026-12-07 00:00:00"))
    assert state(hass, TODAY) == "2026-12-07T06:00:00+00:00"
    assert attribute(hass, TODAY, "source") == "schedule"


async def test_spring_forward_moves_a_time_that_does_not_exist(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    # Saturday 28 March 2026; that night 02:00 becomes 03:00.
    freezer.move_to(local("2026-03-28 12:00:00"))
    await setup_wake()
    await switch(hass, "switch.wake_sunday", True)
    await set_time(hass, "sunday", "02:30:00")
    # 03:00 summer time, the first moment after the gap.
    assert state(hass, NEXT) == "2026-03-29T01:00:00+00:00"

    await move_to(local("2026-03-29 01:59:59"))
    assert not light_calls["on"]
    await move_to(local("2026-03-29 03:00:00"))
    assert len(light_calls["on"]) == 1
    assert state(hass, TODAY) == "2026-03-29T01:00:00+00:00"
    # Monday at 07:00 is summer time now.
    assert state(hass, NEXT) == "2026-03-30T05:00:00+00:00"


async def test_fall_back_goes_once(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    # Saturday 24 October 2026; that night 03:00 becomes 02:00, so 02:30 comes twice.
    freezer.move_to(local("2026-10-24 12:00:00"))
    await setup_wake()
    await switch(hass, "switch.wake_sunday", True)
    await set_time(hass, "sunday", "02:30:00")
    for day in ("monday", "tuesday", "wednesday", "thursday", "friday"):
        await switch(hass, f"switch.wake_{day}", False)
    # The first 02:30, still summer time.
    assert state(hass, NEXT) == "2026-10-25T00:30:00+00:00"
    started = async_capture_events(hass, EVENT_STARTED)

    await move_to(local("2026-10-25 02:30:00"))
    assert len(started) == 1
    await call(hass, "stop")
    # Next is a week later, in winter time.
    assert state(hass, NEXT) == "2026-11-01T01:30:00+00:00"

    # An hour later the clock says 02:30 again.
    await move_to(local("2026-10-25 02:30:00").replace(fold=1))
    await move_to(local("2026-10-25 04:00:00"))
    assert len(started) == 1


async def test_an_exception_with_another_time(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", time="09:00:00")
    assert state(hass, NEXT) == "2026-12-04T08:00:00+00:00"
    assert attribute(hass, NEXT, "reason") == "shifted"
    assert attribute(hass, NEXT, "shift_minutes") == 120
    assert attribute(hass, NEXT, "source") == "exception"
    assert attribute(hass, NEXT, "exceptions") == [
        {"date": "2026-12-04", "time": "09:00", "effective": "09:00"}
    ]

    started = async_capture_events(hass, EVENT_STARTED)
    await move_to(local("2026-12-04 07:00:00"))
    assert not light_calls["on"]
    await move_to(local("2026-12-04 09:00:00"))
    assert len(light_calls["on"]) == 1
    assert started[0].data["reason"] == "shifted"


async def test_an_exception_with_a_shift(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", shift_minutes=-120)
    await call(hass, "set_exception", date="2026-12-08", time="06:30:45")
    assert state(hass, NEXT) == "2026-12-04T04:00:00+00:00"
    assert attribute(hass, NEXT, "reason") == "shifted"
    assert attribute(hass, NEXT, "shift_minutes") == -120
    assert attribute(hass, NEXT, "source") == "shift"
    assert attribute(hass, NEXT, "exceptions") == [
        {"date": "2026-12-04", "shift_minutes": -120, "effective": "05:00"},
        {"date": "2026-12-08", "time": "06:30", "effective": "06:30"},
    ]


async def test_a_skipped_day_and_clearing_it(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_exception", date="2026-12-04", skip=True)
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"

    await call(hass, "clear_exception", date="2026-12-04")
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "exceptions") == []


@pytest.mark.parametrize(
    ("data", "key"),
    [
        ({"date": "2026-12-04"}, "one_of_time_shift_skip"),
        ({"date": "2026-12-04", "skip": False}, "one_of_time_shift_skip"),
        ({"date": "2026-12-04", "time": "09:00:00", "shift_minutes": 30}, "one_of_time_shift_skip"),
        ({"date": "2026-12-04", "time": "09:00:00", "skip": True}, "one_of_time_shift_skip"),
        ({"date": "2026-12-02", "skip": True}, "date_in_past"),
    ],
)
async def test_an_exception_that_makes_no_sense_is_refused(
    hass: HomeAssistant, freezer, setup_wake, data: dict[str, Any], key: str
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "set_exception", **data)
    assert raised.value.translation_key == key
    assert attribute(hass, NEXT, "exceptions") == []


async def test_a_vacation(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_vacation", start="2026-12-09", end="2026-12-23")
    assert attribute(hass, NEXT, "vacations") == [{"start": "2026-12-09", "end": "2026-12-23"}]
    # Before the vacation the schedule still counts.
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert state(hass, STATUS) == "scheduled"

    await move_to(local("2026-12-08 12:00:00"))
    light_calls["on"].clear()
    # The first day after it, a Thursday.
    assert state(hass, NEXT) == "2026-12-24T06:00:00+00:00"

    await move_to(local("2026-12-09 00:00:00"))
    assert state(hass, STATUS) == "vacation"
    assert state(hass, TODAY) == "unknown"
    assert attribute(hass, TODAY, "source") == "vacation"
    await move_to(local("2026-12-09 07:00:00"))
    assert not light_calls["on"]

    await call(hass, "clear_vacation")
    assert state(hass, STATUS) == "scheduled"
    assert state(hass, NEXT) == "2026-12-10T06:00:00+00:00"
    assert attribute(hass, NEXT, "vacations") == []


async def test_a_vacation_ends_by_itself(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "set_vacation", start="2026-12-03", end="2026-12-04")
    assert state(hass, STATUS) == "vacation"
    await move_to(local("2026-12-05 00:00:00"))
    assert attribute(hass, NEXT, "vacations") == []
    assert state(hass, STATUS) == "scheduled"


@pytest.mark.parametrize(
    ("start", "end", "key"),
    [
        ("2026-12-10", "2026-12-09", "end_before_start"),
        ("2026-11-01", "2026-11-05", "date_in_past"),
    ],
)
async def test_a_vacation_that_makes_no_sense_is_refused(
    hass: HomeAssistant, freezer, setup_wake, start: str, end: str, key: str
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "set_vacation", start=start, end=end)
    assert raised.value.translation_key == key


async def test_away_at_the_start_means_no_wake_up(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    # Home while it plans, away when it starts: the start is what counts.
    hass.states.async_set("person.owen", "home")
    await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    assert attribute(hass, NEXT, "presence_ok") is True
    started = async_capture_events(hass, EVENT_STARTED)

    hass.states.async_set("person.owen", "not_home")
    await hass.async_block_till_done()
    # The sensors keep showing the schedule, with presence next to it.
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "presence_ok") is False
    assert attribute(hass, TODAY, "presence_ok") is False

    await move_to(local("2026-12-04 07:00:00"))
    assert not light_calls["on"]
    assert not started
    assert state(hass, STATUS) == "scheduled"
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"


async def test_home_at_the_start_means_a_wake_up(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    hass.states.async_set("person.owen", "not_home")
    await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    hass.states.async_set("person.owen", "home")
    await move_to(local("2026-12-04 07:00:00"))
    assert len(light_calls["on"]) == 1


@pytest.mark.parametrize(
    ("mode", "states", "expected"),
    [
        ("any", {"person.owen": "not_home", "device_tracker.phone": "home"}, True),
        ("any", {"person.owen": "not_home", "device_tracker.phone": "not_home"}, False),
        ("all", {"person.owen": "home", "device_tracker.phone": "not_home"}, False),
        ("all", {"person.owen": "home", "device_tracker.phone": "home"}, True),
        # A zone counts with at least one person in it, a binary sensor when on.
        ("all", {"zone.home": "1", "binary_sensor.bed": "on"}, True),
        ("all", {"zone.home": "0", "binary_sensor.bed": "on"}, False),
        ("all", {"zone.home": "2", "binary_sensor.bed": "off"}, False),
        ("any", {"zone.home": "0", "binary_sensor.bed": "on"}, True),
        # What cannot be told counts as there: better a light in an empty room than no alarm.
        ("all", {"person.owen": "unavailable", "binary_sensor.bed": "unknown"}, True),
    ],
)
async def test_who_counts_as_there(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
    mode: str,
    states: dict[str, str],
    expected: bool,
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    for entity_id, value in states.items():
        hass.states.async_set(entity_id, value)
    await setup_wake(data={CONF_PRESENCE: list(states), CONF_PRESENCE_MODE: mode})
    assert attribute(hass, NEXT, "presence_ok") is expected
    await move_to(local("2026-12-04 07:00:00"))
    assert bool(light_calls["on"]) is expected


async def test_an_entity_that_does_not_exist_counts_as_there(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake(data={CONF_PRESENCE: ["person.gone"], CONF_PRESENCE_MODE: PRESENCE_ALL})
    assert attribute(hass, NEXT, "presence_ok") is True


async def test_done_at_the_wake_time_starts_earlier(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake(options={CONF_RAMP_TIMING: TIMING_FINISH})
    # Eight minutes of steps before the wake time.
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    assert attribute(hass, NEXT, "ramp_start") == "2026-12-04T05:52:00+00:00"
    assert attribute(hass, NEXT, "ramp_lead_minutes") == 8
    assert attribute(hass, NEXT, "ramp_minutes") == 8
    assert attribute(hass, TODAY, "ramp_start") == "2026-12-03T05:52:00+00:00"

    await move_to(local("2026-12-04 06:51:59"))
    assert not light_calls["on"]
    await move_to(local("2026-12-04 06:52:00"))
    assert len(light_calls["on"]) == 1
    # The last step is sent at the wake time.
    await move_to(local("2026-12-04 07:00:00") - timedelta(seconds=1))
    assert sent(light_calls["on"][-1])["brightness_pct"] == 50
    await move_to(local("2026-12-04 07:00:00"))
    assert sent(light_calls["on"][-1])["brightness_pct"] == 70
    assert attribute(hass, STATUS, "wake_time") == "2026-12-04T06:00:00+00:00"


async def test_a_change_of_time_zone_plans_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert state(hass, NEXT) == "2026-12-04T06:00:00+00:00"
    await hass.config.async_update(time_zone="Europe/London")
    await hass.async_block_till_done()
    assert state(hass, NEXT) == "2026-12-04T07:00:00+00:00"


async def test_a_day_that_already_woke_does_not_wake_again(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await move_to(local("2026-12-04 07:00:00"))
    await move_to(local("2026-12-04 08:00:00"))
    assert len(started) == 1

    # Friday at nine is meant for next week, not for the Friday that already woke.
    await set_time(hass, "friday", "09:00:00")
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    # It is remembered across a restart.
    await restart(entry, local("2026-12-04 08:30:00"))
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    await move_to(local("2026-12-04 09:00:00"))
    assert len(started) == 1
    assert state(hass, STATUS) == "scheduled"

    # Starting by hand always works.
    await call(hass, "start")
    assert len(started) == 2

    await call(hass, "stop")
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"


async def test_a_day_that_was_skipped_for_nobody_there_does_not_wake_later(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    hass.states.async_set("person.owen", "not_home")
    await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    await move_to(local("2026-12-04 07:00:00"))
    assert not light_calls["on"]
    hass.states.async_set("person.owen", "home")
    await set_time(hass, "friday", "09:00:00")
    await move_to(local("2026-12-04 09:00:00"))
    assert not light_calls["on"]


async def test_an_exception_set_after_the_wake_up_wakes_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await move_to(local("2026-12-04 07:00:00"))
    await call(hass, "stop")
    # Back to sleep for half an hour, on purpose.
    await call(hass, "set_exception", date="2026-12-04", shift_minutes=30)
    assert state(hass, NEXT) == "2026-12-04T06:30:00+00:00"
    await move_to(local("2026-12-04 07:30:00"))
    assert len(started) == 2


async def test_an_exception_set_before_the_wake_up_does_not_wake_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await call(hass, "set_exception", date="2026-12-04", shift_minutes=60)
    await move_to(local("2026-12-04 08:00:00"))
    await move_to(local("2026-12-04 09:00:00"))
    assert len(started) == 1
    # The shift now lands on eleven, but Friday already woke.
    await set_time(hass, "friday", "10:00:00")
    assert state(hass, NEXT) == "2026-12-07T06:00:00+00:00"
    await move_to(local("2026-12-04 11:00:00"))
    assert len(started) == 1
