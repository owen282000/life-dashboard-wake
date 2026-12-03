"""One wake-up light: what it plans and what it does while it runs.

The planner keeps a single timer on the next start of the ramp and works it out again
whenever something it depends on changes, and at midnight. A run is the ramp, the time
the lights stay on after it, and any snooze in between. Both are written to .storage,
so a restart in the middle of a ramp picks it up at the step it should be on, and a
start that was missed while Home Assistant was down is only made up for while the ramp
would still be going.

Every light command carries a context of its own, remembered for all wake-up lights
together. A light that goes off with any other context during a run was switched off by
someone, and that ends the run. Each light has a queue of one: a command waits until
the one before it is answered or has timed out, and a newer command replaces it.
"""

from __future__ import annotations

import asyncio
import logging
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass, replace
from datetime import date, datetime, time, timedelta, tzinfo
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_ENTITY_ID,
    EVENT_CORE_CONFIG_UPDATE,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
    STATE_HOME,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    Context,
    Event,
    EventStateChangedData,
    HomeAssistant,
    State,
    callback,
    split_entity_id,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import (
    async_call_later,
    async_track_point_in_time,
    async_track_state_change_event,
    async_track_time_change,
    async_track_time_interval,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    AFTER_SNOOZE_RESTORE,
    CONF_AFTER_SNOOZE,
    CONF_AUTO_OFF,
    CONF_BLOCKERS,
    CONF_CALENDAR,
    CONF_CALENDAR_KEYWORD,
    CONF_CONTROL_LIGHTS,
    CONF_DRY_RUN,
    CONF_END_BRIGHTNESS,
    CONF_END_KELVIN,
    CONF_END_STATE,
    CONF_LIGHTS,
    CONF_NOTIFY,
    CONF_PHONE_ALARM,
    CONF_PRESENCE,
    CONF_PRESENCE_MODE,
    CONF_RAMP_TIMING,
    CONF_SKIP_IF_LIGHT_ON,
    CONF_SNOOZE,
    CONF_STOP_ON_LIGHT_OFF,
    CONF_SUNRISE_COLOR,
    DEFAULT_OPTIONS,
    DOMAIN,
    END_STATE_DELAY,
    END_STATE_TRANSITION,
    EVENT_FINISHED,
    EVENT_SKIPPED,
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STEP,
    EVENT_STOPPED,
    OFF_TRANSITION,
    PRESENCE_ALL,
    PRESENCE_ANY,
    REASON_AUTO_OFF,
    REASON_DISABLED,
    REASON_LIGHT_OFF,
    REASON_OPTIONS,
    REASON_RAMP_DONE,
    REASON_SERVICE,
    SKIP_AWAY,
    SKIP_BLOCKED,
    SKIP_CALENDAR,
    SKIP_LIGHT_ON,
    SOURCE_CALENDAR,
    SOURCE_EXCEPTION,
    SOURCE_VACATION,
    STATUS_HOLDING,
    STATUS_OFF,
    STATUS_RAMPING,
    STATUS_SCHEDULED,
    STATUS_SNOOZED,
    STATUS_VACATION,
    STORAGE_MINOR_VERSION,
    STORAGE_VERSION,
    TIMING_FINISH,
)
from .notifications import EVENT_NOTIFICATION_ACTION, PhoneNotifier
from .ramp import Ramp, build_ramp, light_data
from .schedule import (
    DayException,
    DayPlan,
    DaySetting,
    Outside,
    Schedule,
    effective_time,
    next_plan,
    resolve_day,
)

_LOGGER = logging.getLogger(__name__)

LIGHT_DOMAIN = "light"
ZONE_DOMAIN = "zone"
CALENDAR_DOMAIN = "calendar"

# Seconds a change waits before it is written, so a burst becomes one write.
SAVE_DELAY = 1

# How many light commands of all wake-up lights together are remembered by context.
OWN_CONTEXTS = 256

# Seconds a light gets to answer a command; a light that hangs must not hold up the
# next step or the shutdown of Home Assistant.
LIGHT_TIMEOUT = 15

# A chosen light that has been unavailable this long gets a repair issue.
UNAVAILABLE_ISSUE_AFTER = timedelta(hours=1)
ISSUE_CHECK_INTERVAL = timedelta(minutes=15)

# How far ahead the calendar is read, and how often.
CALENDAR_DAYS = 32
CALENDAR_INTERVAL = timedelta(minutes=30)

ISSUE_MISSING = "missing_lights"
ISSUE_UNAVAILABLE = "unavailable_lights"

_GONE = (None, STATE_UNAVAILABLE, STATE_UNKNOWN)


def _parse(value: Any) -> datetime | None:
    return dt_util.parse_datetime(value) if isinstance(value, str) and value else None


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def _hs(value: tuple[float, float] | None) -> list[float] | None:
    """A color as the attributes and events show it."""
    return list(value) if value is not None else None


def settings_of(entry: ConfigEntry) -> dict[str, Any]:
    """The defaults, with what was set when adding it and under Configure on top."""
    return {**DEFAULT_OPTIONS, **entry.data, **entry.options}


def domain_data(hass: HomeAssistant) -> dict[str, Any]:
    """What all wake-up lights share: their light contexts and each other."""
    data: dict[str, Any] = hass.data.setdefault(DOMAIN, {})
    data.setdefault("contexts", deque(maxlen=OWN_CONTEXTS))
    data.setdefault("alarms", {})
    return data


def issue_ids(entry_id: str) -> tuple[str, str]:
    """The repair issues a wake-up light can raise."""
    return f"{entry_id}_{ISSUE_MISSING}", f"{entry_id}_{ISSUE_UNAVAILABLE}"


class WakeStore(Store[dict[str, Any]]):
    """The stored schedule and run, brought up to the current form when read."""

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        if old_major_version > STORAGE_VERSION:
            raise NotImplementedError
        data = dict(old_data) if isinstance(old_data, dict) else {}
        if old_minor_version < 2 and isinstance(data.get("schedule"), dict):
            # One vacation became a list of them.
            schedule = dict(data["schedule"])
            vacation = schedule.pop("vacation", None)
            schedule["vacations"] = [vacation] if vacation else []
            data["schedule"] = schedule
        return data


@dataclass
class Run:
    """A wake-up in progress."""

    # The wake moment this run belongs to, and why it started.
    wake: datetime
    reason: str
    # When the run began, which stays the same through a snooze.
    started: datetime
    # The start of the ramp that is going now, and the seconds between its steps.
    ramp_start: datetime
    interval: float
    # The seconds between two steps this run began with, before any snooze.
    base_interval: float = 0
    phase: str = STATUS_RAMPING
    # The last step the lights were sent, -1 before the first.
    step: int = -1
    hold_until: datetime | None = None
    snooze_until: datetime | None = None
    # The step the lights were on when the snooze began.
    resume_step: int = 0
    # Lights and an auto-off in minutes for this run only, given to the start service.
    lights: list[str] | None = None
    auto_off: float | None = None

    def as_dict(self) -> dict[str, Any]:
        """The stored form."""
        return {
            "wake": _iso(self.wake),
            "reason": self.reason,
            "started": _iso(self.started),
            "ramp_start": _iso(self.ramp_start),
            "interval": self.interval,
            "base_interval": self.base_interval,
            "phase": self.phase,
            "step": self.step,
            "hold_until": _iso(self.hold_until),
            "snooze_until": _iso(self.snooze_until),
            "resume_step": self.resume_step,
            "lights": self.lights,
            "auto_off": self.auto_off,
        }

    @classmethod
    def from_dict(cls, data: Any) -> Run | None:
        """Read the stored form back, or None when it is not a whole run."""
        if not isinstance(data, Mapping):
            return None
        wake = _parse(data.get("wake"))
        started = _parse(data.get("started"))
        ramp_start = _parse(data.get("ramp_start"))
        if wake is None or started is None or ramp_start is None:
            return None
        try:
            interval = float(data.get("interval", 0))
            lights = data.get("lights")
            auto_off = data.get("auto_off")
            return cls(
                wake=wake,
                reason=str(data.get("reason", REASON_SERVICE)),
                started=started,
                ramp_start=ramp_start,
                interval=interval,
                base_interval=float(data.get("base_interval") or interval),
                phase=str(data.get("phase", STATUS_RAMPING)),
                step=int(data.get("step", -1)),
                hold_until=_parse(data.get("hold_until")),
                snooze_until=_parse(data.get("snooze_until")),
                resume_step=int(data.get("resume_step", 0)),
                lights=[str(light) for light in lights] if isinstance(lights, list) else None,
                auto_off=float(auto_off) if auto_off is not None else None,
            )
        except (TypeError, ValueError):
            return None


class WakeAlarm:
    """The schedule, the planner and the run of one wake-up light."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Read the settings; nothing is planned until async_activate."""
        self.hass = hass
        self.entry = entry
        settings = settings_of(entry)
        self.options: dict[str, Any] = settings
        self.lights: list[str] = list(settings.get(CONF_LIGHTS) or [])
        self.presence: list[str] = list(settings.get(CONF_PRESENCE) or [])
        self.presence_mode: str = settings.get(CONF_PRESENCE_MODE, PRESENCE_ANY)
        self.blockers: list[str] = list(settings.get(CONF_BLOCKERS) or [])
        self.calendar: str | None = settings.get(CONF_CALENDAR) or None
        self.calendar_keyword: str = str(settings.get(CONF_CALENDAR_KEYWORD) or "").strip()
        self.phone_alarm: str | None = settings.get(CONF_PHONE_ALARM) or None
        self.dry_run: bool = bool(settings[CONF_DRY_RUN])
        self.control_lights: bool = bool(settings[CONF_CONTROL_LIGHTS])
        self.ramp: Ramp = build_ramp(settings)
        # How long before the wake time the ramp starts: not at all, or the whole ramp,
        # so the last step is sent at the wake time.
        self.lead: timedelta = (
            self.ramp.duration if settings[CONF_RAMP_TIMING] == TIMING_FINISH else timedelta(0)
        )
        self.phone = PhoneNotifier(self, list(settings.get(CONF_NOTIFY) or []))
        self.schedule = Schedule.default()
        self.next: DayPlan | None = None
        self.today: DayPlan | None = None
        self.run: Run | None = None

        self._store = WakeStore(
            hass,
            STORAGE_VERSION,
            f"{DOMAIN}.{entry.entry_id}",
            minor_version=STORAGE_MINOR_VERSION,
        )
        shared = domain_data(hass)
        self._contexts: deque[str] = shared["contexts"]
        self._alarms: dict[str, WakeAlarm] = shared["alarms"]
        # The start the timer was last set on, as it was stored.
        self._planned: dict[str, Any] | None = None
        # The date whose alarm last went, or was passed over because nobody was there.
        # A later time on that date does not make it go again; an exception set after
        # it does.
        self._done: date | None = None
        # The date that was passed over at its start, and why.
        self._skipped: tuple[date, str] | None = None
        # The date skip_next gave a skip, with the exception it replaced.
        self._skip_next: tuple[date, DayException | None] | None = None
        self._unsub_skip_next: CALLBACK_TYPE | None = None
        self._calendar_days: frozenset[date] = frozenset()
        self._active = False
        self._listeners: set[Callable[[], None]] = set()
        self._unsub_plan: CALLBACK_TYPE | None = None
        self._unsub_run: CALLBACK_TYPE | None = None
        self._unsub_off: CALLBACK_TYPE | None = None
        # The lights that go off when the end state has had its time.
        self._off_lights: list[str] = []
        self._unsub_lights: CALLBACK_TYPE | None = None
        self._tracked: frozenset[str] = frozenset()
        self._unsubs: list[CALLBACK_TYPE] = []
        # Per light the command that waits for the one before it, and the lights with a
        # command on its way.
        self._queued: dict[str, tuple[str, dict[str, Any]]] = {}
        self._busy: set[str] = set()
        self._tasks: set[asyncio.Task[None]] = set()

    # Loading, starting and stopping

    async def async_load(self) -> None:
        """Read the schedule and what was going on from .storage."""
        data = await self._store.async_load()
        if not isinstance(data, dict):
            data = {}
        self.schedule = Schedule.from_dict(data.get("schedule"))
        planned = data.get("planned")
        self._planned = planned if isinstance(planned, dict) else None
        try:
            self._done = date.fromisoformat(data["done"]) if data.get("done") else None
        except (TypeError, ValueError):
            self._done = None
        self._skipped = self._read_skipped(data.get("skipped"))
        self._skip_next = self._read_skip_next(data.get("skip_next"))
        self.run = Run.from_dict(data.get("run"))
        self.schedule.prune(self._today())
        self._compute()

    @staticmethod
    def _read_skipped(value: Any) -> tuple[date, str] | None:
        try:
            return date.fromisoformat(value["date"]), str(value["reason"])
        except (TypeError, ValueError, KeyError):
            return None

    @staticmethod
    def _read_skip_next(value: Any) -> tuple[date, DayException | None] | None:
        try:
            previous = value.get("previous")
            return date.fromisoformat(value["date"]), (
                DayException.from_dict(previous) if isinstance(previous, Mapping) else None
            )
        except (AttributeError, TypeError, ValueError, KeyError):
            return None

    @callback
    def async_activate(self, _hass: HomeAssistant | None = None) -> None:
        """Start planning, once Home Assistant runs and the lights can be reached."""
        if self._active:
            return
        self._active = True
        self._alarms[self.entry.entry_id] = self
        now = dt_util.utcnow()
        if self.run is not None:
            self._resume(now)
        if self.run is None and self._planned is not None:
            self._catch_up(now)
        self._unsubs.append(
            async_track_time_change(self.hass, self._on_midnight, hour=0, minute=0, second=0)
        )
        self._unsubs.append(
            self.hass.bus.async_listen(EVENT_CORE_CONFIG_UPDATE, self._on_core_config)
        )
        self._unsubs.append(
            async_track_time_interval(self.hass, self._on_issue_check, ISSUE_CHECK_INTERVAL)
        )
        if self.presence:
            self._unsubs.append(
                async_track_state_change_event(self.hass, self.presence, self._on_presence)
            )
        if self.phone.services:
            self._unsubs.append(
                self.hass.bus.async_listen(EVENT_NOTIFICATION_ACTION, self.phone.on_action)
            )
        if self.phone_alarm:
            self._unsubs.append(
                async_track_state_change_event(self.hass, [self.phone_alarm], self._on_phone)
            )
        if self.calendar:
            self._unsubs.append(
                async_track_state_change_event(self.hass, [self.calendar], self._on_calendar)
            )
            self._unsubs.append(
                async_track_time_interval(self.hass, self._on_calendar, CALENDAR_INTERVAL)
            )
            self._refresh_calendar()
        self._track_lights()
        self._check_lights()
        self._replan()

    async def async_unload(self) -> None:
        """Stop the timers and write what is going on, so a reload picks it up.

        A reload because the options changed ends a run first, as a stop does: the lights
        it switched on may not be the lights of the next load.
        """
        if self.run is not None and settings_of(self.entry) != self.options:
            self.async_stop(REASON_OPTIONS)
        self._active = False
        if self._alarms.get(self.entry.entry_id) is self:
            del self._alarms[self.entry.entry_id]
        for unsub in (
            self._unsub_plan,
            self._unsub_run,
            self._unsub_lights,
            self._unsub_skip_next,
            *self._unsubs,
        ):
            if unsub is not None:
                unsub()
        self._unsub_plan = self._unsub_run = self._unsub_lights = self._unsub_skip_next = None
        self._tracked = frozenset()
        self._unsubs.clear()
        if self._unsub_off is not None:
            # The lights were on their way out; do not leave them on the end state.
            self._unsub_off()
            self._turn_off(self._off_lights)
        for issue_id in issue_ids(self.entry.entry_id):
            ir.async_delete_issue(self.hass, DOMAIN, issue_id)
        await self._async_drain()
        await self._store.async_save(self._data())

    async def _async_drain(self) -> None:
        """Let the light commands on their way finish, as long as a light may take."""
        try:
            async with asyncio.timeout(LIGHT_TIMEOUT):
                while self._tasks:
                    await asyncio.wait(set(self._tasks))
        except TimeoutError:
            _LOGGER.warning("%s: a light did not answer before unloading", self.entry.title)

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` whenever something an entity shows has changed."""
        self._listeners.add(listener)

        @callback
        def remove() -> None:
            self._listeners.discard(listener)

        return remove

    # What the entities read

    @property
    def status(self) -> str:
        """What the wake-up light is doing."""
        if self.run is not None:
            return self.run.phase
        if not self.schedule.enabled:
            return STATUS_OFF
        if self.schedule.in_vacation(self._today()):
            return STATUS_VACATION
        return STATUS_SCHEDULED if self.next is not None else STATUS_OFF

    @property
    def status_attributes(self) -> dict[str, Any]:
        """The step the run is on, and when the ramp and the run end."""
        run = self.run
        attributes: dict[str, Any] = {
            "step": None,
            "step_count": len(self.ramp.steps),
            "brightness": None,
            "kelvin": None,
            "hs_color": None,
            "ramp_start": None,
            "ramp_end": None,
            "ends_at": None,
            "wake_time": None,
            "reason": None,
            "dry_run": self.dry_run,
            "unavailable_lights": self.unavailable_lights(),
        }
        if run is None:
            return attributes
        ramp = self._run_ramp(run)
        ramp_end = run.ramp_start + ramp.duration
        attributes["wake_time"] = _iso(run.wake)
        attributes["reason"] = run.reason
        attributes["ramp_start"] = _iso(run.ramp_start)
        attributes["ramp_end"] = _iso(ramp_end)
        if run.phase == STATUS_SNOOZED:
            # The lights are off: the ramp is the one the snooze cut in on, and what
            # ends is the snooze.
            attributes["ends_at"] = _iso(run.snooze_until)
            return attributes
        if 0 <= run.step <= ramp.last:
            attributes["step"] = run.step + 1
            attributes["brightness"] = ramp.steps[run.step].brightness
            attributes["kelvin"] = ramp.steps[run.step].kelvin
            attributes["hs_color"] = _hs(ramp.steps[run.step].hs_color)
        # When the lights go off, or nothing when they stay on.
        if (minutes := self._auto_off(run)) > 0:
            attributes["ends_at"] = _iso(ramp_end + timedelta(minutes=minutes))
        return attributes

    @property
    def ramp_attributes(self) -> dict[str, Any]:
        """How the light comes on, for a card that draws it."""
        return {
            "ramp_minutes": round(self.ramp.duration.total_seconds() / 60, 2),
            "ramp_lead_minutes": round(self.lead.total_seconds() / 60, 2),
            "hold_minutes": float(self.options[CONF_AUTO_OFF]),
            "ramp_steps": [
                {
                    "brightness": step.brightness,
                    "kelvin": step.kelvin,
                    "hs_color": _hs(step.hs_color),
                }
                for step in self.ramp.steps
            ],
            "sunrise_color": bool(self.options[CONF_SUNRISE_COLOR]),
        }

    @property
    def exceptions(self) -> list[dict[str, Any]]:
        """The dates that differ from the schedule, earliest first.

        Each has its date, exactly one of `skip`, `time` as HH:MM and `shift_minutes`,
        and `effective`: the wake time it comes to, or None.
        """
        found: list[dict[str, Any]] = []
        for day, exception in sorted(self.schedule.exceptions.items()):
            item: dict[str, Any] = {"date": day.isoformat(), **exception.as_dict()}
            if exception.time is not None:
                item["time"] = exception.time.strftime("%H:%M")
            effective = effective_time(self.schedule.days[day.weekday()], exception)
            item["effective"] = effective.strftime("%H:%M") if effective else None
            found.append(item)
        return found

    @property
    def today_source(self) -> str | None:
        """Where today's wake-up comes from, or why it was passed over."""
        if (skipped := self._skipped_today()) is not None:
            return skipped
        return self.today.source if self.today else None

    def _skipped_today(self) -> str | None:
        if self._skipped is not None and self._skipped[0] == self._today():
            return self._skipped[1]
        return None

    @property
    def today_plan(self) -> DayPlan | None:
        """Today's plan, without a wake moment when it was passed over at its start."""
        if self._skipped_today() is not None:
            return None
        return self.today

    @callback
    def presence_ok(self) -> bool:
        """Whether the alarm would go right now as far as presence is concerned."""
        if not self.presence:
            return True
        present = [self._is_present(entity_id) for entity_id in self.presence]
        return all(present) if self.presence_mode == PRESENCE_ALL else any(present)

    def _is_present(self, entity_id: str) -> bool:
        state = self.hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            # An alarm that stays quiet because a sensor dropped out is worse than
            # one that goes in an empty room.
            return True
        if split_entity_id(entity_id)[0] == ZONE_DOMAIN:
            # A zone counts the people in it; anything that is no number counts as there.
            return not state.state.isdigit() or int(state.state) > 0
        return state.state in (STATE_HOME, STATE_ON)

    def _blocked(self) -> bool:
        """Whether one of the entities that hold the wake-up back is on or home."""
        for entity_id in self.blockers:
            state = self.hass.states.get(entity_id)
            if state is not None and state.state in (STATE_ON, STATE_HOME):
                return True
        return False

    def unavailable_lights(self) -> list[str]:
        """The chosen lights that are unavailable or not there at all."""
        return [
            entity_id
            for entity_id in self._watched()
            if (state := self.hass.states.get(entity_id)) is None
            or state.state == STATE_UNAVAILABLE
        ]

    def schedule_days(self, count: int) -> list[dict[str, Any]]:
        """What each of the coming days does, from today, as get_schedule returns it."""
        zone = self._zone()
        outside = self._outside()
        today = self._today()
        found = []
        for offset in range(count):
            day = today + timedelta(days=offset)
            plan = resolve_day(self.schedule, day, zone, self.lead, outside)
            item: dict[str, Any] = {
                "date": day.isoformat(),
                "wake": _iso(plan.wake),
                "ramp_start": _iso(plan.start),
                "source": plan.source,
            }
            skipped = self._skipped_today() if offset == 0 else None
            if skipped is not None:
                item.update(wake=None, ramp_start=None, source=skipped, skipped_reason=skipped)
            elif plan.source in (SOURCE_CALENDAR, SOURCE_VACATION) or (
                plan.source == SOURCE_EXCEPTION and plan.wake is None
            ):
                item["skipped_reason"] = plan.source
            found.append(item)
        return found

    def diagnostics(self) -> dict[str, Any]:
        """What a bug report needs."""
        return {
            "status": self.status,
            "status_attributes": self.status_attributes,
            "schedule": self.schedule.as_dict(),
            "next": self.next.as_dict() if self.next else None,
            "today": self.today.as_dict() if self.today else None,
            "planned": self._planned,
            "done": self._done.isoformat() if self._done else None,
            "skipped": self._skipped_dict(),
            "skip_next": self._skip_next_dict(),
            "run": self.run.as_dict() if self.run else None,
            "ramp": {
                "steps": [[step.brightness, step.kelvin] for step in self.ramp.steps],
                "interval": self.ramp.interval,
                "transition": self.ramp.transition,
                "lead_seconds": self.lead.total_seconds(),
            },
            "presence_ok": self.presence_ok(),
            "blocked": self._blocked(),
            "calendar_days": sorted(day.isoformat() for day in self._calendar_days),
            "phone_alarm": _iso(self._phone()),
            "time_zone": str(self._zone()),
        }

    # Changing the schedule

    @callback
    def set_enabled(self, enabled: bool, context: Context | None = None) -> None:
        """The master switch. Off also ends a wake-up that is going."""
        self.schedule.enabled = enabled
        if not enabled:
            self.async_stop(REASON_DISABLED, context=context)
        self._replan()

    @callback
    def set_day_time(self, weekday: int, at: time) -> None:
        """The wake time of a weekday."""
        self.schedule.days[weekday] = DaySetting(at, self.schedule.days[weekday].enabled)
        self._replan()

    @callback
    def set_day_enabled(self, weekday: int, enabled: bool) -> None:
        """A weekday on or off."""
        self.schedule.days[weekday] = DaySetting(self.schedule.days[weekday].time, enabled)
        self._replan()

    @callback
    def set_exception(self, days: list[date], exception: DayException) -> None:
        """Another time, a shift or no alarm for one date or a run of dates."""
        for day in days:
            self.schedule.exceptions[day] = exception
        if self._done in days:
            # Set on purpose after the alarm went: this one may go again.
            self._done = None
        self._replan()

    @callback
    def clear_exception(self, days: list[date]) -> None:
        """Back to the schedule for one date or a run of dates."""
        for day in days:
            self.schedule.exceptions.pop(day, None)
        self._replan()

    @callback
    def set_vacation(self, start: date, end: date) -> None:
        """No alarm from a date up to and including another, next to other vacations."""
        self.schedule.add_vacation(start, end)
        self._replan()

    @callback
    def clear_vacation(self, day: date | None = None) -> None:
        """End the vacation that holds a date, or all of them."""
        self.schedule.remove_vacation(day)
        self._replan()

    @callback
    def skip_next(self) -> dict[str, Any]:
        """Skip the next wake-up that would go, and remember what that date had before.

        Asked again while that skip stands, it answers with the same date: one tap on a
        button does not skip two mornings.
        """
        if (skipped := self.skipped_next) is not None:
            return {"skipped": True, **skipped}
        plan = self.next
        if plan is None:
            return {"skipped": False}
        self._skip_next = (plan.day, self.schedule.exceptions.get(plan.day))
        self.schedule.exceptions[plan.day] = DayException(skip=True)
        self._replan()
        return {"skipped": True, **(self.skipped_next or {})}

    @callback
    def unskip_next(self) -> bool:
        """Undo skip_next: the date gets back what it had. False when nothing was skipped."""
        if self.skipped_next is None or self._skip_next is None:
            return False
        day, previous = self._skip_next
        self._skip_next = None
        if previous is None:
            self.schedule.exceptions.pop(day, None)
        else:
            self.schedule.exceptions[day] = previous
        self._replan()
        return True

    @property
    def skipped_next(self) -> dict[str, Any] | None:
        """The wake-up skip_next skipped, as long as that skip stands and lies ahead.

        `wake` is the moment it would have gone, or None when the date would not have
        gone anyway, such as in a vacation set later.
        """
        if self._skip_next is None:
            return None
        day, previous = self._skip_next
        if day < self._today() or self.schedule.exceptions.get(day) != DayException(skip=True):
            return None
        wake = self._unskipped_wake(day, previous)
        if wake is not None and wake <= dt_util.utcnow():
            return None
        return {"date": day.isoformat(), "wake": _iso(wake)}

    def _unskipped_wake(self, day: date, previous: DayException | None) -> datetime | None:
        """The moment a date would wake at without the skip of skip_next."""
        exceptions = {key: value for key, value in self.schedule.exceptions.items() if key != day}
        if previous is not None:
            exceptions[day] = previous
        plan = resolve_day(
            replace(self.schedule, enabled=True, exceptions=exceptions),
            day,
            self._zone(),
            self.lead,
            self._outside(),
        )
        return plan.wake or plan.skipped_wake

    def today_date(self) -> date:
        """Today in Home Assistant's time zone."""
        return self._today()

    # Planning

    def _zone(self) -> tzinfo:
        return dt_util.get_default_time_zone()

    def _today(self) -> date:
        return dt_util.now().date()

    def _phone(self) -> datetime | None:
        """The next alarm of the phone, when there is one."""
        if not self.phone_alarm or (state := self.hass.states.get(self.phone_alarm)) is None:
            return None
        return _parse(state.state)

    def _outside(self) -> Outside:
        return Outside(calendar=self._calendar_days, phone=self._phone())

    def _compute(self) -> DayPlan | None:
        """Work out the next and today's wake-up; returns what the timer goes on."""
        now = dt_util.utcnow()
        zone = self._zone()
        outside = self._outside()
        self.next = next_plan(self.schedule, now, zone, self.lead, self._done, outside)
        self.today = resolve_day(self.schedule, self._today(), zone, self.lead, outside)
        return next_plan(self.schedule, now, zone, self.lead, self._done, outside, with_skips=True)

    @callback
    def _replan(self) -> None:
        """Work out the next start again and set the one timer on it."""
        if self._unsub_plan is not None:
            self._unsub_plan()
            self._unsub_plan = None
            # A start that is due this very moment, with its timer not yet run, must
            # not get lost because something else asked to plan again first.
            now = dt_util.utcnow()
            planned = self._planned
            start = _parse(planned.get("start")) if planned else None
            if planned is not None and start is not None and start <= now:
                self._planned = None
                self._start_planned(planned)
        timer = self._compute()
        self._watch_skip_next()
        if self._active:
            if timer is not None and timer.start is not None and timer.wake is not None:
                self._planned = {
                    "start": _iso(timer.start),
                    "wake": _iso(timer.wake),
                    "reason": timer.reason,
                }
            elif timer is not None and timer.skipped_start is not None:
                self._planned = {
                    "start": _iso(timer.skipped_start),
                    "wake": _iso(timer.skipped_wake),
                    "reason": timer.reason,
                    "skip": SKIP_CALENDAR,
                }
            else:
                self._planned = None
            if self._planned is not None:
                self._unsub_plan = async_track_point_in_time(
                    self.hass, self._on_start, _parse(self._planned["start"])
                )
        self._changed()

    def _watch_skip_next(self) -> None:
        """Forget a skip_next that no longer stands, and look again when its moment passes."""
        if self._unsub_skip_next is not None:
            self._unsub_skip_next()
            self._unsub_skip_next = None
        if self._skip_next is None:
            return
        skipped = self.skipped_next
        if skipped is None:
            self._skip_next = None
            return
        if self._active and (wake := _parse(skipped["wake"])) is not None:
            self._unsub_skip_next = async_track_point_in_time(
                self.hass, self._on_skip_next_passed, wake
            )

    @callback
    def _on_skip_next_passed(self, _now: datetime) -> None:
        self._unsub_skip_next = None
        self._replan()

    @callback
    def _on_start(self, _scheduled: datetime) -> None:
        """The moment the ramp should begin."""
        self._unsub_plan = None
        planned = self._planned
        self._planned = None
        if planned is not None:
            self._start_planned(planned)
        self._replan()

    def _start_planned(self, planned: Mapping[str, Any]) -> None:
        start = _parse(planned.get("start"))
        wake = _parse(planned.get("wake"))
        if start is None or wake is None:
            return
        day = wake.astimezone(self._zone()).date()
        self._done = day
        if self.run is not None:
            _LOGGER.info("%s: already running, the planned start is left out", self.entry.title)
            return
        if skip := planned.get("skip") or self._skip_reason():
            self._skip(day, wake, str(skip))
            return
        self._begin(wake, str(planned.get("reason")), start)

    def _skip_reason(self) -> str | None:
        """Why a planned wake-up does not go right now, or None when it does."""
        if not self.presence_ok():
            return SKIP_AWAY
        if self._blocked():
            return SKIP_BLOCKED
        if self.options[CONF_SKIP_IF_LIGHT_ON] and any(
            (state := self.hass.states.get(entity_id)) is not None and state.state == STATE_ON
            for entity_id in self.lights
        ):
            return SKIP_LIGHT_ON
        return None

    def _skip(self, day: date, wake: datetime, reason: str) -> None:
        _LOGGER.info("%s: no wake-up on %s (%s)", self.entry.title, day, reason)
        self._skipped = (day, reason)
        self._fire(EVENT_SKIPPED, reason=reason, wake_time=_iso(wake), date=day.isoformat())

    def _catch_up(self, now: datetime) -> None:
        """A start that passed while Home Assistant was not running."""
        planned = self._planned
        start = _parse(planned.get("start")) if planned else None
        if planned is None or start is None or start > now:
            return
        self._planned = None
        # A single step has no length; give it a minute.
        if now - start > max(self.ramp.duration, timedelta(minutes=1)):
            if (wake := _parse(planned.get("wake"))) is not None:
                self._done = wake.astimezone(self._zone()).date()
            _LOGGER.info(
                "%s: the wake-up of %s was missed and is not made up for",
                self.entry.title,
                planned.get("wake"),
            )
            return
        self._start_planned(planned)

    @callback
    def _on_midnight(self, _now: datetime) -> None:
        self.schedule.prune(self._today())
        self._refresh_calendar()
        self._replan()

    @callback
    def _on_core_config(self, _event: Event) -> None:
        # The time zone may have changed.
        self._replan()

    @callback
    def _on_presence(self, _event: Event[EventStateChangedData]) -> None:
        self._notify()

    @callback
    def _on_phone(self, _event: Event[EventStateChangedData]) -> None:
        self._replan()

    # The calendar

    @callback
    def _on_calendar(self, _event: Any) -> None:
        self._refresh_calendar()

    def _refresh_calendar(self) -> None:
        if self.calendar:
            self.entry.async_create_background_task(
                self.hass, self._async_refresh_calendar(), f"{DOMAIN} calendar"
            )

    async def _async_refresh_calendar(self) -> None:
        """Read which coming dates have an appointment that skips the wake-up."""
        assert self.calendar is not None
        start = dt_util.start_of_local_day()
        try:
            async with asyncio.timeout(LIGHT_TIMEOUT):
                response = await self.hass.services.async_call(
                    CALENDAR_DOMAIN,
                    "get_events",
                    {
                        ATTR_ENTITY_ID: self.calendar,
                        "start_date_time": start,
                        "end_date_time": start + timedelta(days=CALENDAR_DAYS),
                    },
                    blocking=True,
                    return_response=True,
                )
        except (HomeAssistantError, TimeoutError) as err:
            _LOGGER.warning("%s: could not read %s: %s", self.entry.title, self.calendar, err)
            return
        events = ((response or {}).get(self.calendar) or {}).get("events") or []
        days = frozenset(day for event in events for day in self._calendar_dates(event))
        if days != self._calendar_days and self._active:
            self._calendar_days = days
            self._replan()

    def _calendar_dates(self, event: Any) -> list[date]:
        """The dates an appointment skips: every day of one that lasts all day, or the
        day a timed one begins on when its title holds the keyword."""
        if not isinstance(event, Mapping):
            return []
        summary = str(event.get("summary") or "")
        start, end = str(event.get("start") or ""), str(event.get("end") or "")
        all_day = len(start) == 10
        if self.calendar_keyword:
            if self.calendar_keyword.casefold() not in summary.casefold():
                return []
        elif not all_day:
            return []
        try:
            if all_day:
                first = date.fromisoformat(start)
                # The end of an appointment that lasts all day is the day after it.
                last = date.fromisoformat(end) - timedelta(days=1) if end else first
                return [first + timedelta(days=n) for n in range((last - first).days + 1)]
            moment = dt_util.parse_datetime(start)
        except ValueError:
            return []
        return [dt_util.as_local(moment).date()] if moment else []

    # The run

    @callback
    def async_start(
        self,
        *,
        duration: float | None = None,
        lights: list[str] | None = None,
        auto_off: float | None = None,
        context: Context | None = None,
    ) -> dict[str, Any]:
        """Begin now, whatever the schedule says.

        `duration` (minutes from the first step to the last), `lights` and `auto_off`
        count for this run only.
        """
        if self.run is not None:
            return {"started": False, "reason": "already_running"}
        now = dt_util.utcnow()
        interval = self.ramp.interval
        if duration is not None and self.ramp.last > 0:
            interval = duration * 60 / self.ramp.last
        self._begin(
            now,
            REASON_SERVICE,
            now,
            interval=interval,
            lights=lights,
            auto_off=auto_off,
            context=context,
        )
        return {"started": True}

    @callback
    def async_stop(self, reason: str = REASON_SERVICE, context: Context | None = None) -> bool:
        """End the run: lights to the end state and off. False when nothing runs."""
        run = self.run
        if run is None:
            return False
        # During a snooze the lights are off already.
        self._end(EVENT_STOPPED, reason, lights_off=run.phase != STATUS_SNOOZED, context=context)
        return True

    @callback
    def async_snooze(
        self,
        minutes: float | None = None,
        context: Context | None = None,
        *,
        reason: str = REASON_SERVICE,
    ) -> bool:
        """Lights off, and on again later. False when no light is on for a run."""
        run = self.run
        if run is None or run.phase == STATUS_SNOOZED:
            return False
        now = dt_util.utcnow()
        duration = timedelta(minutes=minutes or self.options[CONF_SNOOZE])
        self._cancel_run_timer()
        run.resume_step = max(run.step, 0)
        run.phase = STATUS_SNOOZED
        run.hold_until = None
        run.snooze_until = now + duration
        # Straight off: the end state can be brighter than an early step.
        self._turn_off(self._mine(self._run_lights(run), ending=True))
        self._unsub_run = async_track_point_in_time(
            self.hass, self._on_snooze_end, run.snooze_until
        )
        self._fire_run(EVENT_SNOOZED, reason, run, context, until=_iso(run.snooze_until))
        self._hand_over(self._run_lights(run))
        self.phone.clear()
        self._changed()
        return True

    def _run_ramp(self, run: Run) -> Ramp:
        return self._ramp_at(run.interval)

    def _ramp_at(self, interval: float) -> Ramp:
        if interval > 0 and interval != self.ramp.interval:
            return self.ramp.with_interval(interval)
        return self.ramp

    def _run_lights(self, run: Run) -> list[str]:
        return run.lights if run.lights is not None else self.lights

    def _auto_off(self, run: Run) -> float:
        return run.auto_off if run.auto_off is not None else float(self.options[CONF_AUTO_OFF])

    def _begin(
        self,
        wake: datetime,
        reason: str,
        ramp_start: datetime,
        *,
        interval: float | None = None,
        lights: list[str] | None = None,
        auto_off: float | None = None,
        context: Context | None = None,
    ) -> None:
        if self._unsub_off is not None:
            # Lights still going off from the run before; this run takes them over.
            self._unsub_off()
            self._unsub_off = None
        interval = interval or self.ramp.interval
        self.run = run = Run(
            wake=wake,
            reason=reason,
            started=ramp_start,
            ramp_start=ramp_start,
            interval=interval,
            base_interval=interval,
            lights=lights,
            auto_off=auto_off,
        )
        self._track_lights()
        unavailable = [
            entity_id
            for entity_id in self._run_lights(run)
            if (state := self.hass.states.get(entity_id)) is None
            or state.state == STATE_UNAVAILABLE
        ]
        if unavailable:
            _LOGGER.warning(
                "%s: starts while %s cannot be reached; they get the step they should be "
                "on as soon as they are back",
                self.entry.title,
                ", ".join(unavailable),
            )
        self._fire_run(
            EVENT_STARTED,
            reason,
            run,
            context,
            lights=self._run_lights(run),
            unavailable_lights=unavailable,
            step_count=len(self.ramp.steps),
        )
        self._advance()
        if self.run is run:
            self.phone.show()

    @callback
    def _advance(self, _scheduled: datetime | None = None) -> None:
        """Send the step that is due and set the timer on what comes after it.

        A timer hands over the moment it was set for, which is not the moment it runs;
        the step follows from the clock, so a late timer lands on the right step.
        """
        self._unsub_run = None
        run = self.run
        if run is None:
            return
        now = dt_util.utcnow()
        ramp = self._run_ramp(run)
        index = ramp.index_at(now - run.ramp_start)
        if index > run.step:
            step = ramp.steps[index]
            self._apply(
                step.brightness,
                step.kelvin,
                ramp.transition,
                self._mine(self._run_lights(run)),
                hs_color=step.hs_color,
            )
            run.step = index
            self._fire(
                EVENT_STEP,
                step=index + 1,
                step_count=len(ramp.steps),
                brightness=step.brightness,
                kelvin=step.kelvin,
                hs_color=_hs(step.hs_color),
                progress=round(index / ramp.last, 4) if ramp.last else 1.0,
            )
        if index < ramp.last:
            run.phase = STATUS_RAMPING
            self._unsub_run = async_track_point_in_time(
                self.hass, self._advance, run.ramp_start + ramp.offset(index + 1)
            )
        else:
            self._hold(run, ramp)
        self._changed()

    def _hold(self, run: Run, ramp: Ramp) -> None:
        """The ramp is done: keep the lights on for a while, or leave them on."""
        minutes = self._auto_off(run)
        if minutes <= 0:
            self._end(EVENT_FINISHED, REASON_RAMP_DONE, lights_off=False)
            return
        run.phase = STATUS_HOLDING
        run.hold_until = run.ramp_start + ramp.duration + timedelta(minutes=minutes)
        self._unsub_run = async_track_point_in_time(self.hass, self._on_hold_end, run.hold_until)

    @callback
    def _on_hold_end(self, _now: datetime) -> None:
        self._unsub_run = None
        self._end(EVENT_FINISHED, REASON_AUTO_OFF, lights_off=True, only_on=True)

    @callback
    def _on_snooze_end(self, _scheduled: datetime) -> None:
        self._unsub_run = None
        if (run := self.run) is not None:
            self._leave_snooze(run)
            self._advance()
            if self.run is run:
                self.phone.show()

    def _leave_snooze(self, run: Run) -> None:
        """Set the ramp that follows a snooze: again in half the time, or where it was."""
        until = run.snooze_until or dt_util.utcnow()
        base = run.base_interval or self.ramp.interval
        if self.options[CONF_AFTER_SNOOZE] == AFTER_SNOOZE_RESTORE:
            resume = min(run.resume_step, self.ramp.last)
            run.interval = base
            run.ramp_start = until - self._ramp_at(base).offset(resume)
            run.step = resume - 1
        else:
            run.interval = base / 2
            run.ramp_start = until
            run.step = -1
        run.phase = STATUS_RAMPING
        run.snooze_until = None

    def _resume(self, now: datetime) -> None:
        """Pick a stored run up where it should be by now.

        A run whose auto-off fell while Home Assistant was down gets it now, so the lights
        do not stay on all day.
        """
        run = self.run
        assert run is not None
        snoozed = run.phase == STATUS_SNOOZED
        if snoozed:
            if run.snooze_until is not None and run.snooze_until > now:
                self._unsub_run = async_track_point_in_time(
                    self.hass, self._on_snooze_end, run.snooze_until
                )
                return
            self._leave_snooze(run)
        minutes = self._auto_off(run)
        end = run.ramp_start + self._run_ramp(run).duration + timedelta(minutes=max(minutes, 0))
        if now > end:
            # Without an auto-off the lights stay as they are; with one, they go off now.
            _LOGGER.info("%s: the wake-up that was going has ended meanwhile", self.entry.title)
            self._end(
                EVENT_FINISHED,
                REASON_AUTO_OFF if minutes > 0 else REASON_RAMP_DONE,
                lights_off=minutes > 0,
                only_on=True,
            )
            return
        self._advance()
        if snoozed and self.run is run:
            # The snooze ended while Home Assistant was down: the notification is back.
            self.phone.show()

    def _end(
        self,
        event: str,
        reason: str,
        *,
        lights_off: bool,
        only_on: bool = False,
        context: Context | None = None,
    ) -> None:
        """End the run. With `only_on`, a light someone switched off is left alone."""
        run = self.run
        if run is None:
            return
        self.run = None
        self._cancel_run_timer()
        lights = self._run_lights(run)
        if lights_off:
            self._lights_off(self._mine(self._still_on(run) if only_on else lights, ending=True))
        self._fire_run(event, reason, run, context)
        self.phone.clear()
        self._track_lights()
        self._hand_over(lights)
        self._changed()

    def _cancel_run_timer(self) -> None:
        if self._unsub_run is not None:
            self._unsub_run()
            self._unsub_run = None

    # The lights

    def _watched(self) -> list[str]:
        """The chosen lights, and those a run was given for itself."""
        lights = list(self.lights)
        if self.run is not None:
            lights += [light for light in self._run_lights(self.run) if light not in lights]
        return lights

    def _track_lights(self) -> None:
        """Follow the lights that matter now: for a run, and to see them drop out."""
        if not self._active:
            return
        wanted = frozenset(self._watched())
        if wanted == self._tracked:
            return
        if self._unsub_lights is not None:
            self._unsub_lights()
            self._unsub_lights = None
        self._tracked = wanted
        if wanted:
            self._unsub_lights = async_track_state_change_event(
                self.hass, sorted(wanted), self._on_light
            )

    @callback
    def _on_light(self, event: Event[EventStateChangedData]) -> None:
        """A light came back, went away or was switched off."""
        old, new = event.data["old_state"], event.data["new_state"]
        was = old.state if old is not None else None
        now = new.state if new is not None else None
        if (was in _GONE) != (now in _GONE):
            self._check_lights()
            self._notify()
        run = self.run
        if run is None or run.phase == STATUS_SNOOZED or new is None:
            return
        entity_id = new.entity_id
        if entity_id not in self._run_lights(run):
            return
        if was in _GONE and now in (STATE_ON, STATE_OFF):
            # Home Assistant leaves out a light that cannot be reached; now that it is
            # back, it gets the step it should be on.
            _LOGGER.debug("%s: %s is back, it gets the step again", self.entry.title, entity_id)
            self._resend([entity_id])
            return
        if (
            was == STATE_ON
            and now == STATE_OFF
            and self.control_lights
            and self.options[CONF_STOP_ON_LIGHT_OFF]
            and new.context.id not in self._contexts
        ):
            _LOGGER.debug("%s: %s was switched off, the wake-up ends", self.entry.title, entity_id)
            self.async_stop(REASON_LIGHT_OFF, context=new.context)

    def _resend(self, lights: list[str]) -> None:
        """Send the step the run is on to some of its lights."""
        run = self.run
        assert run is not None
        ramp = self._run_ramp(run)
        step = ramp.steps[max(0, min(run.step, ramp.last))]
        lights = [light for light in lights if light in self._run_lights(run)]
        self._apply(
            step.brightness,
            step.kelvin,
            ramp.transition,
            self._mine(lights),
            hs_color=step.hs_color,
        )

    def _others(self) -> list[WakeAlarm]:
        """The other wake-up lights with lights on for a run."""
        return [
            alarm
            for alarm in self._alarms.values()
            if alarm is not self and alarm.run is not None and alarm.run.phase != STATUS_SNOOZED
        ]

    def _mine(self, lights: list[str], *, ending: bool = False) -> list[str]:
        """Leave out lights another wake-up light has a say over.

        Two wake-up lights that share a light do not fight over it: the run that began
        first drives it, and a run that ends leaves it on for the other.
        """
        run = self.run
        taken: set[str] = set()
        for other in self._others():
            assert other.run is not None
            if (
                ending
                or run is None
                or (other.run.started, other.entry.entry_id) < (run.started, self.entry.entry_id)
            ):
                taken.update(other._run_lights(other.run))
        return [light for light in lights if light not in taken]

    def _hand_over(self, lights: list[str]) -> None:
        """Lights this run let go of go to another run that shares them."""
        for other in self._others():
            other._resend(lights)

    def _still_on(self, run: Run) -> list[str]:
        """The lights of a run, without those that went off while it was going."""
        found = []
        for entity_id in self._run_lights(run):
            state = self.hass.states.get(entity_id)
            if state is not None and state.state == STATE_OFF and state.last_changed >= run.started:
                continue
            found.append(entity_id)
        return found

    def _apply(
        self,
        brightness: int,
        kelvin: int,
        transition: float,
        lights: list[str],
        *,
        hs_color: tuple[float, float] | None = None,
    ) -> None:
        """Send a brightness with a color temperature or a color, as each light takes it."""
        for entity_id in lights:
            state = self.hass.states.get(entity_id)
            data = light_data(brightness, kelvin, state.attributes if state else None, hs_color)
            self._queue(entity_id, SERVICE_TURN_ON, {**data, "transition": transition})
        self._flush()

    def _lights_off(self, lights: list[str]) -> None:
        """Off, by way of the end state so the lights come on warm the next time."""
        if not self.options[CONF_END_STATE]:
            self._turn_off(lights)
            return
        if not lights:
            return
        self._apply(
            self.options[CONF_END_BRIGHTNESS],
            self.options[CONF_END_KELVIN],
            END_STATE_TRANSITION,
            lights,
        )
        self._off_lights = lights
        self._unsub_off = async_call_later(self.hass, END_STATE_DELAY, self._on_off_due)

    @callback
    def _on_off_due(self, _now: datetime) -> None:
        self._unsub_off = None
        self._turn_off(self._off_lights)

    def _turn_off(self, lights: list[str]) -> None:
        self._unsub_off = None
        for entity_id in lights:
            self._queue(entity_id, SERVICE_TURN_OFF, {"transition": OFF_TRANSITION})
        self._flush()

    def _queue(self, entity_id: str, service: str, data: dict[str, Any]) -> None:
        if not self.control_lights or self.dry_run:
            _LOGGER.debug(
                "%s: lights left alone, not sent: light.%s %s %s",
                self.entry.title,
                service,
                entity_id,
                data,
            )
            return
        # A command that has not gone out yet is replaced: only the newest counts.
        self._queued.pop(entity_id, None)
        self._queued[entity_id] = (service, data)

    def _flush(self) -> None:
        """Send what is queued for lights without a command on its way, grouped."""
        groups: dict[tuple[str, tuple[tuple[str, Any], ...]], list[str]] = {}
        for entity_id in [light for light in self._queued if light not in self._busy]:
            service, data = self._queued.pop(entity_id)
            groups.setdefault((service, tuple(sorted(data.items()))), []).append(entity_id)
        for (service, items), entity_ids in groups.items():
            self._busy.update(entity_ids)
            context = Context()
            self._contexts.append(context.id)
            task = self.entry.async_create_background_task(
                self.hass,
                self._async_send(service, {ATTR_ENTITY_ID: entity_ids, **dict(items)}, context),
                f"{DOMAIN} light.{service}",
            )
            if not task.done():
                self._tasks.add(task)
                task.add_done_callback(self._tasks.discard)

    async def _async_send(self, service: str, data: dict[str, Any], context: Context) -> None:
        try:
            async with asyncio.timeout(LIGHT_TIMEOUT):
                await self.hass.services.async_call(
                    LIGHT_DOMAIN, service, data, blocking=True, context=context
                )
        except TimeoutError:
            _LOGGER.warning(
                "%s: %s did not answer light.%s within %s seconds",
                self.entry.title,
                ", ".join(data[ATTR_ENTITY_ID]),
                service,
                LIGHT_TIMEOUT,
            )
        except Exception as err:  # noqa: BLE001 - a light must never break the run
            _LOGGER.warning(
                "%s: light.%s for %s failed: %s",
                self.entry.title,
                service,
                ", ".join(data[ATTR_ENTITY_ID]),
                err,
            )
        finally:
            self._busy.difference_update(data[ATTR_ENTITY_ID])
            if any(entity_id in self._queued for entity_id in data[ATTR_ENTITY_ID]):
                self._flush()

    # Repairs

    @callback
    def _on_issue_check(self, _now: datetime) -> None:
        self._check_lights()

    def _check_lights(self) -> None:
        """Raise a repair issue for chosen lights that are gone or long unavailable."""
        now = dt_util.utcnow()
        missing: list[str] = []
        unavailable: list[str] = []
        for entity_id in self.lights:
            state: State | None = self.hass.states.get(entity_id)
            if state is None:
                missing.append(entity_id)
            elif (
                state.state == STATE_UNAVAILABLE
                and now - state.last_changed >= UNAVAILABLE_ISSUE_AFTER
            ):
                unavailable.append(entity_id)
        for issue_id, key, lights in zip(
            issue_ids(self.entry.entry_id),
            (ISSUE_MISSING, ISSUE_UNAVAILABLE),
            (missing, unavailable),
            strict=True,
        ):
            if lights:
                ir.async_create_issue(
                    self.hass,
                    DOMAIN,
                    issue_id,
                    is_fixable=False,
                    severity=ir.IssueSeverity.WARNING,
                    translation_key=key,
                    translation_placeholders={
                        "name": self.entry.title,
                        "lights": ", ".join(lights),
                    },
                )
            else:
                ir.async_delete_issue(self.hass, DOMAIN, issue_id)

    # Events, storage and entities

    def _fire_run(
        self, event: str, reason: str, run: Run, context: Context | None, **extra: Any
    ) -> None:
        self._fire(event, context, reason=reason, wake_time=_iso(run.wake), **extra)

    def _fire(self, event: str, context: Context | None = None, **extra: Any) -> None:
        """Fire an event; one that answers a call carries the caller as its parent."""
        device = dr.async_get(self.hass).async_get_device(
            identifiers={(DOMAIN, self.entry.entry_id)}
        )
        self.hass.bus.async_fire(
            event,
            {
                "device_id": device.id if device else None,
                "entry_id": self.entry.entry_id,
                "name": self.entry.title,
                "dry_run": self.dry_run,
                **extra,
            },
            context=(
                Context(user_id=context.user_id, parent_id=context.id)
                if context is not None
                else None
            ),
        )

    def _skipped_dict(self) -> dict[str, str] | None:
        if self._skipped is None:
            return None
        return {"date": self._skipped[0].isoformat(), "reason": self._skipped[1]}

    def _data(self) -> dict[str, Any]:
        return {
            "schedule": self.schedule.as_dict(),
            "planned": self._planned,
            "done": self._done.isoformat() if self._done else None,
            "skipped": self._skipped_dict(),
            "skip_next": self._skip_next_dict(),
            "run": self.run.as_dict() if self.run else None,
        }

    def _skip_next_dict(self) -> dict[str, Any] | None:
        if self._skip_next is None:
            return None
        day, previous = self._skip_next
        return {"date": day.isoformat(), "previous": previous.as_dict() if previous else None}

    def _changed(self) -> None:
        self._store.async_delay_save(self._data, SAVE_DELAY)
        self._notify()

    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()
