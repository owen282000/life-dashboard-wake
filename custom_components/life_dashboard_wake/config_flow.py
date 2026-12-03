"""Config flow for Life Dashboard Wake.

Adding a wake-up light asks for a name, the lights, and optionally who or what has to
be there for it to go. Everything about the ramp is an option with a sensible default:
five steps from warm and dim to bright, starting at the wake time.

Configure has two pages. The first holds the lights, presence and the behavior around
the ramp; the second the ramp itself, as a list of steps or as a curve, depending on
the choice on the first. Saving reloads the wake-up light, which plans again.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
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

from .const import (
    AFTER_SNOOZE_RAMP,
    AFTER_SNOOZE_RESTORE,
    CONF_AFTER_SNOOZE,
    CONF_AUTO_OFF,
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
    CONF_PRESENCE,
    CONF_PRESENCE_MODE,
    CONF_RAMP_MODE,
    CONF_RAMP_TIMING,
    CONF_SNOOZE,
    CONF_STEP_INTERVAL,
    CONF_STEPS,
    CONF_STOP_ON_LIGHT_OFF,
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

# The interval between steps is kept in seconds and asked in minutes.
CONF_STEP_MINUTES = "step_minutes"

MIN_KELVIN = 1000
MAX_KELVIN = 10000

_LIGHTS = EntitySelector(EntitySelectorConfig(domain="light", multiple=True))
_PRESENCE = EntitySelector(
    EntitySelectorConfig(
        domain=["person", "device_tracker", "zone", "binary_sensor"], multiple=True
    )
)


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

USER_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME, default=DEFAULT_NAME): TextSelector(),
        vol.Required(CONF_LIGHTS): _LIGHTS,
        vol.Optional(CONF_PRESENCE): _PRESENCE,
        vol.Required(CONF_PRESENCE_MODE, default=PRESENCE_ANY): _PRESENCE_MODE,
    }
)

INIT_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_LIGHTS): _LIGHTS,
        vol.Optional(CONF_PRESENCE): _PRESENCE,
        vol.Required(CONF_PRESENCE_MODE): _PRESENCE_MODE,
        vol.Required(CONF_RAMP_MODE): _select(CONF_RAMP_MODE, [RAMP_STEPS, RAMP_CURVE]),
        vol.Required(CONF_RAMP_TIMING): _select(CONF_RAMP_TIMING, [TIMING_START, TIMING_FINISH]),
        vol.Required(CONF_TRANSITION): _number(0, 300, "s"),
        vol.Required(CONF_AUTO_OFF): _number(0, 240, "min"),
        vol.Required(CONF_END_STATE): BooleanSelector(),
        vol.Required(CONF_END_KELVIN): _KELVIN,
        vol.Required(CONF_END_BRIGHTNESS): _BRIGHTNESS,
        vol.Required(CONF_STOP_ON_LIGHT_OFF): BooleanSelector(),
        vol.Required(CONF_SNOOZE): _number(1, 120, "min"),
        vol.Required(CONF_AFTER_SNOOZE): _select(
            CONF_AFTER_SNOOZE, [AFTER_SNOOZE_RAMP, AFTER_SNOOZE_RESTORE]
        ),
        vol.Required(CONF_DRY_RUN): BooleanSelector(),
    }
)

# The fields of a step take their selector as a plain dict: the object selector
# validates each field from its config, and only reads that form.
STEPS_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_STEPS): ObjectSelector(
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
        ),
        vol.Required(CONF_STEP_MINUTES): _number(0.5, 60, "min", 0.5),
    }
)

CURVE_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_CURVE_START_BRIGHTNESS): _BRIGHTNESS,
        vol.Required(CONF_CURVE_START_KELVIN): _KELVIN,
        vol.Required(CONF_CURVE_END_BRIGHTNESS): _BRIGHTNESS,
        vol.Required(CONF_CURVE_END_KELVIN): _KELVIN,
        vol.Required(CONF_CURVE_DURATION): _number(1, 120, "min"),
        vol.Required(CONF_CURVE_INTERVAL): _number(5, 600, "s"),
    }
)

# Whole numbers are stored as such; the number selector hands back floats.
_INTEGERS = (
    CONF_AUTO_OFF,
    CONF_END_KELVIN,
    CONF_END_BRIGHTNESS,
    CONF_SNOOZE,
    CONF_CURVE_START_BRIGHTNESS,
    CONF_CURVE_START_KELVIN,
    CONF_CURVE_END_BRIGHTNESS,
    CONF_CURVE_END_KELVIN,
    CONF_CURVE_DURATION,
    CONF_CURVE_INTERVAL,
)


def _whole(values: dict[str, Any]) -> dict[str, Any]:
    return {
        key: int(value) if key in _INTEGERS and float(value).is_integer() else value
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


class WakeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add a wake-up light."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> WakeOptionsFlow:
        """Create the options flow."""
        return WakeOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for the name, the lights and presence."""
        errors: dict[str, str] = {}
        if user_input is not None:
            name = user_input[CONF_NAME].strip()
            if not name:
                errors[CONF_NAME] = "name_required"
            elif not user_input.get(CONF_LIGHTS):
                errors[CONF_LIGHTS] = "lights_required"
            elif any(entry.title == name for entry in self._async_current_entries()):
                errors[CONF_NAME] = "name_exists"
            else:
                return self.async_create_entry(
                    title=name,
                    data={
                        CONF_LIGHTS: user_input[CONF_LIGHTS],
                        CONF_PRESENCE: user_input.get(CONF_PRESENCE, []),
                        CONF_PRESENCE_MODE: user_input[CONF_PRESENCE_MODE],
                    },
                )
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(USER_SCHEMA, user_input or {}),
            errors=errors,
        )


class WakeOptionsFlow(OptionsFlowWithReload):
    """Change the lights, presence, the ramp and what happens around it."""

    def __init__(self) -> None:
        """Start with nothing changed."""
        self._options: dict[str, Any] = {}

    def _current(self) -> dict[str, Any]:
        return {**DEFAULT_OPTIONS, **self.config_entry.data, **self.config_entry.options}

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The lights, presence and the behavior around the ramp."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if not user_input.get(CONF_LIGHTS):
                errors[CONF_LIGHTS] = "lights_required"
            else:
                self._options = {
                    **self._current(),
                    **_whole(user_input),
                    # An emptied field is left out of the input, and has to win
                    # over what was chosen when the wake-up light was added.
                    CONF_PRESENCE: user_input.get(CONF_PRESENCE, []),
                }
                if self._options[CONF_RAMP_MODE] == RAMP_CURVE:
                    return await self.async_step_curve()
                return await self.async_step_steps()
        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(
                INIT_SCHEMA, user_input or self._current()
            ),
            errors=errors,
        )

    async def async_step_steps(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The ramp as a list of steps."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if (steps := clean_steps(user_input.get(CONF_STEPS))) is None:
                errors[CONF_STEPS] = "invalid_steps"
            else:
                self._options[CONF_STEPS] = steps
                self._options[CONF_STEP_INTERVAL] = round(user_input[CONF_STEP_MINUTES] * 60)
                return self.async_create_entry(data=self._options)
        suggested = user_input or {
            CONF_STEPS: self._options[CONF_STEPS],
            CONF_STEP_MINUTES: self._options[CONF_STEP_INTERVAL] / 60,
        }
        return self.async_show_form(
            step_id="steps",
            data_schema=self.add_suggested_values_to_schema(STEPS_SCHEMA, suggested),
            errors=errors,
        )

    async def async_step_curve(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The ramp as a curve between two ends."""
        if user_input is not None:
            self._options.update(_whole(user_input))
            return self.async_create_entry(data=self._options)
        return self.async_show_form(
            step_id="curve",
            data_schema=self.add_suggested_values_to_schema(CURVE_SCHEMA, self._options),
        )
