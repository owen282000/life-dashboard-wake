"""Adding a wake-up light and changing it under Configure."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData

from custom_components.life_dashboard_wake.config_flow import clean_steps
from custom_components.life_dashboard_wake.const import (
    CONF_DRY_RUN,
    CONF_PRESENCE,
    CONF_RAMP_MODE,
    CONF_RAMP_TIMING,
    CONF_SNOOZE,
    DEFAULT_OPTIONS,
    DOMAIN,
    RAMP_CURVE,
    TIMING_FINISH,
)

from .conftest import LEFT, RIGHT, LightCalls, SetupWake, local


async def test_adding_a_wake_up_light(
    hass: HomeAssistant, freezer, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "user"

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {
            "name": "Bedroom",
            "lights": [LEFT, RIGHT],
            "presence": ["person.owen"],
            "presence_mode": "all",
        },
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Bedroom"
    assert result["data"] == {
        "lights": [LEFT, RIGHT],
        "presence": ["person.owen"],
        "presence_mode": "all",
    }
    # It runs with the defaults: the entities are there and the next wake-up is planned.
    assert hass.states.get("switch.bedroom").state == "on"
    assert hass.states.get("sensor.bedroom_status").state == "scheduled"


async def test_presence_is_optional(hass: HomeAssistant, freezer, light_calls: LightCalls) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Wake", "lights": [LEFT], "presence_mode": "any"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"]["presence"] == []


async def test_a_name_and_a_light_are_needed(hass: HomeAssistant, setup_wake: SetupWake) -> None:
    await setup_wake(title="Wake")
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "  ", "lights": [LEFT], "presence_mode": "any"}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"name": "name_required"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Kids", "lights": [], "presence_mode": "any"}
    )
    assert result["errors"] == {"lights": "lights_required"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Wake", "lights": [LEFT], "presence_mode": "any"}
    )
    assert result["errors"] == {"name": "name_exists"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Kids", "lights": [LEFT], "presence_mode": "any"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY


def _init_input(**changes: Any) -> dict[str, Any]:
    """The first page of Configure as it is shown for a new wake-up light."""
    return {
        "lights": [LEFT, RIGHT],
        "presence_mode": "any",
        "ramp_mode": "steps",
        "ramp_timing": "start_at_wake_time",
        "transition": 10,
        "auto_off": 40,
        "end_state": True,
        "end_kelvin": 2200,
        "end_brightness": 40,
        "stop_on_light_off": True,
        "snooze": 9,
        "after_snooze": "ramp_again",
        "dry_run": False,
        **changes,
    }


def _suggested(result: dict[str, Any]) -> dict[str, Any]:
    return {
        str(key): key.description["suggested_value"]
        for key in result["data_schema"].schema
        if key.description and "suggested_value" in key.description
    }


async def test_configure_shows_the_defaults_of_the_old_package(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["step_id"] == "init"
    assert _suggested(result) == _init_input(presence=[])

    result = await hass.config_entries.options.async_configure(result["flow_id"], _init_input())
    assert result["step_id"] == "steps"
    assert _suggested(result) == {
        "steps": [
            {"brightness": 5, "kelvin": 2200},
            {"brightness": 15, "kelvin": 2200},
            {"brightness": 30, "kelvin": 2500},
            {"brightness": 50, "kelvin": 2800},
            {"brightness": 70, "kelvin": 3000},
        ],
        "step_minutes": 2,
    }


async def test_configure_with_steps(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    hass.states.async_set("binary_sensor.bed", "on")
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        _init_input(
            lights=[LEFT],
            presence=["binary_sensor.bed"],
            presence_mode="all",
            ramp_timing=TIMING_FINISH,
            snooze=5.0,
            dry_run=False,
            transition=4,
        ),
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {
            "steps": [{"brightness": 10.0, "kelvin": 2000.0}, {"brightness": 80, "kelvin": 4000}],
            "step_minutes": 1.5,
        },
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options["lights"] == [LEFT]
    assert entry.options["presence"] == ["binary_sensor.bed"]
    assert entry.options["presence_mode"] == "all"
    assert entry.options["steps"] == [
        {"brightness": 10, "kelvin": 2000},
        {"brightness": 80, "kelvin": 4000},
    ]
    assert entry.options["step_interval"] == 90
    assert entry.options[CONF_SNOOZE] == 5
    assert isinstance(entry.options[CONF_SNOOZE], int)
    assert entry.options[CONF_RAMP_TIMING] == TIMING_FINISH
    # The curve is kept for when the choice goes back to it.
    assert entry.options["curve_duration"] == DEFAULT_OPTIONS["curve_duration"]

    # The wake-up light was loaded again and plans with the new ramp: a minute and a
    # half of steps before 07:00.
    assert hass.states.get("sensor.wake_next").attributes["ramp_start"] == (
        "2026-12-04T05:58:30+00:00"
    )
    await move_to(local("2026-12-04 06:58:30"))
    assert dict(light_calls["on"][0].data) == {
        "entity_id": [LEFT],
        "brightness_pct": 10,
        "color_temp_kelvin": 2000,
        "transition": 4,
    }


async def test_configure_with_a_curve(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], _init_input(ramp_mode=RAMP_CURVE, dry_run=True)
    )
    assert result["step_id"] == "curve"
    assert _suggested(result) == {
        "curve_start_brightness": 5,
        "curve_start_kelvin": 2200,
        "curve_end_brightness": 70,
        "curve_end_kelvin": 3000,
        "curve_duration": 8,
        "curve_interval": 30,
    }
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {
            "curve_start_brightness": 1,
            "curve_start_kelvin": 2000,
            "curve_end_brightness": 100,
            "curve_end_kelvin": 4000,
            "curve_duration": 20,
            "curve_interval": 60,
        },
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options[CONF_RAMP_MODE] == RAMP_CURVE
    assert entry.options[CONF_DRY_RUN] is True
    assert entry.options["curve_duration"] == 20
    status = hass.states.get("sensor.wake_status")
    assert status.attributes["step_count"] == 21
    assert status.attributes["dry_run"] is True


async def test_configure_refuses_steps_that_are_not_steps(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], _init_input(lights=[])
    )
    assert result["errors"] == {"lights": "lights_required"}
    result = await hass.config_entries.options.async_configure(result["flow_id"], _init_input())
    # No steps at all is the one mistake the form itself lets through.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": [], "step_minutes": 2}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"steps": "invalid_steps"}
    # The rest is stopped by the fields of a step.
    for wrong in (
        "5% 2200K",
        [{"brightness": 5}],
        [{"brightness": 0, "kelvin": 2200}],
        [{"brightness": 50, "kelvin": 200}],
        [{"brightness": "bright", "kelvin": 2200}],
        [{"brightness": 50, "kelvin": 2700, "color": "red"}],
    ):
        with pytest.raises(InvalidData):
            await hass.config_entries.options.async_configure(
                result["flow_id"], {"steps": wrong, "step_minutes": 2}
            )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": [{"brightness": 50, "kelvin": 2700}], "step_minutes": 2}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY


async def test_presence_can_be_emptied_under_configure(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    hass.states.async_set("person.owen", "not_home")
    entry = await setup_wake(data={CONF_PRESENCE: ["person.owen"]})
    assert hass.states.get("sensor.wake_next").attributes["presence_ok"] is False

    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert _suggested(result)["presence"] == ["person.owen"]
    # An emptied field is not in what the form sends.
    result = await hass.config_entries.options.async_configure(result["flow_id"], _init_input())
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert entry.options["presence"] == []
    assert hass.states.get("sensor.wake_next").attributes["presence_ok"] is True


@pytest.mark.parametrize(
    "wrong",
    [
        None,
        [],
        "5% 2200K",
        ["5"],
        [{"brightness": 5}],
        [{"brightness": 0, "kelvin": 2200}],
        [{"brightness": 101, "kelvin": 2200}],
        [{"brightness": 50, "kelvin": 200}],
        [{"brightness": "bright", "kelvin": 2200}],
    ],
)
def test_steps_that_are_not_steps(wrong: Any) -> None:
    assert clean_steps(wrong) is None


def test_steps_are_stored_as_whole_numbers() -> None:
    assert clean_steps([{"brightness": 12.0, "kelvin": "2700"}]) == [
        {"brightness": 12, "kelvin": 2700}
    ]
