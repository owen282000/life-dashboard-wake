"""Lights that drop out, hang, are gone, are shared, or are left to an automation."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.helpers import issue_registry as ir
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_capture_events

from custom_components.life_dashboard_wake.const import (
    CONF_CONTROL_LIGHTS,
    CONF_SUNRISE_COLOR,
    DOMAIN,
    EVENT_STARTED,
    EVENT_STEP,
    EVENT_STOPPED,
)

from .conftest import (
    COLOR_TEMP_LIGHT,
    LEFT,
    RIGHT,
    LightCalls,
    MoveTo,
    SetupWake,
    local,
    sent,
)

STATUS = "sensor.wake_status"
WAKE = local("2026-12-04 07:00:00")
BEFORE = local("2026-12-03 18:00:00")


def minutes(count: float) -> timedelta:
    return timedelta(minutes=count)


def turn(hass: HomeAssistant, entity_id: str, to: str, context: Context | None = None) -> None:
    hass.states.async_set(entity_id, to, COLOR_TEMP_LIGHT, context=context or Context())


def status_of(hass: HomeAssistant, entity_id: str = STATUS) -> str:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.state


def unavailable(hass: HomeAssistant) -> list[str]:
    found = hass.states.get(STATUS)
    assert found is not None
    return list(found.attributes["unavailable_lights"])


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


async def test_a_light_that_comes_back_gets_the_step_it_should_be_on(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    hass.states.async_set(LEFT, "unavailable", COLOR_TEMP_LIGHT)
    await hass.async_block_till_done()
    assert unavailable(hass) == [LEFT]
    started = async_capture_events(hass, EVENT_STARTED)

    await move_to(WAKE)
    assert started[0].data["unavailable_lights"] == [LEFT]
    await move_to(WAKE + minutes(4))
    count = len(light_calls["on"])

    # Back as off: it gets the third step straight away, and only it.
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert len(light_calls["on"]) == count + 1
    assert sent(light_calls["on"][-1]) == {
        "entity_id": [LEFT],
        "brightness_pct": 30,
        "color_temp_kelvin": 2500,
        "transition": 10,
    }
    assert unavailable(hass) == []

    # Back as on after dropping out once more: the same.
    turn(hass, LEFT, "unavailable")
    turn(hass, LEFT, "on")
    await hass.async_block_till_done()
    assert len(light_calls["on"]) == count + 2
    assert status_of(hass) == "ramping"


async def test_a_light_that_comes_back_outside_a_run_gets_nothing(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    turn(hass, LEFT, "unavailable")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert not light_calls["on"]


async def test_a_light_that_comes_back_during_a_snooze_waits(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    await move_to(WAKE)
    await call(hass, "snooze")
    count = len(light_calls["on"])
    turn(hass, LEFT, "unavailable")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert len(light_calls["on"]) == count


async def test_a_light_that_is_gone_or_long_unavailable_raises_a_repair(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    registry = ir.async_get(hass)
    missing = f"{entry.entry_id}_missing_lights"
    long_gone = f"{entry.entry_id}_unavailable_lights"
    assert registry.async_get_issue(DOMAIN, missing) is None

    # Removed from Home Assistant: an issue right away.
    hass.states.async_remove(LEFT)
    await hass.async_block_till_done()
    issue = registry.async_get_issue(DOMAIN, missing)
    assert issue is not None
    assert issue.translation_key == "missing_lights"
    assert issue.translation_placeholders == {"name": "Wake", "lights": LEFT}
    assert unavailable(hass) == [LEFT]

    # Unavailable: only after an hour, at the next check.
    turn(hass, RIGHT, "unavailable")
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, long_gone) is None
    await move_to(BEFORE + minutes(70))
    issue = registry.async_get_issue(DOMAIN, long_gone)
    assert issue is not None
    assert issue.translation_placeholders == {"name": "Wake", "lights": RIGHT}

    # Both back: both issues go by themselves.
    turn(hass, LEFT, "off")
    turn(hass, RIGHT, "off")
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, missing) is None
    assert registry.async_get_issue(DOMAIN, long_gone) is None


async def test_the_repairs_go_with_the_wake_up_light(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    hass.states.async_remove(LEFT)
    await hass.async_block_till_done()
    registry = ir.async_get(hass)
    assert registry.async_get_issue(DOMAIN, f"{entry.entry_id}_missing_lights") is not None
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert registry.async_get_issue(DOMAIN, f"{entry.entry_id}_missing_lights") is None
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, f"{entry.entry_id}_missing_lights") is not None
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, f"{entry.entry_id}_missing_lights") is None


@pytest.fixture
def slow_lights(hass: HomeAssistant) -> tuple[list[ServiceCall], asyncio.Event]:
    """Light services that hold every call until they are let go."""
    calls: list[ServiceCall] = []
    release = asyncio.Event()

    async def handle(call: ServiceCall) -> None:
        calls.append(call)
        await release.wait()

    hass.services.async_register("light", "turn_on", handle)
    hass.services.async_register("light", "turn_off", handle)
    return calls, release


async def test_a_light_that_hangs_only_gets_the_newest_command(
    hass: HomeAssistant,
    freezer,
    move_to: MoveTo,
    slow_lights: tuple[list[ServiceCall], asyncio.Event],
) -> None:
    calls, release = slow_lights
    freezer.move_to(BEFORE)
    hass.states.async_set(LEFT, "off", COLOR_TEMP_LIGHT)
    entry = MockConfigEntry(domain=DOMAIN, title="Wake", data={"lights": [LEFT]})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    # Six seconds from the first step to the last: all within the time a light gets.
    await call(hass, "start", duration=0.1)
    assert [call.data["brightness_pct"] for call in calls] == [5]
    # Three steps while the first command hangs: they wait, and only the last counts.
    for step in range(1, 4):
        await move_to(BEFORE + timedelta(seconds=1.5 * step))
    assert len(calls) == 1
    assert status_of(hass) == "ramping"
    release.set()
    await hass.async_block_till_done(wait_background_tasks=True)
    assert [call.data["brightness_pct"] for call in calls] == [5, 50]


async def test_a_light_that_does_not_answer_times_out(
    hass: HomeAssistant,
    freezer,
    move_to: MoveTo,
    slow_lights: tuple[list[ServiceCall], asyncio.Event],
    caplog: pytest.LogCaptureFixture,
) -> None:
    calls, _release = slow_lights
    freezer.move_to(BEFORE)
    hass.states.async_set(LEFT, "off", COLOR_TEMP_LIGHT)
    entry = MockConfigEntry(domain=DOMAIN, title="Wake", data={"lights": [LEFT]})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await call(hass, "start")
    assert entry.runtime_data._tasks
    await move_to(BEFORE + timedelta(seconds=16))
    assert "did not answer light.turn_on within 15 seconds" in caplog.text
    assert not entry.runtime_data._tasks
    assert status_of(hass) == "ramping"
    # The next step goes out as usual.
    await move_to(BEFORE + minutes(2))
    assert [call.data["brightness_pct"] for call in calls] == [5, 15]
    await move_to(BEFORE + minutes(2) + timedelta(seconds=16))


async def test_unloading_waits_a_little_for_a_light_that_hangs(
    hass: HomeAssistant,
    freezer,
    move_to: MoveTo,
    slow_lights: tuple[list[ServiceCall], asyncio.Event],
    caplog: pytest.LogCaptureFixture,
) -> None:
    freezer.move_to(BEFORE)
    hass.states.async_set(LEFT, "off", COLOR_TEMP_LIGHT)
    entry = MockConfigEntry(domain=DOMAIN, title="Wake", data={"lights": [LEFT]})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await call(hass, "start")
    unload = hass.async_create_task(hass.config_entries.async_unload(entry.entry_id))
    await asyncio.sleep(0)
    assert not unload.done()
    # A hanging light holds the unload up for at most the time a light gets.
    await move_to(BEFORE + timedelta(seconds=31))
    assert await unload
    assert "did not answer" in caplog.text


async def test_two_wake_up_lights_on_one_light_do_not_fight_over_it(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    owen = await setup_wake(title="Owen")
    # Sam shares the right lamp and has one of his own, and wakes four minutes later.
    sam = await setup_wake(title="Sam", lights={RIGHT: COLOR_TEMP_LIGHT, "light.sam": {}})
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await call(hass, "set_exception", config_entry=sam.entry_id, date="2026-12-04", shift_minutes=4)

    await move_to(WAKE)
    turn(hass, LEFT, "on", light_calls["on"][0].context)
    turn(hass, RIGHT, "on", light_calls["on"][0].context)
    await move_to(WAKE + minutes(4))
    # Owen's run is at 30% on both; Sam starts at 5% on his own lamp only.
    sam_calls = [sent(c) for c in light_calls["on"] if "light.sam" in c.data["entity_id"]]
    assert sam_calls[0]["entity_id"] == ["light.sam"]
    assert sam_calls[0]["brightness_pct"] == 5
    assert all(
        sent(c)["brightness_pct"] >= 30
        for c in light_calls["on"][2:]
        if RIGHT in c.data["entity_id"]
    )

    # Owen stops: the end state and the off leave the shared lamp to Sam, who sends it
    # his own step.
    light_calls["on"].clear()
    await call(hass, "stop", config_entry=owen.entry_id)
    assert [sent(c)["entity_id"] for c in light_calls["on"]] == [[LEFT], [RIGHT]]
    assert sent(light_calls["on"][1])["brightness_pct"] == 5
    await move_to(WAKE + minutes(4) + timedelta(seconds=2))
    assert [sent(c)["entity_id"] for c in light_calls["off"]] == [[LEFT]]
    assert [event.data["name"] for event in stopped] == ["Owen"]
    assert status_of(hass, "sensor.sam_status") == "ramping"


async def test_an_off_from_another_wake_up_light_is_not_someone_switching_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    owen = await setup_wake(title="Owen", lights={LEFT: COLOR_TEMP_LIGHT})
    sam = await setup_wake(title="Sam", lights={RIGHT: COLOR_TEMP_LIGHT})
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await call(hass, "start", config_entry=sam.entry_id)
    turn(hass, RIGHT, "on")
    await call(hass, "start", config_entry=owen.entry_id)
    # Owen's own command reaches Sam's lamp too, as with a group or a scene.
    owen_context = light_calls["on"][-1].context
    turn(hass, RIGHT, "off", owen_context)
    await hass.async_block_till_done()
    assert not stopped
    assert status_of(hass, "sensor.sam_status") == "ramping"


async def test_without_control_of_the_lights_only_the_events_go(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_CONTROL_LIGHTS: False})
    steps = async_capture_events(hass, EVENT_STEP)
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    await move_to(WAKE + minutes(2))
    assert [event.data["brightness"] for event in steps] == [5, 15]
    assert steps[0].data["dry_run"] is False
    # An automation sets the lamp and switches it off: that is not someone waking up.
    turn(hass, LEFT, "on")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert not stopped
    await move_to(WAKE + minutes(48))
    assert status_of(hass) == "scheduled"
    assert not light_calls["on"]
    assert not light_calls["off"]


async def test_a_light_outside_the_run_coming_back_gets_nothing(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake()
    hass.states.async_set("light.desk", "off")
    await call(hass, "start", lights=["light.desk"])
    count = len(light_calls["on"])
    turn(hass, LEFT, "unavailable")
    turn(hass, LEFT, "off")
    await hass.async_block_till_done()
    assert len(light_calls["on"]) == count


async def test_the_auto_off_with_every_light_off_already_sends_nothing(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={"stop_on_light_off": False})
    await move_to(WAKE)
    for light in (LEFT, RIGHT):
        turn(hass, light, "on")
    await move_to(WAKE + minutes(8))
    for light in (LEFT, RIGHT):
        turn(hass, light, "off")
    count = len(light_calls["on"])
    await move_to(WAKE + minutes(48))
    await move_to(WAKE + minutes(49))
    assert status_of(hass) == "scheduled"
    assert len(light_calls["on"]) == count
    assert not light_calls["off"]


async def test_color_lights_get_a_sunrise_and_the_others_their_steps(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, light_calls: LightCalls
) -> None:
    freezer.move_to(BEFORE)
    color = {**COLOR_TEMP_LIGHT, "supported_color_modes": ["color_temp", "xy"]}
    await setup_wake(
        options={CONF_SUNRISE_COLOR: True},
        lights={
            LEFT: color,
            RIGHT: COLOR_TEMP_LIGHT,
            "light.plain": {"supported_color_modes": ["brightness"]},
        },
    )
    steps = async_capture_events(hass, EVENT_STEP)
    await move_to(WAKE)
    by_light = {tuple(call.data["entity_id"]): sent(call) for call in light_calls["on"]}
    assert by_light[(LEFT,)] == {
        "entity_id": [LEFT],
        "brightness_pct": 5,
        "hs_color": (0.0, 100.0),
        "transition": 10,
    }
    assert by_light[(RIGHT,)]["color_temp_kelvin"] == 2200
    assert by_light[("light.plain",)] == {
        "entity_id": ["light.plain"],
        "brightness_pct": 5,
        "transition": 10,
    }
    assert steps[0].data["hs_color"] == [0.0, 100.0]
    status = hass.states.get(STATUS)
    assert status is not None
    assert status.attributes["hs_color"] == [0.0, 100.0]
    next_wake = hass.states.get("sensor.wake_next")
    assert next_wake is not None
    assert next_wake.attributes["sunrise_color"] is True
    assert next_wake.attributes["ramp_steps"][1]["hs_color"] == [22.0, 100.0]

    # Past the first half the color light gets the color temperature again.
    light_calls["on"].clear()
    await move_to(WAKE + minutes(6))
    left = [sent(call) for call in light_calls["on"] if LEFT in call.data["entity_id"]]
    assert left[-1]["color_temp_kelvin"] == 2800
    assert "hs_color" not in left[-1]
    assert steps[-1].data["hs_color"] is None
