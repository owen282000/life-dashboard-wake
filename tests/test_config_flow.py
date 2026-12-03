"""Adding a wake-up light and changing it under Configure."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData, section
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.life_dashboard_wake.config_flow import _SECTIONS as SECTIONS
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

# The options 0.1.0 had, which it stored all of.
OLD_OPTIONS = (
    "presence",
    "presence_mode",
    "ramp_mode",
    "steps",
    "step_interval",
    "curve_start_brightness",
    "curve_start_kelvin",
    "curve_end_brightness",
    "curve_end_kelvin",
    "curve_duration",
    "curve_interval",
    "transition",
    "ramp_timing",
    "auto_off",
    "end_state",
    "end_kelvin",
    "end_brightness",
    "stop_on_light_off",
    "snooze",
    "after_snooze",
    "dry_run",
)


async def test_adding_a_wake_up_light(
    hass: HomeAssistant, freezer, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "user"
    # Who of them has to be there is not asked on the first page.
    assert set(map(str, result["data_schema"].schema)) == {"name", "lights", "presence"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"name": "Bedroom", "lights": [LEFT, RIGHT], "presence": ["person.owen"]},
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Bedroom"
    assert result["data"] == {
        "lights": [LEFT, RIGHT],
        "presence": ["person.owen"],
        "presence_mode": "any",
    }
    assert result["result"].version == 1
    assert result["result"].minor_version == 2
    # It runs with the defaults: the entities are there and the next wake-up is planned.
    assert hass.states.get("switch.bedroom").state == "on"
    assert hass.states.get("sensor.bedroom_status").state == "scheduled"


async def test_who_has_to_be_there_is_asked_for_two_or_more(
    hass: HomeAssistant, freezer, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"name": "Bedroom", "lights": [LEFT], "presence": ["person.owen", "person.sam"]},
    )
    assert result["step_id"] == "presence_mode"
    assert _suggested(result) == {"presence_mode": "any"}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"presence_mode": "all"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"]["presence_mode"] == "all"


async def test_presence_is_optional(hass: HomeAssistant, freezer, light_calls: LightCalls) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Wake", "lights": [LEFT]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"]["presence"] == []


async def test_a_name_and_a_light_are_needed(hass: HomeAssistant, setup_wake: SetupWake) -> None:
    await setup_wake(title="Wake")
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "  ", "lights": [LEFT]}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"name": "name_required"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Kids", "lights": []}
    )
    assert result["errors"] == {"lights": "lights_required"}

    # A name that makes the same entity ids is taken too: sensor.wake_status would
    # become sensor.wake_status_2.
    for taken in ("Wake", "wake", " WAKE ", "Wäke", "wake!"):
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"name": taken, "lights": [RIGHT]}
        )
        assert result["errors"] == {"name": "name_exists"}, taken

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Kids", "lights": ["light.kids"]}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY


async def test_a_light_of_another_wake_up_light_gets_a_warning(
    hass: HomeAssistant, setup_wake: SetupWake
) -> None:
    await setup_wake(title="Owen")
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Sam", "lights": [RIGHT, "light.sam"]}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "shared_lights"
    assert result["description_placeholders"] == {"lights": RIGHT, "wakes": "Owen"}
    # It is a warning, not a refusal.
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"]["lights"] == [RIGHT, "light.sam"]


async def test_reconfigure_changes_the_name_and_the_lights(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake(title="Wake", options={"lights": [LEFT], "snooze": 5})
    await setup_wake(title="Kids", lights={"light.kids": {}})
    result = await entry.start_reconfigure_flow(hass)
    assert result["step_id"] == "reconfigure"
    assert _suggested(result) == {"name": "Wake", "lights": [LEFT]}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "kids", "lights": [RIGHT]}
    )
    assert result["errors"] == {"name": "name_exists"}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Bedroom", "lights": []}
    )
    assert result["errors"] == {"lights": "lights_required"}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "Bedroom", "lights": [RIGHT]}
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert entry.title == "Bedroom"
    assert entry.data["lights"] == [RIGHT]
    # The lights chosen here win over those under Configure; the rest stays.
    assert entry.options == {"snooze": 5}
    # The entity ids stay as they were, and so does what the card finds by.
    assert hass.states.get("sensor.wake_status") is not None
    assert hass.states.get("sensor.bedroom_status") is None
    assert entry.runtime_data.lights == [RIGHT]


async def test_reconfigure_keeps_its_own_name_and_warns_for_a_shared_light(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake(title="Wake")
    await setup_wake(title="Kids", lights={"light.kids": {}})
    result = await entry.start_reconfigure_flow(hass)
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"name": "WAKE", "lights": [LEFT, "light.kids"]}
    )
    assert result["step_id"] == "shared_lights"
    assert result["description_placeholders"] == {"lights": "light.kids", "wakes": "Kids"}
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["reason"] == "reconfigure_successful"
    assert entry.title == "WAKE"


def _init_input(**changes: Any) -> dict[str, Any]:
    """The first page of Configure as it is shown for a new wake-up light, in sections."""
    flat = {
        "lights": [LEFT, RIGHT],
        "ramp_mode": "steps",
        "ramp_timing": "start_at_wake_time",
        "dry_run": False,
        "skip_if_light_on": False,
        "sunrise_color": False,
        "transition": 10,
        "auto_off": 40,
        "end_state": True,
        "end_kelvin": 2200,
        "end_brightness": 40,
        "stop_on_light_off": True,
        "control_lights": True,
        "snooze": 9,
        "after_snooze": "ramp_again",
        "notify_services": [],
        **changes,
    }
    shaped: dict[str, Any] = {name: {} for name in SECTIONS}
    for key, value in flat.items():
        section = next((name for name, keys in SECTIONS.items() if key in keys), None)
        if section is None:
            shaped[key] = value
        else:
            shaped[section][key] = value
    return shaped


def _suggested(result: dict[str, Any]) -> dict[str, Any]:
    found: dict[str, Any] = {}
    for key, value in result["data_schema"].schema.items():
        if isinstance(value, section):
            inner = _suggested({"data_schema": value.schema})
            found.update(inner)
        elif key.description and "suggested_value" in key.description:
            found[str(key)] = key.description["suggested_value"]
    return found


async def test_configure_shows_the_defaults_of_the_old_package(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["step_id"] == "init"
    # Who has to be there is left out with fewer than two to choose from.
    expected = _init_input(presence=[], blockers=[], calendar_keyword="")
    flat = {key: value for key, value in expected.items() if key not in SECTIONS}
    for name in SECTIONS:
        flat.update(expected[name])
    assert _suggested(result) == flat
    # Everything but the lights and the build-up starts folded.
    folded = {
        str(key): value.options["collapsed"]
        for key, value in result["data_schema"].schema.items()
        if isinstance(value, section)
    }
    assert folded == dict.fromkeys(SECTIONS, True)

    result = await hass.config_entries.options.async_configure(result["flow_id"], _init_input())
    assert result["step_id"] == "steps"
    # The length of the build-up is shown, so nobody has to work it out.
    assert result["description_placeholders"] == {"count": "5", "duration": "8"}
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
    # Saved as it was: nothing differs from the defaults, so nothing is stored.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options == {}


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
    assert "presence_mode" not in entry.options
    assert entry.options["steps"] == [
        {"brightness": 10, "kelvin": 2000},
        {"brightness": 80, "kelvin": 4000},
    ]
    assert entry.options["step_interval"] == 90
    assert entry.options[CONF_SNOOZE] == 5
    assert isinstance(entry.options[CONF_SNOOZE], int)
    assert entry.options[CONF_RAMP_TIMING] == TIMING_FINISH
    assert entry.options["transition"] == 4
    # Only what differs is stored; the curve keeps its defaults for when the choice
    # goes back to it.
    assert set(entry.options) == {
        "lights",
        "presence",
        "steps",
        "step_interval",
        CONF_SNOOZE,
        CONF_RAMP_TIMING,
        "transition",
    }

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
    assert result["description_placeholders"] == {"count": "17", "duration": "8"}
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
    assert isinstance(entry.options["curve_duration"], int)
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


async def test_who_has_to_be_there_under_configure(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    # A second one chosen: the question comes on a page of its own.
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], _init_input(presence=["person.owen", "person.sam"])
    )
    assert result["step_id"] == "presence_mode"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"presence_mode": "all"}
    )
    assert result["step_id"] == "steps"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert entry.options == {"presence": ["person.owen", "person.sam"], "presence_mode": "all"}

    # With two there already, it is in the section itself.
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert _suggested(result)["presence_mode"] == "all"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        _init_input(presence=["person.owen", "person.sam"], presence_mode="any"),
    )
    assert result["step_id"] == "steps"


async def test_configure_the_new_options_and_empty_them_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    chosen = {
        "blockers": ["input_boolean.day_off"],
        "skip_if_light_on": True,
        "phone_alarm": "sensor.phone_next_alarm",
        "calendar": "calendar.shifts",
        "calendar_keyword": "  Night ",
        "control_lights": False,
    }
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], _init_input(**chosen)
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert entry.options == {**chosen, "calendar_keyword": "Night"}
    assert hass.states.get("sensor.wake_next").attributes["control_lights"] is False

    # Emptied fields are left out of what the form sends, and still win.
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert _suggested(result)["calendar"] == "calendar.shifts"
    result = await hass.config_entries.options.async_configure(result["flow_id"], _init_input())
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert entry.options == {}


async def test_an_entry_of_the_first_version_keeps_only_its_changes(
    hass: HomeAssistant, freezer, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    hass.states.async_set(LEFT, "off")
    # 0.1.0 stored every option, the defaults too.
    frozen = {key: value for key, value in DEFAULT_OPTIONS.items() if key in OLD_OPTIONS}
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Wake",
        data={"lights": [LEFT], "presence": [], "presence_mode": "any"},
        options={**frozen, "lights": [LEFT], CONF_SNOOZE: 5},
        version=1,
        minor_version=1,
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.minor_version == 2
    assert entry.options == {CONF_SNOOZE: 5}


async def test_an_entry_of_a_newer_version_is_refused(
    hass: HomeAssistant, light_calls: LightCalls
) -> None:
    entry = MockConfigEntry(domain=DOMAIN, title="Wake", data={"lights": [LEFT]}, version=2)
    entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.MIGRATION_ERROR


async def test_configure_the_sunrise_colors(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], _init_input(sunrise_color=True)
    )
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options == {"sunrise_color": True}
    assert entry.runtime_data.ramp.steps[0].hs_color == (0.0, 100.0)
