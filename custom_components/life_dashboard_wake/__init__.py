"""Life Dashboard Wake: lights that come on slowly at your wake time.

One config entry is one wake-up light. The schedule, the exceptions and the vacations
live in the integration's own storage; the entities show them and change them. See
alarm.py for the planner and the run, schedule.py and ramp.py for the arithmetic.
"""

from __future__ import annotations

import inspect
import logging
from collections.abc import Awaitable, Callable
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
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError, UnknownUser
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.service import async_extract_config_entry_ids
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType

from .alarm import LIGHT_DOMAIN, WakeAlarm, WakeStore, domain_data, issue_ids, settings_of
from .assist import async_setup_intents
from .config_flow import (
    SETTINGS_FIELDS,
    SettingsError,
    changed_options,
    current_settings,
)
from .const import (
    ATTR_AUTO_OFF,
    ATTR_CONFIG_ENTRY,
    ATTR_DATE,
    ATTR_DAYS,
    ATTR_DURATION,
    ATTR_END,
    ATTR_END_DATE,
    ATTR_LIGHTS,
    ATTR_MINUTES,
    ATTR_SHIFT,
    ATTR_SKIP,
    ATTR_START,
    ATTR_TIME,
    DEFAULT_OPTIONS,
    DOMAIN,
    REASON_OPTIONS,
    SERVICE_CLEAR_EXCEPTION,
    SERVICE_CLEAR_VACATION,
    SERVICE_CONFIGURE,
    SERVICE_GET_SCHEDULE,
    SERVICE_GET_SETTINGS,
    SERVICE_SET_EXCEPTION,
    SERVICE_SET_VACATION,
    SERVICE_SKIP_NEXT,
    SERVICE_SNOOZE,
    SERVICE_START,
    SERVICE_STOP,
    SERVICE_UNSKIP_NEXT,
    STORAGE_MINOR_VERSION,
    STORAGE_VERSION,
)
from .entity import WakeConfigEntry
from .frontend import async_register_card
from .schedule import MAX_RANGE_DAYS, DayException, dates

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [Platform.SENSOR, Platform.SWITCH, Platform.TIME]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

# A wake-up light is named by its config entry or by a target: its device or one of
# its entities. With a single wake-up light neither is needed.
_TARGET = {vol.Optional(ATTR_CONFIG_ENTRY): cv.string, **cv.ENTITY_SERVICE_FIELDS}
_TARGET_KEYS = (ATTR_ENTITY_ID, ATTR_DEVICE_ID, ATTR_AREA_ID, ATTR_FLOOR_ID, ATTR_LABEL_ID)

_MINUTES = vol.All(vol.Coerce(float), vol.Range(min=1, max=180))

_SCHEMA = vol.Schema(_TARGET)
_START_SCHEMA = vol.Schema(
    {
        **_TARGET,
        vol.Optional(ATTR_DURATION): vol.All(vol.Coerce(float), vol.Range(min=0, max=240)),
        vol.Optional(ATTR_LIGHTS): vol.All(cv.entities_domain(LIGHT_DOMAIN), vol.Length(min=1)),
        vol.Optional(ATTR_AUTO_OFF): vol.All(vol.Coerce(float), vol.Range(min=0, max=240)),
    }
)
# `minutes` is the name the first version used.
_SNOOZE_SCHEMA = vol.Schema(
    {**_TARGET, vol.Optional(ATTR_DURATION): _MINUTES, vol.Optional(ATTR_MINUTES): _MINUTES}
)
_SET_EXCEPTION_SCHEMA = vol.Schema(
    {
        **_TARGET,
        vol.Required(ATTR_DATE): cv.date,
        vol.Optional(ATTR_END_DATE): cv.date,
        vol.Optional(ATTR_TIME): cv.time,
        vol.Optional(ATTR_SHIFT): vol.All(vol.Coerce(int), vol.Range(min=-1439, max=1439)),
        vol.Optional(ATTR_SKIP): cv.boolean,
    }
)
_CLEAR_EXCEPTION_SCHEMA = vol.Schema(
    {**_TARGET, vol.Required(ATTR_DATE): cv.date, vol.Optional(ATTR_END_DATE): cv.date}
)
_SET_VACATION_SCHEMA = vol.Schema(
    {**_TARGET, vol.Required(ATTR_START): cv.date, vol.Required(ATTR_END): cv.date}
)
_CLEAR_VACATION_SCHEMA = vol.Schema({**_TARGET, vol.Optional(ATTR_START): cv.date})
_GET_SCHEDULE_SCHEMA = vol.Schema(
    {**_TARGET, vol.Optional(ATTR_DAYS, default=14): vol.All(int, vol.Range(min=1, max=31))}
)
# Every field is optional: what is left out keeps what it has. The lights have to be
# lights; the rest is checked by the selectors of Configure.
_CONFIGURE_SCHEMA = vol.Schema(
    {
        **_TARGET,
        **{vol.Optional(key): selector for key, selector in SETTINGS_FIELDS.items()},
        vol.Optional(ATTR_LIGHTS): vol.All(
            SETTINGS_FIELDS[ATTR_LIGHTS], cv.entities_domain(LIGHT_DOMAIN)
        ),
    }
)

type Action = Callable[
    [WakeAlarm, ServiceCall], dict[str, Any] | None | Awaitable[dict[str, Any] | None]
]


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


async def _async_check_admin(call: ServiceCall) -> None:
    """Refuse a user who is no administrator. An automation has no user, and may."""
    if not (user_id := call.context.user_id):
        return
    user = await call.hass.auth.async_get_user(user_id)
    if user is None:
        raise UnknownUser(context=call.context)
    if not user.is_admin:
        raise _error("admin_only")


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the card, the services and the intents, shared by all wake-up lights."""
    domain_data(hass)["card_url"] = await async_register_card(hass)
    async_setup_intents(hass)

    def register(
        service: str,
        schema: vol.Schema,
        action: Action,
        supports_response: SupportsResponse = SupportsResponse.NONE,
        flag: str | None = None,
        admin: bool = False,
    ) -> None:
        async def handle(call: ServiceCall) -> ServiceResponse:
            if admin:
                await _async_check_admin(call)
            results: dict[str, dict[str, Any]] = {}
            for alarm in await _async_alarms(call):
                result = action(alarm, call)
                if inspect.isawaitable(result):
                    result = await result
                results[alarm.entry.entry_id] = result or {}
            if supports_response is SupportsResponse.NONE:
                return None
            if len(results) == 1:
                return next(iter(results.values()))
            # More than one: each by its config entry, and whether any of them did it.
            response: dict[str, Any] = {"entries": results}
            if flag is not None:
                response[flag] = any(result.get(flag) for result in results.values())
            return response

        hass.services.async_register(
            DOMAIN, service, handle, schema=schema, supports_response=supports_response
        )

    register(SERVICE_START, _START_SCHEMA, _start, SupportsResponse.OPTIONAL, flag="started")
    register(
        SERVICE_STOP,
        _SCHEMA,
        lambda alarm, call: {"stopped": alarm.async_stop(context=call.context)},
        SupportsResponse.OPTIONAL,
        flag="stopped",
    )
    register(
        SERVICE_SNOOZE,
        _SNOOZE_SCHEMA,
        lambda alarm, call: {
            "snoozed": alarm.async_snooze(
                call.data.get(ATTR_DURATION, call.data.get(ATTR_MINUTES)), context=call.context
            )
        },
        SupportsResponse.OPTIONAL,
        flag="snoozed",
    )
    register(SERVICE_SET_EXCEPTION, _SET_EXCEPTION_SCHEMA, _set_exception)
    register(SERVICE_CLEAR_EXCEPTION, _CLEAR_EXCEPTION_SCHEMA, _clear_exception)
    register(SERVICE_SET_VACATION, _SET_VACATION_SCHEMA, _set_vacation)
    register(
        SERVICE_CLEAR_VACATION,
        _CLEAR_VACATION_SCHEMA,
        lambda alarm, call: alarm.clear_vacation(call.data.get(ATTR_START)),
    )
    register(
        SERVICE_GET_SCHEDULE,
        _GET_SCHEDULE_SCHEMA,
        lambda alarm, call: {"days": alarm.schedule_days(call.data[ATTR_DAYS])},
        SupportsResponse.ONLY,
    )
    register(
        SERVICE_SKIP_NEXT,
        _SCHEMA,
        lambda alarm, call: alarm.skip_next(),
        SupportsResponse.OPTIONAL,
        flag="skipped",
    )
    register(
        SERVICE_UNSKIP_NEXT,
        _SCHEMA,
        lambda alarm, call: {"unskipped": alarm.unskip_next()},
        SupportsResponse.OPTIONAL,
        flag="unskipped",
    )
    register(
        SERVICE_GET_SETTINGS,
        _SCHEMA,
        lambda alarm, call: current_settings(alarm.entry),
        SupportsResponse.ONLY,
    )
    register(
        SERVICE_CONFIGURE,
        _CONFIGURE_SCHEMA,
        _async_configure,
        SupportsResponse.OPTIONAL,
        admin=True,
    )
    return True


@callback
def _start(alarm: WakeAlarm, call: ServiceCall) -> dict[str, Any]:
    return alarm.async_start(
        duration=call.data.get(ATTR_DURATION),
        lights=call.data.get(ATTR_LIGHTS),
        auto_off=call.data.get(ATTR_AUTO_OFF),
        context=call.context,
    )


async def _async_configure(alarm: WakeAlarm, call: ServiceCall) -> dict[str, Any]:
    """Change the lights and the build-up, as saving Configure does, and answer with them.

    A wake-up that is going ends first, as with a change under Configure, with this call
    as the cause; then the wake-up light loads again with the new settings.
    """
    hass = call.hass
    entry = alarm.entry
    changes = {key: value for key, value in call.data.items() if key in SETTINGS_FIELDS}
    try:
        options = changed_options(entry, changes)
    except SettingsError as err:
        raise _error(err.error) from err
    if options != dict(entry.options):
        before = settings_of(entry)
        if alarm.run is not None and {**DEFAULT_OPTIONS, **entry.data, **options} != before:
            alarm.async_stop(REASON_OPTIONS, context=call.context)
        hass.config_entries.async_update_entry(entry, options=options)
        await hass.config_entries.async_reload(entry.entry_id)
    return current_settings(entry)


def _range(call: ServiceCall) -> list[date]:
    """The date of a call, or the dates from it up to and including its end_date."""
    first: date = call.data[ATTR_DATE]
    last: date = call.data.get(ATTR_END_DATE, first)
    if last < first:
        raise _error("end_before_start")
    if (last - first).days >= MAX_RANGE_DAYS:
        raise _error("range_too_long", days=str(MAX_RANGE_DAYS))
    return dates(first, last)


@callback
def _set_exception(alarm: WakeAlarm, call: ServiceCall) -> None:
    """Another time, a shift or no alarm for a date or a run of dates: one of the three."""
    days = _range(call)
    given = [
        ATTR_TIME in call.data,
        ATTR_SHIFT in call.data,
        bool(call.data.get(ATTR_SKIP)),
    ]
    if sum(given) != 1:
        raise _error("one_of_time_shift_skip")
    if days[0] < alarm.today_date():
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
    alarm.set_exception(days, exception)


@callback
def _clear_exception(alarm: WakeAlarm, call: ServiceCall) -> None:
    alarm.clear_exception(_range(call))


@callback
def _set_vacation(alarm: WakeAlarm, call: ServiceCall) -> None:
    start: date = call.data[ATTR_START]
    end: date = call.data[ATTR_END]
    if end < start:
        raise _error("end_before_start")
    if end < alarm.today_date():
        raise _error("date_in_past")
    alarm.set_vacation(start, end)


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Bring a config entry up to the current form, or refuse one from a newer version."""
    if entry.version > 1:
        return False
    if entry.minor_version < 2:
        # Options hold only what differs from the defaults, so a new default reaches a
        # wake-up light that never changed it.
        base = {**DEFAULT_OPTIONS, **entry.data}
        options = {key: value for key, value in entry.options.items() if base.get(key) != value}
        hass.config_entries.async_update_entry(entry, options=options, minor_version=2)
        _LOGGER.debug("%s: options brought to version 1.2", entry.title)
    return True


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
    """Remove what a wake-up light stored, and its repair issues."""
    await WakeStore(
        hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}", minor_version=STORAGE_MINOR_VERSION
    ).async_remove()
    for issue_id in issue_ids(entry.entry_id):
        ir.async_delete_issue(hass, DOMAIN, issue_id)
