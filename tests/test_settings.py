"""The settings the card reads and writes: get_settings and configure.

The options of the config entry stay the only place the settings live; these actions read
them and change them as Configure does, with the same checks, and only an administrator
may change them.
"""

from __future__ import annotations

from typing import Any

import pytest
import voluptuous as vol
from homeassistant.auth.models import User
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import Context, Event, HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.life_dashboard_wake.const import (
    CONF_STEP_INTERVAL,
    CONF_STEPS,
    DEFAULT_STEPS,
    DOMAIN,
    EVENT_STOPPED,
)

from .conftest import LEFT, RIGHT, LightCalls, SetupWake, local

STATUS = "sensor.wake_status"
NEXT = "sensor.wake_next"

DEFAULTS: dict[str, Any] = {
    "lights": [LEFT, RIGHT],
    "ramp_mode": "steps",
    "steps": [dict(step) for step in DEFAULT_STEPS],
    "step_minutes": 2,
    "curve_start_brightness": 5,
    "curve_start_kelvin": 2200,
    "curve_end_brightness": 70,
    "curve_end_kelvin": 3000,
    "curve_duration": 8,
    "curve_interval": 30,
    "ramp_timing": "start_at_wake_time",
    "transition": 10,
    "auto_off": 40,
    "end_state": True,
    "end_kelvin": 2200,
    "end_brightness": 40,
    "stop_on_light_off": True,
    "sunrise_color": False,
    "snooze": 9,
    "after_snooze": "ramp_again",
    "control_lights": True,
    "presence": [],
    "presence_mode": "any",
    "blockers": [],
    "skip_if_light_on": False,
    "phone_alarm": None,
    "calendar": None,
    "calendar_keyword": "",
    "notify_services": [],
    "dry_run": False,
}


async def get_settings(hass: HomeAssistant, user: User | None = None, **data: Any) -> Any:
    return await hass.services.async_call(
        DOMAIN,
        "get_settings",
        data,
        blocking=True,
        return_response=True,
        context=Context(user_id=user.id) if user else None,
    )


async def configure(hass: HomeAssistant, user: User | None = None, **data: Any) -> Any:
    response = await hass.services.async_call(
        DOMAIN,
        "configure",
        data,
        blocking=True,
        return_response=True,
        context=Context(user_id=user.id) if user else None,
    )
    await hass.async_block_till_done()
    return response


def attribute(hass: HomeAssistant, entity_id: str, name: str) -> Any:
    found = hass.states.get(entity_id)
    assert found is not None
    return found.attributes.get(name)


async def test_get_settings_answers_with_the_defaults(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, hass_read_only_user: User
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert await get_settings(hass) == DEFAULTS
    # Reading is for everyone.
    assert await get_settings(hass, hass_read_only_user) == DEFAULTS


async def test_get_settings_shows_what_configure_set(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake(options={CONF_STEP_INTERVAL: 90, "auto_off": 0, "ramp_mode": "curve"})
    settings = await get_settings(hass)
    assert settings["step_minutes"] == 1.5
    assert settings["auto_off"] == 0
    assert settings["ramp_mode"] == "curve"


async def test_configure_changes_only_what_it_is_given(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake(options={"snooze": 15})
    answer = await configure(hass, auto_off=20)
    assert answer == {**DEFAULTS, "auto_off": 20, "snooze": 15}
    # Only what differs from the defaults is stored, as Configure does.
    assert dict(entry.options) == {"auto_off": 20, "snooze": 15}
    assert attribute(hass, NEXT, "hold_minutes") == 20

    # Back to the default: it leaves the options.
    await configure(hass, snooze=9)
    assert dict(entry.options) == {"auto_off": 20}


async def test_configure_the_steps_and_the_time_between_them(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    steps = [
        {"brightness": 5, "kelvin": 2200},
        {"brightness": 10.0, "kelvin": 2200},
        {"brightness": 20, "kelvin": "2300"},
        {"brightness": 35, "kelvin": 2500},
        {"brightness": 50, "kelvin": 2700},
        {"brightness": 70, "kelvin": 3000},
    ]
    answer = await configure(hass, ramp_mode="steps", steps=steps, step_minutes=3)
    assert answer["steps"][1] == {"brightness": 10, "kelvin": 2200}
    assert answer["steps"][2] == {"brightness": 20, "kelvin": 2300}
    assert answer["step_minutes"] == 3
    assert entry.options[CONF_STEP_INTERVAL] == 180
    assert len(entry.options[CONF_STEPS]) == 6
    assert attribute(hass, NEXT, "ramp_minutes") == 15

    # The default steps again are not stored.
    await configure(hass, steps=[dict(step) for step in DEFAULT_STEPS], step_minutes=2)
    assert dict(entry.options) == {}


async def test_configure_a_curve_and_the_lights(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    answer = await configure(
        hass,
        lights=[LEFT],
        ramp_mode="curve",
        curve_duration=15,
        curve_start_brightness=2,
        curve_end_kelvin=3500,
    )
    assert answer["lights"] == [LEFT]
    assert answer["curve_duration"] == 15
    assert dict(entry.options) == {
        "lights": [LEFT],
        "ramp_mode": "curve",
        "curve_duration": 15,
        "curve_start_brightness": 2,
        "curve_end_kelvin": 3500,
    }
    # Whole numbers are stored as such.
    assert isinstance(entry.options["curve_duration"], int)
    assert attribute(hass, NEXT, "ramp_minutes") == 15


@pytest.mark.parametrize(
    "data",
    [
        {"auto_off": 241},
        {"snooze": 0},
        {"step_minutes": 0.25},
        {"curve_interval": 4},
        {"end_kelvin": 900},
        {"curve_end_brightness": 101},
        {"ramp_mode": "fast"},
        {"after_snooze": "never"},
        {"steps": [{"brightness": 0, "kelvin": 2200}]},
        {"steps": [{"brightness": 50}]},
        {"steps": "bright"},
        {"lights": ["switch.night_lamp"]},
        {"lights": "not an entity"},
        {"lights": ["not an entity"]},
        {"brightness": 50},
        {"presence": ["light.bedside_left"]},
        {"presence": "person.owen"},
        {"presence_mode": "most"},
        {"blockers": ["light.bedside_left"]},
        {"blockers": ["input_boolean"]},
        {"skip_if_light_on": "maybe"},
        {"phone_alarm": "calendar.work"},
        {"phone_alarm": ["sensor.pixel_next_alarm"]},
        {"calendar": "sensor.pixel_next_alarm"},
        {"calendar_keyword": ["Off"]},
        {"control_lights": "sometimes"},
        {"notify_services": "notify.mobile_app_pixel"},
        {"notify_services": ["light.turn_on"]},
        {"notify_services": ["notify.Not a service"]},
        {"dry_run": "half"},
    ],
)
async def test_configure_refuses_what_configure_refuses(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, data: dict[str, Any]
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    with pytest.raises(vol.Invalid):
        await configure(hass, **data)
    assert dict(entry.options) == {}


@pytest.mark.parametrize(
    ("data", "key"),
    [
        ({"lights": []}, "lights_required"),
        ({"steps": []}, "invalid_steps"),
    ],
)
async def test_configure_says_what_is_wrong_in_words(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, data: dict[str, Any], key: str
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    with pytest.raises(ServiceValidationError) as raised:
        await configure(hass, **data)
    assert raised.value.translation_key == key
    assert raised.value.translation_domain == DOMAIN
    assert dict(entry.options) == {}


async def test_only_an_administrator_may_configure(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    hass_admin_user: User,
    hass_read_only_user: User,
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()

    with pytest.raises(ServiceValidationError) as raised:
        await configure(hass, hass_read_only_user, auto_off=10)
    assert raised.value.translation_key == "admin_only"
    assert dict(entry.options) == {}

    # The check comes before anything else, so a user who may not gets no hint either.
    with pytest.raises(ServiceValidationError) as raised:
        await configure(hass, hass_read_only_user, lights=[])
    assert raised.value.translation_key == "admin_only"

    await configure(hass, hass_admin_user, auto_off=10)
    assert dict(entry.options) == {"auto_off": 10}

    # An automation or a script without a user may.
    await configure(hass, auto_off=15)
    assert dict(entry.options) == {"auto_off": 15}

    # A user that does not exist may not.
    with pytest.raises(Unauthorized):
        await hass.services.async_call(
            DOMAIN,
            "configure",
            {"auto_off": 20},
            blocking=True,
            return_response=True,
            context=Context(user_id="nobody"),
        )
    assert dict(entry.options) == {"auto_off": 15}


async def test_configure_loads_the_wake_up_light_again(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    before = entry.runtime_data
    await configure(hass, auto_off=25)
    assert entry.state is ConfigEntryState.LOADED
    assert entry.runtime_data is not before
    assert entry.runtime_data.options["auto_off"] == 25

    # Nothing that changes: no reload.
    same = entry.runtime_data
    await configure(hass, auto_off=25, snooze=9)
    assert entry.runtime_data is same


async def test_configure_ends_a_wake_up_that_is_going(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    stopped: list[Event] = []

    @callback
    def record(event: Event) -> None:
        stopped.append(event)

    hass.bus.async_listen(EVENT_STOPPED, record)
    await hass.services.async_call(DOMAIN, "start", {}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(STATUS).state == "ramping"

    # A change that is no change leaves it going.
    await configure(hass, auto_off=40)
    assert hass.states.get(STATUS).state == "ramping"
    assert not stopped

    caller = Context()
    await hass.services.async_call(
        DOMAIN, "configure", {"auto_off": 30}, blocking=True, return_response=True, context=caller
    )
    await hass.async_block_till_done()
    assert hass.states.get(STATUS).state == "scheduled"
    assert len(stopped) == 1
    assert stopped[0].data["reason"] == "options"
    # The logbook can tell that the change ended it.
    assert stopped[0].context.parent_id == caller.id
    # The lights got their end state and went off.
    assert light_calls["off"]
    assert attribute(hass, NEXT, "hold_minutes") == 30


async def test_configure_aims_at_one_of_two(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    bedroom: MockConfigEntry = await setup_wake(title="Bedroom")
    kids: MockConfigEntry = await setup_wake(title="Kids", lights={"light.kids": {}})
    with pytest.raises(ServiceValidationError) as raised:
        await configure(hass, auto_off=5)
    assert raised.value.translation_key == "choose_a_wake"

    answer = await configure(hass, config_entry=kids.entry_id, auto_off=5)
    assert answer["lights"] == ["light.kids"]
    assert dict(kids.options) == {"auto_off": 5}
    assert dict(bedroom.options) == {}

    settings = await get_settings(hass, entity_id="switch.bedroom")
    assert settings["auto_off"] == 40


async def test_configure_when_it_does_not_go(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    answer = await configure(
        hass,
        presence=["person.owen", "person.sanne", "person.owen"],
        presence_mode="all",
        blockers=["input_boolean.day_off"],
        skip_if_light_on=True,
    )
    assert answer["presence"] == ["person.owen", "person.sanne"]
    assert answer["presence_mode"] == "all"
    assert answer["blockers"] == ["input_boolean.day_off"]
    assert answer["skip_if_light_on"] is True
    assert dict(entry.options) == {
        "presence": ["person.owen", "person.sanne"],
        "presence_mode": "all",
        "blockers": ["input_boolean.day_off"],
        "skip_if_light_on": True,
    }
    assert entry.runtime_data.options["presence"] == ["person.owen", "person.sanne"]

    # An empty list takes them away again, and the defaults are not stored.
    answer = await configure(hass, presence=[], blockers=[], presence_mode="any")
    assert answer["presence"] == []
    assert answer["blockers"] == []
    assert dict(entry.options) == {"skip_if_light_on": True}


async def test_configure_takes_away_presence_chosen_when_adding(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake(data={"presence": ["person.owen"]})
    assert (await get_settings(hass))["presence"] == ["person.owen"]
    answer = await configure(hass, presence=[])
    assert answer["presence"] == []
    # It differs from what was set when adding, so it is stored.
    assert dict(entry.options) == {"presence": []}
    attributes = hass.states.get(NEXT)
    assert attributes is not None
    assert attributes.attributes["presence_ok"] is True


async def test_configure_the_phone_and_the_calendar(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    answer = await configure(
        hass,
        phone_alarm="sensor.pixel_next_alarm",
        calendar="calendar.roster",
        calendar_keyword="  Off ",
    )
    assert answer["phone_alarm"] == "sensor.pixel_next_alarm"
    assert answer["calendar"] == "calendar.roster"
    assert answer["calendar_keyword"] == "Off"
    assert dict(entry.options) == {
        "phone_alarm": "sensor.pixel_next_alarm",
        "calendar": "calendar.roster",
        "calendar_keyword": "Off",
    }

    # None or an empty text takes them away; the defaults are not stored.
    answer = await configure(hass, phone_alarm=None, calendar="", calendar_keyword="")
    assert answer["phone_alarm"] is None
    assert answer["calendar"] is None
    assert answer["calendar_keyword"] == ""
    assert dict(entry.options) == {}


async def test_configure_the_lights_their_behavior_and_test_mode(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, light_calls: LightCalls
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    answer = await configure(
        hass, control_lights=False, stop_on_light_off=False, sunrise_color=True, dry_run=True
    )
    assert [answer[key] for key in ("control_lights", "stop_on_light_off", "dry_run")] == [
        False,
        False,
        True,
    ]
    assert dict(entry.options) == {
        "control_lights": False,
        "stop_on_light_off": False,
        "sunrise_color": True,
        "dry_run": True,
    }
    assert attribute(hass, NEXT, "dry_run") is True
    assert attribute(hass, NEXT, "control_lights") is False

    # Test mode on its own, as the card switches it.
    await configure(hass, dry_run=False)
    assert attribute(hass, NEXT, "dry_run") is False
    assert "dry_run" not in entry.options


async def test_configure_the_phones_for_the_notification(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    answer = await configure(
        hass,
        notify_services=[
            "notify.mobile_app_pixel",
            "mobile_app_iphone_van_owen",
            " ",
            "notify.mobile_app_pixel",
        ],
    )
    # As Configure stores them: with notify. in front, each once, blanks left out.
    assert answer["notify_services"] == [
        "notify.mobile_app_pixel",
        "notify.mobile_app_iphone_van_owen",
    ]
    assert entry.options["notify_services"] == answer["notify_services"]

    answer = await configure(hass, notify_services=[])
    assert answer["notify_services"] == []
    assert dict(entry.options) == {}


async def test_configure_everything_at_once_as_the_card_saves_it(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    changed = {
        **DEFAULTS,
        "lights": [LEFT],
        "ramp_timing": "finish_at_wake_time",
        "transition": 5,
        "presence": ["person.owen"],
        "phone_alarm": "sensor.pixel_next_alarm",
        "auto_off": 0,
        "end_state": False,
        "snooze": 5,
        "after_snooze": "restore",
        "notify_services": ["notify.mobile_app_pixel"],
    }
    assert await configure(hass, **changed) == changed
    # What equals the defaults is left out.
    assert set(entry.options) == {
        "lights",
        "ramp_timing",
        "transition",
        "presence",
        "phone_alarm",
        "auto_off",
        "end_state",
        "snooze",
        "after_snooze",
        "notify_services",
    }
    assert await get_settings(hass) == changed
