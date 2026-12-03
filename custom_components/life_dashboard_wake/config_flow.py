"""Config flow for Life Dashboard Wake.

Adding a wake-up light asks for a name, the lights, and optionally who has to be
there; who of them counts is only asked when there is more than one. Everything about
the ramp is an option with a sensible default: five steps from warm and dim to bright,
starting at the wake time. Reconfigure changes the name and the lights.

Configure has two pages. The first holds the lights and the way the light builds up at
the top, and the rest in sections that start folded: when the wake-up does not go,
where the wake time can come from besides the schedule, what the lights do, the snooze
and the notification on the phone. The second page is the build-up itself, as a list
of steps or as a curve.
Saving reloads the wake-up light, which plans again. Only what differs from the
defaults is stored, so a better default later reaches everyone who never changed it.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    SOURCE_RECONFIGURE,
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.selector import (
    BooleanSelector,
    EntitySelector,
    EntitySelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    ObjectSelector,
    ObjectSelectorConfig,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
)
from homeassistant.util import slugify

from .alarm import settings_of
from .const import (
    AFTER_SNOOZE_RAMP,
    AFTER_SNOOZE_RESTORE,
    CONF_AFTER_SNOOZE,
    CONF_AUTO_OFF,
    CONF_BLOCKERS,
    CONF_CALENDAR,
    CONF_CALENDAR_KEYWORD,
    CONF_CONTROL_LIGHTS,
    CONF_CURVE_DURATION,
    CONF_CURVE_END_BRIGHTNESS,
    CONF_CURVE_END_KELVIN,
    CONF_CURVE_INTERVAL,
    CONF_CURVE_START_BRIGHTNESS,
    CONF_CURVE_START_KELVIN,
    CONF_DRY_RUN,
    CONF_END_BRIGHTNESS,
    CONF_END_KELVIN,
    CONF_END_STATE,
    CONF_LIGHTS,
    CONF_NOTIFY,
    CONF_PHONE_ALARM,
    CONF_PRESENCE,
    CONF_PRESENCE_MODE,
    CONF_RAMP_MODE,
    CONF_RAMP_TIMING,
    CONF_SKIP_IF_LIGHT_ON,
    CONF_SNOOZE,
    CONF_STEP_INTERVAL,
    CONF_STEPS,
    CONF_STOP_ON_LIGHT_OFF,
    CONF_SUNRISE_COLOR,
    CONF_TRANSITION,
    DEFAULT_NAME,
    DEFAULT_OPTIONS,
    DOMAIN,
    PRESENCE_ALL,
    PRESENCE_ANY,
    RAMP_CURVE,
    RAMP_STEPS,
    STEP_BRIGHTNESS,
    STEP_KELVIN,
    TIMING_FINISH,
    TIMING_START,
)
from .notifications import NOTIFY_DOMAIN, notify_service
from .ramp import build_ramp

# The interval between steps is kept in seconds and asked in minutes.
CONF_STEP_MINUTES = "step_minutes"

# The folded sections of the first page of Configure.
SECTION_CONDITIONS = "conditions"
SECTION_SOURCES = "sources"
SECTION_LIGHTS = "light_behavior"
SECTION_SNOOZE = "snoozing"
SECTION_NOTIFY = "notifications"

# The notify services of the Home Assistant app start with this.
MOBILE_APP_PREFIX = "mobile_app_"

MIN_KELVIN = 1000
MAX_KELVIN = 10000

_LIGHTS = EntitySelector(EntitySelectorConfig(domain="light", multiple=True))
_PRESENCE = EntitySelector(
    EntitySelectorConfig(
        domain=["person", "device_tracker", "zone", "binary_sensor"], multiple=True
    )
)
_BLOCKERS = EntitySelector(
    EntitySelectorConfig(
        domain=[
            "binary_sensor",
            "input_boolean",
            "switch",
            "person",
            "device_tracker",
            "group",
        ],
        multiple=True,
    )
)
_CALENDAR = EntitySelector(EntitySelectorConfig(domain="calendar"))
_PHONE_ALARM = EntitySelector(EntitySelectorConfig(domain="sensor", device_class="timestamp"))


def _select(key: str, options: list[str]) -> SelectSelector:
    return SelectSelector(
        SelectSelectorConfig(options=options, translation_key=key, mode=SelectSelectorMode.LIST)
    )


def _number(low: float, high: float, unit: str, step: float = 1) -> NumberSelector:
    return NumberSelector(
        NumberSelectorConfig(
            min=low, max=high, step=step, unit_of_measurement=unit, mode=NumberSelectorMode.BOX
        )
    )


_PRESENCE_MODE = _select(CONF_PRESENCE_MODE, [PRESENCE_ANY, PRESENCE_ALL])
_BRIGHTNESS = _number(1, 100, "%")
_KELVIN = _number(MIN_KELVIN, MAX_KELVIN, "K", 50)
_RAMP_MODE = _select(CONF_RAMP_MODE, [RAMP_STEPS, RAMP_CURVE])
_RAMP_TIMING = _select(CONF_RAMP_TIMING, [TIMING_START, TIMING_FINISH])
_AFTER_SNOOZE = _select(CONF_AFTER_SNOOZE, [AFTER_SNOOZE_RAMP, AFTER_SNOOZE_RESTORE])
_TRANSITION = _number(0, 300, "s")
_AUTO_OFF = _number(0, 240, "min")
_SNOOZE = _number(1, 120, "min")
_STEP_MINUTES = _number(0.5, 60, "min", 0.5)
_CURVE_DURATION = _number(1, 120, "min")
_CURVE_INTERVAL = _number(5, 600, "s")

USER_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME, default=DEFAULT_NAME): TextSelector(),
        vol.Required(CONF_LIGHTS): _LIGHTS,
        vol.Optional(CONF_PRESENCE): _PRESENCE,
    }
)

RECONFIGURE_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME): TextSelector(),
        vol.Required(CONF_LIGHTS): _LIGHTS,
    }
)

PRESENCE_MODE_SCHEMA = vol.Schema({vol.Required(CONF_PRESENCE_MODE): _PRESENCE_MODE})


def _notify_selector(choices: list[str]) -> SelectSelector:
    """The notify services of the app to choose from; another one can be typed in."""
    return SelectSelector(
        SelectSelectorConfig(
            options=choices,
            multiple=True,
            custom_value=True,
            mode=SelectSelectorMode.DROPDOWN,
        )
    )


def _init_schema(ask_presence_mode: bool, notify_choices: list[str] | None = None) -> vol.Schema:
    """The first page of Configure. Who has to be there only counts with two or more."""
    conditions: dict[vol.Marker, Any] = {vol.Optional(CONF_PRESENCE): _PRESENCE}
    if ask_presence_mode:
        conditions[vol.Required(CONF_PRESENCE_MODE)] = _PRESENCE_MODE
    conditions[vol.Optional(CONF_BLOCKERS)] = _BLOCKERS
    conditions[vol.Required(CONF_SKIP_IF_LIGHT_ON)] = BooleanSelector()
    folded = {"collapsed": True}
    return vol.Schema(
        {
            vol.Required(CONF_LIGHTS): _LIGHTS,
            vol.Required(CONF_RAMP_MODE): _RAMP_MODE,
            vol.Required(CONF_RAMP_TIMING): _RAMP_TIMING,
            vol.Required(CONF_DRY_RUN): BooleanSelector(),
            vol.Required(SECTION_CONDITIONS): section(vol.Schema(conditions), folded),
            vol.Required(SECTION_SOURCES): section(
                vol.Schema(
                    {
                        vol.Optional(CONF_PHONE_ALARM): _PHONE_ALARM,
                        vol.Optional(CONF_CALENDAR): _CALENDAR,
                        vol.Optional(CONF_CALENDAR_KEYWORD): TextSelector(),
                    }
                ),
                folded,
            ),
            vol.Required(SECTION_LIGHTS): section(
                vol.Schema(
                    {
                        vol.Required(CONF_SUNRISE_COLOR): BooleanSelector(),
                        vol.Required(CONF_TRANSITION): _TRANSITION,
                        vol.Required(CONF_AUTO_OFF): _AUTO_OFF,
                        vol.Required(CONF_END_STATE): BooleanSelector(),
                        vol.Required(CONF_END_KELVIN): _KELVIN,
                        vol.Required(CONF_END_BRIGHTNESS): _BRIGHTNESS,
                        vol.Required(CONF_STOP_ON_LIGHT_OFF): BooleanSelector(),
                        vol.Required(CONF_CONTROL_LIGHTS): BooleanSelector(),
                    }
                ),
                folded,
            ),
            vol.Required(SECTION_SNOOZE): section(
                vol.Schema(
                    {
                        vol.Required(CONF_SNOOZE): _SNOOZE,
                        vol.Required(CONF_AFTER_SNOOZE): _AFTER_SNOOZE,
                    }
                ),
                folded,
            ),
            vol.Required(SECTION_NOTIFY): section(
                vol.Schema({vol.Optional(CONF_NOTIFY): _notify_selector(notify_choices or [])}),
                folded,
            ),
        }
    )


# Fields that may be left empty, and what an emptied one becomes: the input leaves it
# out, and it has to win over what was there.
_EMPTIED: dict[str, Any] = {
    CONF_PRESENCE: [],
    CONF_BLOCKERS: [],
    CONF_PHONE_ALARM: None,
    CONF_CALENDAR: None,
    CONF_CALENDAR_KEYWORD: "",
    CONF_NOTIFY: [],
}
_SECTIONS: dict[str, tuple[str, ...]] = {
    SECTION_CONDITIONS: (CONF_PRESENCE, CONF_PRESENCE_MODE, CONF_BLOCKERS, CONF_SKIP_IF_LIGHT_ON),
    SECTION_SOURCES: (CONF_PHONE_ALARM, CONF_CALENDAR, CONF_CALENDAR_KEYWORD),
    SECTION_LIGHTS: (
        CONF_SUNRISE_COLOR,
        CONF_TRANSITION,
        CONF_AUTO_OFF,
        CONF_END_STATE,
        CONF_END_KELVIN,
        CONF_END_BRIGHTNESS,
        CONF_STOP_ON_LIGHT_OFF,
        CONF_CONTROL_LIGHTS,
    ),
    SECTION_SNOOZE: (CONF_SNOOZE, CONF_AFTER_SNOOZE),
    SECTION_NOTIFY: (CONF_NOTIFY,),
}

# The fields of a step take their selector as a plain dict: the object selector
# validates each field from its config, and only reads that form.
_STEPS = ObjectSelector(
    ObjectSelectorConfig(
        fields={
            STEP_BRIGHTNESS: {
                "selector": _BRIGHTNESS.serialize()["selector"],
                "required": True,
                "label": "Brightness",
            },
            STEP_KELVIN: {
                "selector": _KELVIN.serialize()["selector"],
                "required": True,
                "label": "Color temperature",
            },
        },
        multiple=True,
        label_field=STEP_BRIGHTNESS,
        description_field=STEP_KELVIN,
        translation_key=CONF_STEPS,
    )
)

STEPS_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_STEPS): _STEPS,
        vol.Required(CONF_STEP_MINUTES): _STEP_MINUTES,
    }
)

CURVE_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_CURVE_START_BRIGHTNESS): _BRIGHTNESS,
        vol.Required(CONF_CURVE_START_KELVIN): _KELVIN,
        vol.Required(CONF_CURVE_END_BRIGHTNESS): _BRIGHTNESS,
        vol.Required(CONF_CURVE_END_KELVIN): _KELVIN,
        vol.Required(CONF_CURVE_DURATION): _CURVE_DURATION,
        vol.Required(CONF_CURVE_INTERVAL): _CURVE_INTERVAL,
    }
)

# Whole numbers are stored as such; the number selector hands back floats.
_INTEGERS = (
    CONF_AUTO_OFF,
    CONF_END_KELVIN,
    CONF_END_BRIGHTNESS,
    CONF_SNOOZE,
    CONF_TRANSITION,
    CONF_CURVE_START_BRIGHTNESS,
    CONF_CURVE_START_KELVIN,
    CONF_CURVE_END_BRIGHTNESS,
    CONF_CURVE_END_KELVIN,
    CONF_CURVE_DURATION,
    CONF_CURVE_INTERVAL,
)


def _whole(values: Mapping[str, Any]) -> dict[str, Any]:
    return {
        key: int(value)
        if key in _INTEGERS and isinstance(value, float) and value.is_integer()
        else value
        for key, value in values.items()
    }


def clean_steps(value: Any) -> list[dict[str, int]] | None:
    """The steps as stored, or None when they are not a list of brightness and kelvin."""
    if not isinstance(value, list) or not value:
        return None
    steps: list[dict[str, int]] = []
    for item in value:
        if not isinstance(item, dict):
            return None
        try:
            brightness = int(float(item[STEP_BRIGHTNESS]))
            kelvin = int(float(item[STEP_KELVIN]))
        except (KeyError, TypeError, ValueError):
            return None
        if not 1 <= brightness <= 100 or not MIN_KELVIN <= kelvin <= MAX_KELVIN:
            return None
        steps.append({STEP_BRIGHTNESS: brightness, STEP_KELVIN: kelvin})
    return steps


def only_changes(entry: ConfigEntry, settings: Mapping[str, Any]) -> dict[str, Any]:
    """The options that differ from the defaults and from what was set when adding."""
    base = {**DEFAULT_OPTIONS, **entry.data}
    return {key: value for key, value in settings.items() if base.get(key, ...) != value}


def _entity_ids(selector: EntitySelector) -> Callable[[Any], Any]:
    """The selector of Configure, and entity ids only: the selector also takes registry ids."""
    return vol.All(selector, [cv.entity_id])


def _entity_or_none(selector: EntitySelector) -> Callable[[Any], Any]:
    """One entity of the selector of Configure, or nothing: None or empty takes it away."""
    return vol.Any(None, "", vol.All(selector, cv.entity_id))


def _notify_services(value: Any) -> list[str]:
    """Notify services as Configure stores them: with notify. in front, blanks left out."""
    if not isinstance(value, list):
        raise vol.Invalid("expected a list of notify services")
    return [cv.service(notify_service(cv.string(item))) for item in value if str(item).strip()]


# Every setting of Configure, as the card and the configure action change them: the same
# fields, checked by the same selectors. A switch takes what a service takes for one (true,
# "on"), not any text. The interval between steps is in minutes here too.
SETTINGS_FIELDS: dict[str, Any] = {
    CONF_LIGHTS: _entity_ids(_LIGHTS),
    CONF_RAMP_MODE: _RAMP_MODE,
    CONF_STEPS: _STEPS,
    CONF_STEP_MINUTES: _STEP_MINUTES,
    CONF_CURVE_START_BRIGHTNESS: _BRIGHTNESS,
    CONF_CURVE_START_KELVIN: _KELVIN,
    CONF_CURVE_END_BRIGHTNESS: _BRIGHTNESS,
    CONF_CURVE_END_KELVIN: _KELVIN,
    CONF_CURVE_DURATION: _CURVE_DURATION,
    CONF_CURVE_INTERVAL: _CURVE_INTERVAL,
    CONF_RAMP_TIMING: _RAMP_TIMING,
    CONF_TRANSITION: _TRANSITION,
    CONF_STOP_ON_LIGHT_OFF: cv.boolean,
    CONF_SUNRISE_COLOR: cv.boolean,
    CONF_CONTROL_LIGHTS: cv.boolean,
    CONF_PRESENCE: _entity_ids(_PRESENCE),
    CONF_PRESENCE_MODE: _PRESENCE_MODE,
    CONF_BLOCKERS: _entity_ids(_BLOCKERS),
    CONF_SKIP_IF_LIGHT_ON: cv.boolean,
    CONF_PHONE_ALARM: _entity_or_none(_PHONE_ALARM),
    CONF_CALENDAR: _entity_or_none(_CALENDAR),
    CONF_CALENDAR_KEYWORD: vol.Any(None, TextSelector()),
    CONF_AUTO_OFF: _AUTO_OFF,
    CONF_END_STATE: cv.boolean,
    CONF_END_KELVIN: _KELVIN,
    CONF_END_BRIGHTNESS: _BRIGHTNESS,
    CONF_SNOOZE: _SNOOZE,
    CONF_AFTER_SNOOZE: _AFTER_SNOOZE,
    CONF_NOTIFY: _notify_services,
    CONF_DRY_RUN: cv.boolean,
}

# The lists that are kept in the order given, each entity once.
_LISTS = (CONF_LIGHTS, CONF_PRESENCE, CONF_BLOCKERS, CONF_NOTIFY)


class SettingsError(ValueError):
    """A change that Configure would refuse, with the error it would show."""

    def __init__(self, field: str, error: str) -> None:
        """Remember the field and the key of its error."""
        super().__init__(error)
        self.field = field
        self.error = error


def current_settings(entry: ConfigEntry) -> dict[str, Any]:
    """Every setting as it is now, defaults included."""
    current = settings_of(entry)
    found = {key: current[key] for key in SETTINGS_FIELDS if key in current}
    for key in _LISTS:
        found[key] = list(current[key] or [])
    found[CONF_PHONE_ALARM] = current[CONF_PHONE_ALARM] or None
    found[CONF_CALENDAR] = current[CONF_CALENDAR] or None
    found[CONF_CALENDAR_KEYWORD] = current[CONF_CALENDAR_KEYWORD] or ""
    found[CONF_STEPS] = [dict(step) for step in current[CONF_STEPS]]
    minutes = current[CONF_STEP_INTERVAL] / 60
    found[CONF_STEP_MINUTES] = int(minutes) if float(minutes).is_integer() else minutes
    return found


def changed_options(entry: ConfigEntry, changes: Mapping[str, Any]) -> dict[str, Any]:
    """The options to store after `changes`, checked as Configure checks them.

    Fields that are left out keep what they have; an empty list, None or an empty text takes
    away what was chosen. Raises SettingsError for lights that are emptied or steps that are
    not steps.
    """
    changes = dict(changes)
    options = settings_of(entry)
    if CONF_LIGHTS in changes and not changes[CONF_LIGHTS]:
        raise SettingsError(CONF_LIGHTS, "lights_required")
    for key in _LISTS:
        if key in changes:
            changes[key] = list(dict.fromkeys(changes[key] or []))
    for key in (CONF_PHONE_ALARM, CONF_CALENDAR):
        if key in changes:
            changes[key] = changes[key] or None
    if CONF_CALENDAR_KEYWORD in changes:
        changes[CONF_CALENDAR_KEYWORD] = str(changes[CONF_CALENDAR_KEYWORD] or "").strip()
    if CONF_STEPS in changes:
        if (steps := clean_steps(changes.pop(CONF_STEPS))) is None:
            raise SettingsError(CONF_STEPS, "invalid_steps")
        options[CONF_STEPS] = steps
    if CONF_STEP_MINUTES in changes:
        options[CONF_STEP_INTERVAL] = round(float(changes.pop(CONF_STEP_MINUTES)) * 60)
    options.update(_whole(changes))
    return only_changes(entry, options)


def _slug(name: str) -> str:
    """The part of the entity ids that comes from a name."""
    return slugify(name) or DOMAIN


def _minutes(value: float) -> str:
    """Minutes as the descriptions show them: whole when they are, else one decimal."""
    return str(int(value)) if float(value).is_integer() else f"{value:.1f}"


class WakeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add a wake-up light, or change its name and lights."""

    VERSION = 1
    MINOR_VERSION = 2

    def __init__(self) -> None:
        """Start with nothing chosen."""
        self._data: dict[str, Any] = {}
        self._title = ""
        self._finish: Callable[[], ConfigFlowResult] | None = None

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> WakeOptionsFlow:
        """Create the options flow."""
        return WakeOptionsFlow()

    def _check(self, name: str, lights: list[str], own: str | None) -> dict[str, str]:
        """Errors for a name and lights; `own` is the entry being changed, if any."""
        if not name:
            return {CONF_NAME: "name_required"}
        if not lights:
            return {CONF_LIGHTS: "lights_required"}
        # Two names that make the same entity ids would leave the second with ids
        # that end in _2, which nothing expects.
        if any(
            _slug(entry.title) == _slug(name)
            for entry in self._async_current_entries(include_ignore=False)
            if entry.entry_id != own
        ):
            return {CONF_NAME: "name_exists"}
        return {}

    def _shared(self, lights: list[str], own: str | None) -> tuple[list[str], list[str]]:
        """The lights another wake-up light has too, and the names of those."""
        shared: list[str] = []
        names: list[str] = []
        for entry in self._async_current_entries(include_ignore=False):
            if entry.entry_id == own:
                continue
            both = [light for light in lights if light in (settings_of(entry)[CONF_LIGHTS] or [])]
            if both:
                shared += [light for light in both if light not in shared]
                names.append(entry.title)
        return shared, names

    async def _async_next(
        self, lights: list[str], own: str | None, finish: Callable[[], ConfigFlowResult]
    ) -> ConfigFlowResult:
        """Finish, by way of a warning when a light already belongs to another."""
        self._finish = finish
        shared, _names = self._shared(lights, own)
        if shared:
            return await self.async_step_shared_lights()
        return finish()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the name, the lights and presence."""
        errors: dict[str, str] = {}
        if user_input is not None:
            name = user_input[CONF_NAME].strip()
            lights = user_input.get(CONF_LIGHTS) or []
            if not (errors := self._check(name, lights, None)):
                self._title = name
                self._data = {
                    CONF_LIGHTS: lights,
                    CONF_PRESENCE: user_input.get(CONF_PRESENCE) or [],
                    CONF_PRESENCE_MODE: PRESENCE_ANY,
                }
                if len(self._data[CONF_PRESENCE]) > 1:
                    return await self.async_step_presence_mode()
                return await self._async_next(lights, None, self._create)
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(USER_SCHEMA, user_input or {}),
            errors=errors,
        )

    async def async_step_presence_mode(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Who of them has to be there, asked only when more than one was chosen."""
        if user_input is not None:
            self._data[CONF_PRESENCE_MODE] = user_input[CONF_PRESENCE_MODE]
            return await self._async_next(self._data[CONF_LIGHTS], None, self._create)
        return self.async_show_form(
            step_id="presence_mode",
            data_schema=self.add_suggested_values_to_schema(
                PRESENCE_MODE_SCHEMA, {CONF_PRESENCE_MODE: PRESENCE_ANY}
            ),
        )

    async def async_step_shared_lights(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Say that a light already belongs to another wake-up light, and go on."""
        assert self._finish is not None
        if user_input is not None:
            return self._finish()
        shared, names = self._shared(self._data[CONF_LIGHTS], self._reconfiguring())
        return self.async_show_form(
            step_id="shared_lights",
            data_schema=vol.Schema({}),
            description_placeholders={"lights": ", ".join(shared), "wakes": ", ".join(names)},
        )

    def _reconfiguring(self) -> str | None:
        return self._reconfigure_entry_id if self.source == SOURCE_RECONFIGURE else None

    def _create(self) -> ConfigFlowResult:
        return self.async_create_entry(title=self._title, data=self._data)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Change the name and the lights."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            name = user_input[CONF_NAME].strip()
            lights = user_input.get(CONF_LIGHTS) or []
            if not (errors := self._check(name, lights, entry.entry_id)):
                self._title = name
                self._data = {**entry.data, CONF_LIGHTS: lights}
                return await self._async_next(lights, entry.entry_id, self._update)
        current = {CONF_NAME: entry.title, CONF_LIGHTS: settings_of(entry)[CONF_LIGHTS]}
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(
                RECONFIGURE_SCHEMA, user_input or current
            ),
            errors=errors,
        )

    def _update(self) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        # The lights chosen here win over lights chosen under Configure.
        options = {key: value for key, value in entry.options.items() if key != CONF_LIGHTS}
        return self.async_update_reload_and_abort(
            entry, title=self._title, data=self._data, options=options
        )


class WakeOptionsFlow(OptionsFlowWithReload):
    """Change the lights, presence, the ramp and what happens around it."""

    def __init__(self) -> None:
        """Start with nothing changed."""
        self._options: dict[str, Any] = {}

    def _current(self) -> dict[str, Any]:
        return settings_of(self.config_entry)

    def _suggested(self) -> dict[str, Any]:
        """The current settings in the shape of the first page, sections and all."""
        current = self._current()
        suggested: dict[str, Any] = {key: current[key] for key in current}
        for name, keys in _SECTIONS.items():
            suggested[name] = {key: current[key] for key in keys if current[key] is not None}
        return suggested

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The lights, the build-up and, folded, everything around it."""
        errors: dict[str, str] = {}
        ask_presence_mode = len(self._current()[CONF_PRESENCE] or []) > 1
        if user_input is not None:
            if not user_input.get(CONF_LIGHTS):
                errors[CONF_LIGHTS] = "lights_required"
            else:
                flat = {key: value for key, value in user_input.items() if key not in _SECTIONS}
                for name in _SECTIONS:
                    flat.update(user_input.get(name) or {})
                self._options = {
                    **self._current(),
                    **_EMPTIED,
                    **_whole(flat),
                    CONF_CALENDAR_KEYWORD: str(flat.get(CONF_CALENDAR_KEYWORD) or "").strip(),
                    CONF_NOTIFY: list(
                        dict.fromkeys(
                            notify_service(service)
                            for service in flat.get(CONF_NOTIFY) or []
                            if service.strip()
                        )
                    ),
                }
                if len(self._options[CONF_PRESENCE]) > 1 and CONF_PRESENCE_MODE not in flat:
                    return await self.async_step_presence_mode()
                return await self._async_step_ramp()
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                _init_schema(ask_presence_mode, self._notify_choices()),
                user_input or self._suggested(),
            ),
            errors=errors,
        )

    def _notify_choices(self) -> list[str]:
        """The notify services of the Home Assistant app, and those chosen already."""
        found = [
            f"{NOTIFY_DOMAIN}.{name}"
            for name in self.hass.services.async_services_for_domain(NOTIFY_DOMAIN)
            if name.startswith(MOBILE_APP_PREFIX)
        ]
        return sorted({*found, *(self._current()[CONF_NOTIFY] or [])})

    async def async_step_presence_mode(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Who of them has to be there, now that there is more than one."""
        if user_input is not None:
            self._options[CONF_PRESENCE_MODE] = user_input[CONF_PRESENCE_MODE]
            return await self._async_step_ramp()
        return self.async_show_form(
            step_id="presence_mode",
            data_schema=self.add_suggested_values_to_schema(
                PRESENCE_MODE_SCHEMA, {CONF_PRESENCE_MODE: self._options[CONF_PRESENCE_MODE]}
            ),
        )

    async def _async_step_ramp(self) -> ConfigFlowResult:
        if self._options[CONF_RAMP_MODE] == RAMP_CURVE:
            return await self.async_step_curve()
        return await self.async_step_steps()

    def _save(self) -> ConfigFlowResult:
        return self.async_create_entry(data=only_changes(self.config_entry, self._options))

    def _placeholders(self) -> dict[str, str]:
        """How long the build-up lasts now, so nobody has to work it out."""
        ramp = build_ramp(self._options)
        return {
            "count": str(len(ramp.steps)),
            "duration": _minutes(ramp.duration.total_seconds() / 60),
        }

    async def async_step_steps(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The ramp as a list of steps."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if (steps := clean_steps(user_input.get(CONF_STEPS))) is None:
                errors[CONF_STEPS] = "invalid_steps"
            else:
                self._options[CONF_STEPS] = steps
                self._options[CONF_STEP_INTERVAL] = round(user_input[CONF_STEP_MINUTES] * 60)
                return self._save()
        suggested = user_input or {
            CONF_STEPS: self._options[CONF_STEPS],
            CONF_STEP_MINUTES: self._options[CONF_STEP_INTERVAL] / 60,
        }
        return self.async_show_form(
            step_id="steps",
            data_schema=self.add_suggested_values_to_schema(STEPS_SCHEMA, suggested),
            errors=errors,
            description_placeholders=self._placeholders(),
        )

    async def async_step_curve(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The ramp as a curve between two ends."""
        if user_input is not None:
            self._options.update(_whole(user_input))
            return self._save()
        return self.async_show_form(
            step_id="curve",
            data_schema=self.add_suggested_values_to_schema(CURVE_SCHEMA, self._options),
            description_placeholders=self._placeholders(),
        )
