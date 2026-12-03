"""Life Dashboard Wake: lights that come on slowly at your wake time.

One config entry is one wake-up light. The schedule, the exceptions and the vacation
live in the integration's own storage; the entities show them and change them. See
alarm.py for the planner and the run, schedule.py and ramp.py for the arithmetic.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_AREA_ID,
    ATTR_DEVICE_ID,
    ATTR_ENTITY_ID,
    ATTR_FLOOR_ID,
    ATTR_LABEL_ID,
    Platform,
)
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_extract_config_entry_ids
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .alarm import WakeAlarm
from .const import (
    ATTR_CONFIG_ENTRY,
    ATTR_DATE,
    ATTR_END,
    ATTR_MINUTES,
    ATTR_SHIFT,
    ATTR_SKIP,
    ATTR_START,
    ATTR_TIME,
    DOMAIN,
    SERVICE_CLEAR_EXCEPTION,
    SERVICE_CLEAR_VACATION,
    SERVICE_SET_EXCEPTION,
    SERVICE_SET_VACATION,
    SERVICE_SNOOZE,
    SERVICE_START,
    SERVICE_STOP,
    STORAGE_VERSION,
)
from .entity import WakeConfigEntry
from .frontend import async_register_card
from .schedule import DayException

PLATFORMS: list[Platform] = [Platform.SENSOR, Platform.SWITCH, Platform.TIME]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

# A wake-up light is named by its config entry or by a target: its device or one of
# its entities. With a single wake-up light neither is needed.
_TARGET = {vol.Optional(ATTR_CONFIG_ENTRY): cv.string, **cv.ENTITY_SERVICE_FIELDS}
_TARGET_KEYS = (ATTR_ENTITY_ID, ATTR_DEVICE_ID, ATTR_AREA_ID, ATTR_FLOOR_ID, ATTR_LABEL_ID)

_SCHEMA = vol.Schema(_TARGET)
_SNOOZE_SCHEMA = vol.Schema(
    {
        **_TARGET,
        vol.Optional(ATTR_MINUTES): vol.All(vol.Coerce(float), vol.Range(min=1, max=180)),
    }
)
_SET_EXCEPTION_SCHEMA = vol.Schema(
    {
        **_TARGET,
        vol.Required(ATTR_DATE): cv.date,
        vol.Optional(ATTR_TIME): cv.time,
        vol.Optional(ATTR_SHIFT): vol.All(vol.Coerce(int), vol.Range(min=-1439, max=1439)),
        vol.Optional(ATTR_SKIP): cv.boolean,
    }
)
_CLEAR_EXCEPTION_SCHEMA = vol.Schema({**_TARGET, vol.Required(ATTR_DATE): cv.date})
_SET_VACATION_SCHEMA = vol.Schema(
    {**_TARGET, vol.Required(ATTR_START): cv.date, vol.Required(ATTR_END): cv.date}
)


def _error(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(
        translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders
    )


async def _async_alarms(call: ServiceCall) -> list[WakeAlarm]:
    """The wake-up lights a service call is meant for."""
    hass = call.hass
    loaded: dict[str, WakeConfigEntry] = {
        entry.entry_id: entry for entry in hass.config_entries.async_loaded_entries(DOMAIN)
    }
    if entry_id := call.data.get(ATTR_CONFIG_ENTRY):
        if entry_id not in loaded:
            raise _error("wake_not_loaded")
        return [loaded[entry_id].runtime_data]
    if any(key in call.data for key in _TARGET_KEYS):
        targeted = await async_extract_config_entry_ids(call)
        alarms = [loaded[entry_id].runtime_data for entry_id in sorted(targeted & set(loaded))]
        if not alarms:
            raise _error("wake_not_loaded")
        return alarms
    if len(loaded) == 1:
        return [entry.runtime_data for entry in loaded.values()]
    raise _error("choose_a_wake" if loaded else "wake_not_loaded")


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the card and the services, which are shared by all wake-up lights."""
    hass.data[DOMAIN] = {"card_url": await async_register_card(hass)}

    def register(
        service: str, schema: vol.Schema, action: Callable[[WakeAlarm, ServiceCall], Any]
    ) -> None:
        async def handle(call: ServiceCall) -> None:
            for alarm in await _async_alarms(call):
                action(alarm, call)

        hass.services.async_register(DOMAIN, service, handle, schema=schema)

    register(SERVICE_START, _SCHEMA, lambda alarm, call: alarm.async_start())
    register(SERVICE_STOP, _SCHEMA, lambda alarm, call: alarm.async_stop())
    register(
        SERVICE_SNOOZE,
        _SNOOZE_SCHEMA,
        lambda alarm, call: alarm.async_snooze(call.data.get(ATTR_MINUTES)),
    )
    register(SERVICE_SET_EXCEPTION, _SET_EXCEPTION_SCHEMA, _set_exception)
    register(
        SERVICE_CLEAR_EXCEPTION,
        _CLEAR_EXCEPTION_SCHEMA,
        lambda alarm, call: alarm.clear_exception(call.data[ATTR_DATE]),
    )
    register(SERVICE_SET_VACATION, _SET_VACATION_SCHEMA, _set_vacation)
    register(SERVICE_CLEAR_VACATION, _SCHEMA, lambda alarm, call: alarm.clear_vacation())
    return True


@callback
def _set_exception(alarm: WakeAlarm, call: ServiceCall) -> None:
    """Another time, a shift or no alarm for one date: exactly one of the three."""
    day: date = call.data[ATTR_DATE]
    given = [
        ATTR_TIME in call.data,
        ATTR_SHIFT in call.data,
        bool(call.data.get(ATTR_SKIP)),
    ]
    if sum(given) != 1:
        raise _error("one_of_time_shift_skip")
    if day < alarm.today_date():
        raise _error("date_in_past")
    if call.data.get(ATTR_SKIP):
        exception = DayException(skip=True)
    elif ATTR_TIME in call.data:
        # A wake time is a minute on the clock.
        exception = DayException(
            time=call.data[ATTR_TIME].replace(second=0, microsecond=0, tzinfo=None)
        )
    else:
        exception = DayException(shift=call.data[ATTR_SHIFT])
    alarm.set_exception(day, exception)


@callback
def _set_vacation(alarm: WakeAlarm, call: ServiceCall) -> None:
    start: date = call.data[ATTR_START]
    end: date = call.data[ATTR_END]
    if end < start:
        raise _error("end_before_start")
    if end < alarm.today_date():
        raise _error("date_in_past")
    alarm.set_vacation(start, end)


async def async_setup_entry(hass: HomeAssistant, entry: WakeConfigEntry) -> bool:
    """Set up a wake-up light."""
    alarm = WakeAlarm(hass, entry)
    await alarm.async_load()
    entry.runtime_data = alarm
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # The lights have to be there before a ramp can start or go on, so planning waits
    # until Home Assistant runs; when it already does, this happens right away.
    entry.async_on_unload(async_at_started(hass, alarm.async_activate))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: WakeConfigEntry) -> bool:
    """Unload a wake-up light. A run that is going is picked up again on the next load."""
    if unloaded := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        await entry.runtime_data.async_unload()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Remove what a wake-up light stored."""
    await Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}").async_remove()
