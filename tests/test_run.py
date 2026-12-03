"""A wake-up from the first step to lights off, and everything that can cut in."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import Context, CoreState, HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.life_dashboard_wake.const import (
    AFTER_SNOOZE_RESTORE,
    CONF_AFTER_SNOOZE,
    CONF_AUTO_OFF,
    CONF_DRY_RUN,
    CONF_END_STATE,
    CONF_LIGHTS,
    CONF_PRESENCE,
    CONF_RAMP_MODE,
    CONF_SNOOZE,
    CONF_STOP_ON_LIGHT_OFF,
    DOMAIN,
    EVENT_FINISHED,
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STOPPED,
    RAMP_CURVE,
)

from .conftest import (
    COLOR_TEMP_LIGHT,
    LEFT,
    RIGHT,
    LightCalls,
    MoveTo,
    Restart,
    SetupWake,
    local,
    sent,
)

STATUS = "sensor.wake_status"

# Friday 4 December 2026, wake time 07:00.
WAKE = local("2026-12-04 07:00:00")
BEFORE = local("2026-12-03 18:00:00")


def minutes(count: float) -> timedelta:
    return timedelta(minutes=count)


def seconds(count: float) -> timedelta:
    return timedelta(seconds=count)


def status(hass: HomeAssistant) -> str:
    found = hass.states.get(STATUS)
    assert found is not None
    return found.state


def attributes(hass: HomeAssistant) -> dict[str, Any]:
    found = hass.states.get(STATUS)
    assert found is not None
    return dict(found.attributes)


def levels(light_calls: LightCalls) -> list[tuple[int, int | None]]:
    """Brightness and color temperature of every turn_on so far."""
    return [
        (call.data["brightness_pct"], call.data.get("color_temp_kelvin"))
        for call in light_calls["on"]
    ]


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


def turn(hass: HomeAssistant, entity_id: str, to: str, context: Context | None = None) -> None:
    """A light changes state, by a hand of its own unless a context is given."""
    hass.states.async_set(entity_id, to, COLOR_TEMP_LIGHT, context=context or Context())


async def test_the_whole_run(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    finished = async_capture_events(hass, EVENT_FINISHED)
    stopped = async_capture_events(hass, EVENT_STOPPED)

    await move_to(WAKE)
    assert levels(light_calls) == [(5, 2200)]
    assert attributes(hass)["step"] == 1
    assert attributes(hass)["step_count"] == 5
    assert attributes(hass)["brightness"] == 5
    assert attributes(hass)["kelvin"] == 2200
    assert attributes(hass)["ramp_start"] == "2026-12-04T06:00:00+00:00"
    assert attributes(hass)["ramp_end"] == "2026-12-04T06:08:00+00:00"
    # Forty minutes after the last step the lights go off.
    assert attributes(hass)["ends_at"] == "2026-12-04T06:48:00+00:00"
    assert attributes(hass)["wake_time"] == "2026-12-04T06:00:00+00:00"
    assert attributes(hass)["reason"] == "schedule"

    # Nothing between two steps.
    await move_to(WAKE + minutes(2) - seconds(1))
    assert levels(light_calls) == [(5, 2200)]

    await move_to(WAKE + minutes(2))
    await move_to(WAKE + minutes(4))
    await move_to(WAKE + minutes(6))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500), (50, 2800)]
    assert status(hass) == "ramping"
    assert attributes(hass)["step"] == 4

    await move_to(WAKE + minutes(8))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500), (50, 2800), (70, 3000)]
    assert all(sent(call)["transition"] == 10 for call in light_calls["on"])
    assert all(sent(call)["entity_id"] == [LEFT, RIGHT] for call in light_calls["on"])
    assert status(hass) == "holding"
    assert attributes(hass)["step"] == 5
    assert attributes(hass)["ends_at"] == "2026-12-04T06:48:00+00:00"

    await move_to(WAKE + minutes(48) - seconds(1))
    assert len(light_calls["on"]) == 5
    assert not light_calls["off"]
    assert not finished

    # The end state first, so the lights come on warm tonight, then off.
    await move_to(WAKE + minutes(48))
    assert sent(light_calls["on"][-1]) == {
        "entity_id": [LEFT, RIGHT],
        "brightness_pct": 40,
        "color_temp_kelvin": 2200,
        "transition": 1,
    }
    assert not light_calls["off"]
    assert status(hass) == "scheduled"
    assert len(finished) == 1
    assert finished[0].data["reason"] == "auto_off"
    assert finished[0].data["wake_time"] == "2026-12-04T06:00:00+00:00"

    await move_to(WAKE + minutes(48) + seconds(2))
    assert len(light_calls["off"]) == 1
    assert sent(light_calls["off"][0]) == {"entity_id": [LEFT, RIGHT], "transition": 2}
    assert not stopped
    assert attributes(hass)["step"] is None
    assert attributes(hass)["ramp_start"] is None
    assert attributes(hass)["ramp_end"] is None
    assert attributes(hass)["ends_at"] is None


async def test_a_curve_sends_a_step_every_thirty_seconds(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_RAMP_MODE: RAMP_CURVE})
    await move_to(WAKE)
    for step in range(1, 17):
        await move_to(WAKE + seconds(30 * step))
    assert len(light_calls["on"]) == 17
    assert levels(light_calls)[0] == (5, 2200)
    assert levels(light_calls)[8] == (38, 2600)
    assert levels(light_calls)[-1] == (70, 3000)
    assert status(hass) == "holding"
    assert attributes(hass)["step_count"] == 17


async def test_without_auto_off_the_lights_stay_on(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_AUTO_OFF: 0})
    finished = async_capture_events(hass, EVENT_FINISHED)
    await move_to(WAKE)
    assert attributes(hass)["ramp_end"] == "2026-12-04T06:08:00+00:00"
    assert attributes(hass)["ends_at"] is None
    for step in range(1, 5):
        await move_to(WAKE + minutes(2 * step))
    assert levels(light_calls)[-1] == (70, 3000)
    assert status(hass) == "scheduled"
    assert len(finished) == 1
    assert finished[0].data["reason"] == "ramp_done"

    await move_to(WAKE + minutes(120))
    assert len(light_calls["on"]) == 5
    assert not light_calls["off"]


async def test_without_an_end_state_the_lights_just_go_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_END_STATE: False})
    await move_to(WAKE)
    await call(hass, "stop")
    assert levels(light_calls) == [(5, 2200)]
    assert len(light_calls["off"]) == 1


async def test_start_and_stop_by_service(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    now = local("2026-12-05 15:00:00")
    freezer.move_to(now)
    # Saturday afternoon, the master switch off and nobody home: start goes anyway.
    hass.states.async_set("person.owen", "not_home")
    await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True
    )
    started = async_capture_events(hass, EVENT_STARTED)
    stopped = async_capture_events(hass, EVENT_STOPPED)

    await call(hass, "start")
    assert levels(light_calls) == [(5, 2200)]
    assert status(hass) == "ramping"
    assert started[0].data["reason"] == "service"
    assert started[0].data["wake_time"] == "2026-12-05T14:00:00+00:00"

    # A second start while it runs changes nothing.
    await call(hass, "start")
    assert len(started) == 1
    assert len(light_calls["on"]) == 1

    await move_to(now + minutes(2))
    assert levels(light_calls) == [(5, 2200), (15, 2200)]

    await call(hass, "stop")
    assert status(hass) == "off"
    assert stopped[0].data["reason"] == "service"
    assert levels(light_calls)[-1] == (40, 2200)
    await move_to(now + minutes(2) + seconds(2))
    assert len(light_calls["off"]) == 1

    # No steps after a stop.
    await move_to(now + minutes(10))
    assert len(light_calls["on"]) == 3
    assert len(light_calls["off"]) == 1


async def test_stop_without_a_run_leaves_the_lights_alone(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    snoozed = async_capture_events(hass, EVENT_SNOOZED)
    await call(hass, "stop")
    await call(hass, "snooze")
    await move_to(BEFORE + minutes(1))
    assert not light_calls["on"]
    assert not light_calls["off"]
    assert not stopped
    assert not snoozed
    assert status(hass) == "scheduled"


async def test_start_right_after_a_stop_keeps_the_lights_on(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    await call(hass, "start")
    await call(hass, "stop")
    await call(hass, "start")
    # The off that was two seconds away belongs to the run before.
    await move_to(BEFORE + seconds(5))
    assert not light_calls["off"]
    assert status(hass) == "ramping"


async def test_switching_a_light_off_ends_the_run(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    turn(hass, LEFT, "on")
    turn(hass, RIGHT, "on")
    await hass.async_block_till_done()
    assert status(hass) == "ramping"

    await move_to(WAKE + minutes(3))
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert status(hass) == "scheduled"
    assert len(stopped) == 1
    assert stopped[0].data["reason"] == "light_off"
    # Both lights get the end state and go off, as with a stop.
    assert sent(light_calls["on"][-1])["entity_id"] == [LEFT, RIGHT]
    assert levels(light_calls)[-1] == (40, 2200)
    await move_to(WAKE + minutes(3) + seconds(2))
    assert sent(light_calls["off"][0])["entity_id"] == [LEFT, RIGHT]

    # The next step does not switch them on again.
    await move_to(WAKE + minutes(10))
    assert len(light_calls["on"]) == 3


async def test_switching_a_light_off_while_the_lights_stay_on_ends_the_run(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    turn(hass, RIGHT, "on")
    for step in range(1, 5):
        await move_to(WAKE + minutes(2 * step))
    assert status(hass) == "holding"
    turn(hass, RIGHT, "off")
    await hass.async_block_till_done()
    assert stopped[0].data["reason"] == "light_off"
    assert status(hass) == "scheduled"
    await move_to(WAKE + minutes(8) + seconds(2))
    assert len(light_calls["off"]) == 1
    # The auto-off that was planned is gone.
    count = len(light_calls["on"])
    await move_to(WAKE + minutes(48) + seconds(5))
    assert len(light_calls["on"]) == count
    assert len(light_calls["off"]) == 1


async def test_the_integrations_own_commands_are_not_someone_switching_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    own = light_calls["on"][0].context
    turn(hass, LEFT, "on", own)
    # A late report of off that still carries the context of the integration's command.
    turn(hass, LEFT, "off", own)
    await hass.async_block_till_done()
    assert status(hass) == "ramping"
    assert not stopped

    # Each command has a context of its own, and all of them count as the integration's.
    await move_to(WAKE + minutes(2))
    assert light_calls["on"][1].context.id != own.id
    turn(hass, LEFT, "on", own)
    turn(hass, LEFT, "off", light_calls["on"][1].context)
    await hass.async_block_till_done()
    assert status(hass) == "ramping"


@pytest.mark.parametrize("to", ["unavailable", "unknown"])
async def test_a_light_that_drops_out_is_not_switched_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, to: str
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    await move_to(WAKE)
    turn(hass, LEFT, "on")
    turn(hass, LEFT, to)
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert status(hass) == "ramping"


async def test_switching_off_can_be_ignored(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_STOP_ON_LIGHT_OFF: False})
    await move_to(WAKE)
    turn(hass, LEFT, "on")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert status(hass) == "ramping"
    await move_to(WAKE + minutes(2))
    assert levels(light_calls) == [(5, 2200), (15, 2200)]


async def test_the_auto_off_leaves_a_light_that_was_switched_off_alone(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_STOP_ON_LIGHT_OFF: False})
    await move_to(WAKE)
    turn(hass, LEFT, "on")
    turn(hass, RIGHT, "on")
    for step in range(1, 5):
        await move_to(WAKE + minutes(2 * step))
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert status(hass) == "holding"

    # Only the light that is still on gets the end state and goes off.
    await move_to(WAKE + minutes(48))
    assert sent(light_calls["on"][-1])["entity_id"] == [RIGHT]
    assert levels(light_calls)[-1] == (40, 2200)
    await move_to(WAKE + minutes(48) + seconds(2))
    assert [sent(call)["entity_id"] for call in light_calls["off"]] == [[RIGHT]]


async def test_a_light_going_off_outside_a_run_means_nothing(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    turn(hass, LEFT, "on")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert not stopped
    assert not light_calls["on"]


async def test_snooze_builds_up_again_in_half_the_time(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    snoozed = async_capture_events(hass, EVENT_SNOOZED)
    finished = async_capture_events(hass, EVENT_FINISHED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    await move_to(WAKE + minutes(4))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500)]

    at = WAKE + minutes(5)
    await move_to(at)
    await call(hass, "snooze")
    assert status(hass) == "snoozed"
    # Nine minutes from now.
    assert attributes(hass)["ends_at"] == "2026-12-04T06:14:00+00:00"
    assert attributes(hass)["step"] is None
    # The ramp the snooze cut in on.
    assert attributes(hass)["ramp_start"] == "2026-12-04T06:00:00+00:00"
    assert attributes(hass)["ramp_end"] == "2026-12-04T06:08:00+00:00"
    assert attributes(hass)["step_count"] == 5
    assert snoozed[0].data["reason"] == "service"
    assert snoozed[0].data["until"] == "2026-12-04T06:14:00+00:00"
    # Straight off, without the end state that would be brighter than this early step.
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500)]
    assert len(light_calls["off"]) == 1
    await move_to(at + seconds(2))
    assert len(light_calls["off"]) == 1
    light_calls["on"].clear()

    # The lights stay off: none of the steps that were left is sent.
    await move_to(at + minutes(9) - seconds(1))
    assert not light_calls["on"]
    # Switching a light off during a snooze is not a stop either.
    turn(hass, LEFT, "on")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert status(hass) == "snoozed"

    # From the first step again, a minute apart instead of two.
    back = at + minutes(9)
    await move_to(back)
    assert levels(light_calls) == [(5, 2200)]
    assert status(hass) == "ramping"
    assert attributes(hass)["ramp_start"] == "2026-12-04T06:14:00+00:00"
    assert attributes(hass)["ramp_end"] == "2026-12-04T06:18:00+00:00"
    await move_to(back + seconds(59))
    assert len(light_calls["on"]) == 1
    for step in range(1, 5):
        await move_to(back + minutes(step))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500), (50, 2800), (70, 3000)]
    assert status(hass) == "holding"

    # Then on for forty minutes as after any ramp.
    await move_to(back + minutes(44) - seconds(1))
    assert not finished
    await move_to(back + minutes(44))
    assert len(finished) == 1
    assert levels(light_calls)[-1] == (40, 2200)


async def test_snooze_back_to_where_the_lights_were(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_AFTER_SNOOZE: AFTER_SNOOZE_RESTORE, CONF_SNOOZE: 5})
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    await move_to(WAKE + minutes(4))
    at = WAKE + minutes(5)
    await move_to(at)
    await call(hass, "snooze")
    assert attributes(hass)["ends_at"] == "2026-12-04T06:10:00+00:00"
    await move_to(at + seconds(2))
    light_calls["on"].clear()

    # Straight back to the third step, and on from there at the usual pace.
    back = at + minutes(5)
    await move_to(back)
    assert levels(light_calls) == [(30, 2500)]
    assert attributes(hass)["step"] == 3
    await move_to(back + minutes(2) - seconds(1))
    assert len(light_calls["on"]) == 1
    await move_to(back + minutes(2))
    await move_to(back + minutes(4))
    assert levels(light_calls) == [(30, 2500), (50, 2800), (70, 3000)]
    assert status(hass) == "holding"
    assert attributes(hass)["ends_at"] == "2026-12-04T06:54:00+00:00"


async def test_snooze_with_its_own_duration_and_twice(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    snoozed = async_capture_events(hass, EVENT_SNOOZED)
    await move_to(WAKE)
    await call(hass, "snooze", minutes=20)
    assert attributes(hass)["ends_at"] == "2026-12-04T06:20:00+00:00"
    # A snooze during a snooze does not move it.
    await call(hass, "snooze", minutes=30)
    assert attributes(hass)["ends_at"] == "2026-12-04T06:20:00+00:00"
    assert len(snoozed) == 1

    await move_to(WAKE + minutes(20))
    assert status(hass) == "ramping"
    await call(hass, "snooze")
    assert status(hass) == "snoozed"
    assert attributes(hass)["ends_at"] == "2026-12-04T06:29:00+00:00"
    assert len(snoozed) == 2


async def test_snooze_while_the_lights_stay_on(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_AFTER_SNOOZE: AFTER_SNOOZE_RESTORE})
    await move_to(WAKE)
    for step in range(1, 5):
        await move_to(WAKE + minutes(2 * step))
    at = WAKE + minutes(20)
    await move_to(at)
    assert status(hass) == "holding"
    await call(hass, "snooze")
    await move_to(at + seconds(2))
    light_calls["on"].clear()
    # Back on the last step, and forty minutes from there.
    await move_to(at + minutes(9))
    assert levels(light_calls) == [(70, 3000)]
    assert status(hass) == "holding"
    assert attributes(hass)["ends_at"] == "2026-12-04T07:09:00+00:00"


async def test_stop_during_a_snooze_keeps_the_lights_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    await call(hass, "snooze")
    await move_to(WAKE + seconds(2))
    on, off = len(light_calls["on"]), len(light_calls["off"])
    await call(hass, "stop")
    assert status(hass) == "scheduled"
    assert len(stopped) == 1
    await move_to(WAKE + minutes(30))
    assert (len(light_calls["on"]), len(light_calls["off"])) == (on, off)


async def test_trial_mode_does_everything_but_touch_the_lights(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_DRY_RUN: True})
    started = async_capture_events(hass, EVENT_STARTED)
    snoozed = async_capture_events(hass, EVENT_SNOOZED)
    finished = async_capture_events(hass, EVENT_FINISHED)
    stopped = async_capture_events(hass, EVENT_STOPPED)
    assert attributes(hass)["dry_run"] is True

    await move_to(WAKE)
    assert status(hass) == "ramping"
    assert started[0].data["dry_run"] is True
    assert attributes(hass)["step"] == 1
    await move_to(WAKE + minutes(2))
    assert attributes(hass)["step"] == 2
    assert attributes(hass)["brightness"] == 15

    await call(hass, "snooze")
    assert status(hass) == "snoozed"
    assert len(snoozed) == 1
    back = WAKE + minutes(11)
    await move_to(back)
    for step in range(1, 5):
        await move_to(back + minutes(step))
    assert status(hass) == "holding"
    await move_to(back + minutes(44) + seconds(2))
    assert len(finished) == 1
    assert status(hass) == "scheduled"

    # The old package still switches the lights; one going off ends the run here too.
    await call(hass, "start")
    turn(hass, LEFT, "on")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert stopped[0].data["reason"] == "light_off"
    await move_to(back + minutes(60))

    assert not light_calls["on"]
    assert not light_calls["off"]


async def test_a_restart_during_the_ramp_picks_up_the_step_it_should_be_on(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    assert levels(light_calls) == [(5, 2200), (15, 2200)]

    # Down from 07:03 to 07:05: the step of 07:04 was missed.
    await move_to(WAKE + minutes(3))
    await restart(entry, WAKE + minutes(5))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500)]
    assert status(hass) == "ramping"
    assert attributes(hass)["step"] == 3
    assert attributes(hass)["wake_time"] == "2026-12-04T06:00:00+00:00"
    # It is the same wake-up, not a new one.
    assert len(started) == 1

    await move_to(WAKE + minutes(6))
    await move_to(WAKE + minutes(8))
    assert levels(light_calls)[-2:] == [(50, 2800), (70, 3000)]
    assert status(hass) == "holding"
    await move_to(WAKE + minutes(48))
    assert levels(light_calls)[-1] == (40, 2200)


async def test_a_restart_between_two_steps_sends_nothing_twice(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    await restart(entry, WAKE + minutes(3))
    assert levels(light_calls) == [(5, 2200), (15, 2200)]
    await move_to(WAKE + minutes(4))
    assert levels(light_calls) == [(5, 2200), (15, 2200), (30, 2500)]


async def test_a_restart_while_the_lights_stay_on_keeps_the_auto_off(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    finished = async_capture_events(hass, EVENT_FINISHED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(6))
    # Down across the end of the ramp: the last step still has to be sent.
    await restart(entry, WAKE + minutes(20))
    assert levels(light_calls)[-1] == (70, 3000)
    assert status(hass) == "holding"
    assert attributes(hass)["ends_at"] == "2026-12-04T06:48:00+00:00"

    # A second restart, with the lights already on the last step.
    count = len(light_calls["on"])
    await restart(entry, WAKE + minutes(30))
    assert len(light_calls["on"]) == count
    assert status(hass) == "holding"

    await move_to(WAKE + minutes(48))
    assert len(finished) == 1
    assert levels(light_calls)[-1] == (40, 2200)


async def test_a_restart_after_the_end_still_switches_the_lights_off(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    finished = async_capture_events(hass, EVENT_FINISHED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    await restart(entry, WAKE + minutes(49))
    # The auto-off fell in the restart: it happens now, and the run finishes.
    assert levels(light_calls) == [(5, 2200), (15, 2200), (40, 2200)]
    assert status(hass) == "scheduled"
    assert len(finished) == 1
    assert finished[0].data["reason"] == "auto_off"
    await move_to(WAKE + minutes(49) + seconds(2))
    assert [sent(call)["entity_id"] for call in light_calls["off"]] == [[LEFT, RIGHT]]


async def test_a_restart_after_the_end_leaves_a_light_that_is_off_alone(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await move_to(WAKE)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    # While Home Assistant is down, the left light comes back off.
    turn(hass, LEFT, "on")
    turn(hass, RIGHT, "on")
    await move_to(WAKE + minutes(10))
    turn(hass, LEFT, "off")
    freezer.move_to(WAKE + minutes(60))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert sent(light_calls["on"][-1])["entity_id"] == [RIGHT]
    assert levels(light_calls)[-1] == (40, 2200)
    await move_to(WAKE + minutes(60) + seconds(2))
    assert [sent(call)["entity_id"] for call in light_calls["off"]] == [[RIGHT]]


async def test_a_restart_during_a_snooze(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await move_to(WAKE)
    await call(hass, "snooze")
    await move_to(WAKE + seconds(2))
    light_calls["on"].clear()

    # Back before the snooze ends: it ends when it should.
    await restart(entry, WAKE + minutes(5))
    assert status(hass) == "snoozed"
    assert not light_calls["on"]
    await move_to(WAKE + minutes(9))
    assert levels(light_calls) == [(5, 2200)]
    assert status(hass) == "ramping"

    # Snoozed again, and back only after that snooze ended: the ramp in half the time
    # is two minutes in, so on its third step.
    await call(hass, "snooze")
    await move_to(WAKE + minutes(9) + seconds(2))
    light_calls["on"].clear()
    await restart(entry, WAKE + minutes(20))
    assert levels(light_calls) == [(30, 2500)]
    assert status(hass) == "ramping"


async def test_a_start_missed_while_down_is_made_up_for_during_the_ramp(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    restart: Restart,
    move_to: MoveTo,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    # Down from the evening before until 07:05.
    await restart(entry, WAKE + minutes(5))
    assert len(started) == 1
    assert started[0].data["reason"] == "schedule"
    assert started[0].data["wake_time"] == "2026-12-04T06:00:00+00:00"
    # Straight to the step it should be on.
    assert levels(light_calls) == [(30, 2500)]
    assert status(hass) == "ramping"
    await move_to(WAKE + minutes(6))
    assert levels(light_calls) == [(30, 2500), (50, 2800)]
    # The next one is planned as usual.
    found = hass.states.get("sensor.wake_next")
    assert found is not None and found.state == "2026-12-07T06:00:00+00:00"


async def test_a_start_missed_by_more_than_the_ramp_is_not_made_up_for(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, restart: Restart, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await restart(entry, WAKE + minutes(8) + seconds(1))
    assert not started
    assert not light_calls["on"]
    assert status(hass) == "scheduled"
    found = hass.states.get("sensor.wake_next")
    assert found is not None and found.state == "2026-12-07T06:00:00+00:00"


async def test_a_missed_start_checks_presence_too(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, restart: Restart, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    hass.states.async_set("person.owen", "not_home")
    entry = await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    await restart(entry, WAKE + minutes(1))
    assert not light_calls["on"]
    assert status(hass) == "scheduled"


async def test_a_restart_before_the_start_changes_nothing(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    restart: Restart,
    move_to: MoveTo,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await restart(entry, WAKE - minutes(30))
    assert not light_calls["on"]
    await move_to(WAKE)
    assert levels(light_calls) == [(5, 2200)]


async def test_the_schedule_survives_a_restart(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, restart: Restart
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await hass.services.async_call(
        "time", "set_value", {"entity_id": "time.wake_saturday", "time": "09:30:00"}, blocking=True
    )
    await hass.services.async_call(
        "switch", "turn_on", {"entity_id": "switch.wake_saturday"}, blocking=True
    )
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake_friday"}, blocking=True
    )
    await call(hass, "set_exception", date="2026-12-07", shift_minutes=45)
    await call(hass, "set_vacation", start="2026-12-09", end="2026-12-23")

    await restart(entry, BEFORE + minutes(10))
    assert hass.states.get("time.wake_saturday").state == "09:30:00"
    assert hass.states.get("switch.wake_saturday").state == "on"
    assert hass.states.get("switch.wake_friday").state == "off"
    found = hass.states.get("sensor.wake_next")
    assert found.state == "2026-12-05T08:30:00+00:00"
    assert found.attributes["exceptions"] == [
        {"date": "2026-12-07", "shift_minutes": 45, "effective": "07:45"}
    ]
    assert found.attributes["vacations"] == [{"start": "2026-12-09", "end": "2026-12-23"}]


async def test_a_planned_start_during_a_run_is_left_out(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(WAKE - minutes(1))
    await setup_wake()
    started = async_capture_events(hass, EVENT_STARTED)
    await call(hass, "start")
    await move_to(WAKE)
    assert len(started) == 1
    assert levels(light_calls) == [(5, 2200)]
    # The run that was going carries on at its own pace.
    await move_to(WAKE + minutes(1))
    assert levels(light_calls) == [(5, 2200), (15, 2200)]


async def test_each_light_gets_what_it_can_take(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    lights = {
        "light.color_temp": COLOR_TEMP_LIGHT,
        "light.dimmer": {"supported_color_modes": ["brightness"]},
        "light.narrow": {
            "supported_color_modes": ["color_temp"],
            "min_color_temp_kelvin": 2700,
            "max_color_temp_kelvin": 2900,
        },
        "light.color_temp_too": COLOR_TEMP_LIGHT,
    }
    await setup_wake(lights=lights)

    def by_light() -> dict[str, tuple[int, int | None]]:
        found: dict[str, tuple[int, int | None]] = {}
        for sent_call in light_calls["on"]:
            for entity_id in sent_call.data["entity_id"]:
                found[entity_id] = (
                    sent_call.data["brightness_pct"],
                    sent_call.data.get("color_temp_kelvin"),
                )
        return found

    await move_to(WAKE)
    # The first step asks for 2200 K.
    assert by_light() == {
        "light.color_temp": (5, 2200),
        "light.color_temp_too": (5, 2200),
        "light.dimmer": (5, None),
        "light.narrow": (5, 2700),
    }
    # Lights that get the same go in one command.
    assert len(light_calls["on"]) == 3
    assert ["light.color_temp", "light.color_temp_too"] in [
        sent_call.data["entity_id"] for sent_call in light_calls["on"]
    ]

    light_calls["on"].clear()
    await move_to(WAKE + minutes(8))
    # The last step asks for 3000 K.
    assert by_light() == {
        "light.color_temp": (70, 3000),
        "light.color_temp_too": (70, 3000),
        "light.dimmer": (70, None),
        "light.narrow": (70, 2900),
    }

    light_calls["on"].clear()
    await call(hass, "stop")
    # The end state is 2200 K at 40%.
    assert by_light() == {
        "light.color_temp": (40, 2200),
        "light.color_temp_too": (40, 2200),
        "light.dimmer": (40, None),
        "light.narrow": (40, 2700),
    }
    await move_to(WAKE + minutes(8) + seconds(2))
    assert sent(light_calls["off"][0])["entity_id"] == list(lights)


async def test_a_light_that_is_not_there_gets_brightness_only(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(lights={LEFT: COLOR_TEMP_LIGHT})
    hass.states.async_remove(LEFT)
    await move_to(WAKE)
    assert sent(light_calls["on"][0]) == {
        "entity_id": [LEFT],
        "brightness_pct": 5,
        "transition": 10,
    }


async def test_a_light_command_that_fails_does_not_stop_the_run(
    hass: HomeAssistant, freezer, move_to: MoveTo, caplog: pytest.LogCaptureFixture
) -> None:
    # No light services at all: every command fails.
    freezer.move_to(BEFORE)
    hass.states.async_set(LEFT, "off", COLOR_TEMP_LIGHT)
    entry = MockConfigEntry(domain=DOMAIN, title="Wake", data={"lights": [LEFT]})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await move_to(WAKE)
    assert "light.turn_on for light.night_lamp_left failed" in caplog.text
    assert status(hass) == "ramping"
    await move_to(WAKE + minutes(2))
    assert attributes(hass)["step"] == 2


async def test_nothing_starts_before_home_assistant_runs(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    light_calls: LightCalls,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    started = async_capture_events(hass, EVENT_STARTED)

    # Home Assistant comes up at 07:05; the lights are not there yet.
    hass.set_state(CoreState.starting)
    freezer.move_to(WAKE + minutes(5))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    # The entities are there and show the schedule.
    found = hass.states.get("sensor.wake_today")
    assert found is not None and found.state == "2026-12-04T06:00:00+00:00"
    assert not light_calls["on"]
    assert not started

    # Once it runs, the start that was missed is made up for.
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    assert len(started) == 1
    assert levels(light_calls) == [(30, 2500)]
    await move_to(WAKE + minutes(6))
    assert levels(light_calls) == [(30, 2500), (50, 2800)]


async def test_unloading_during_a_run_is_quiet(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    finished = async_capture_events(hass, EVENT_FINISHED)
    await move_to(WAKE)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    # No events, no light commands, and no step from a timer that was left behind.
    await move_to(WAKE + minutes(10))
    assert levels(light_calls) == [(5, 2200)]
    assert not light_calls["off"]
    assert not stopped
    assert not finished


async def test_changing_the_options_during_a_run_ends_it_with_the_old_lights(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    # Saving the options reloads the wake-up light, now with only the right light.
    hass.config_entries.async_update_entry(entry, options={CONF_LIGHTS: [RIGHT]})
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert len(stopped) == 1
    assert stopped[0].data["reason"] == "options"
    assert status(hass) == "scheduled"
    # The lights of the run get their end state and go off, the left one too.
    assert sent(light_calls["on"][-1])["entity_id"] == [LEFT, RIGHT]
    assert levels(light_calls)[-1] == (40, 2200)
    assert [sent(call)["entity_id"] for call in light_calls["off"]] == [[LEFT, RIGHT]]
    count = len(light_calls["on"])
    await move_to(WAKE + minutes(10))
    assert len(light_calls["on"]) == count


async def test_unloading_while_the_lights_go_off_switches_them_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await move_to(WAKE)
    await call(hass, "stop")
    # On the end state, with the off two seconds away.
    assert not light_calls["off"]
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert len(light_calls["off"]) == 1
