"""One wake-up light: what it plans and what it does while it runs.

The planner keeps a single timer on the next start of the ramp and works it out again
whenever something it depends on changes, and at midnight. A run is the ramp, the time
the lights stay on after it, and any snooze in between. Both are written to .storage,
so a restart in the middle of a ramp picks it up at the step it should be on, and a
start that was missed while Home Assistant was down is only made up for while the ramp
would still be going.

Every light command carries a context of its own. A light that goes off with any other
context during a run was switched off by someone, and that ends the run.
"""

from __future__ import annotations

import logging
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass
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
    callback,
    split_entity_id,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import (
    async_call_later,
    async_track_point_in_time,
    async_track_state_change_event,
    async_track_time_change,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    AFTER_SNOOZE_RESTORE,
    CONF_AFTER_SNOOZE,
    CONF_AUTO_OFF,
    CONF_DRY_RUN,
    CONF_END_BRIGHTNESS,
    CONF_END_KELVIN,
    CONF_END_STATE,
    CONF_LIGHTS,
    CONF_PRESENCE,
    CONF_PRESENCE_MODE,
    CONF_RAMP_TIMING,
    CONF_SNOOZE,
    CONF_STOP_ON_LIGHT_OFF,
    DEFAULT_OPTIONS,
    DOMAIN,
    END_STATE_DELAY,
    END_STATE_TRANSITION,
    EVENT_FINISHED,
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STOPPED,
    OFF_TRANSITION,
    PRESENCE_ALL,
    PRESENCE_ANY,
    REASON_AUTO_OFF,
    REASON_LIGHT_OFF,
    REASON_OPTIONS,
    REASON_RAMP_DONE,
    REASON_SERVICE,
    STATUS_HOLDING,
    STATUS_OFF,
    STATUS_RAMPING,
    STATUS_SCHEDULED,
    STATUS_SNOOZED,
    STATUS_VACATION,
    STORAGE_VERSION,
    TIMING_FINISH,
)
from .ramp import Ramp, build_ramp, light_data
from .schedule import (
    DayException,
    DayPlan,
    DaySetting,
    Schedule,
    next_plan,
    resolve_day,
)

_LOGGER = logging.getLogger(__name__)

LIGHT_DOMAIN = "light"
ZONE_DOMAIN = "zone"

# Seconds a change waits before it is written, so a burst becomes one write.
SAVE_DELAY = 1

# How many of its own light commands a wake-up light remembers the context of.
OWN_CONTEXTS = 64


def _parse(value: str | None) -> datetime | None:
    return dt_util.parse_datetime(value) if value else None


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def _settings(entry: ConfigEntry) -> dict[str, Any]:
    return {**DEFAULT_OPTIONS, **entry.data, **entry.options}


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
    phase: str = STATUS_RAMPING
    # The last step the lights were sent, -1 before the first.
    step: int = -1
    hold_until: datetime | None = None
    snooze_until: datetime | None = None
    # The step the lights were on when the snooze began.
    resume_step: int = 0

    def as_dict(self) -> dict[str, Any]:
        """The stored form."""
        return {
            "wake": _iso(self.wake),
            "reason": self.reason,
            "started": _iso(self.started),
            "ramp_start": _iso(self.ramp_start),
            "interval": self.interval,
            "phase": self.phase,
            "step": self.step,
            "hold_until": _iso(self.hold_until),
            "snooze_until": _iso(self.snooze_until),
            "resume_step": self.resume_step,
        }

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> Run | None:
        """Read the stored form back, or None when it is not a whole run."""
        wake = _parse(data.get("wake"))
        started = _parse(data.get("started"))
        ramp_start = _parse(data.get("ramp_start"))
        if wake is None or started is None or ramp_start is None:
            return None
        return cls(
            wake=wake,
            reason=str(data.get("reason", REASON_SERVICE)),
            started=started,
            ramp_start=ramp_start,
            interval=float(data.get("interval", 0)),
            phase=str(data.get("phase", STATUS_RAMPING)),
            step=int(data.get("step", -1)),
            hold_until=_parse(data.get("hold_until")),
            snooze_until=_parse(data.get("snooze_until")),
            resume_step=int(data.get("resume_step", 0)),
        )


class WakeAlarm:
    """The schedule, the planner and the run of one wake-up light."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Read the settings; nothing is planned until async_activate."""
        self.hass = hass
        self.entry = entry
        settings = _settings(entry)
        self.options: dict[str, Any] = settings
        self.lights: list[str] = list(settings.get(CONF_LIGHTS) or [])
        self.presence: list[str] = list(settings.get(CONF_PRESENCE) or [])
        self.presence_mode: str = settings.get(CONF_PRESENCE_MODE, PRESENCE_ANY)
        self.dry_run: bool = bool(settings[CONF_DRY_RUN])
        self.ramp: Ramp = build_ramp(settings)
        # How long before the wake time the ramp starts: not at all, or the whole ramp,
        # so the last step is sent at the wake time.
        self.lead: timedelta = (
            self.ramp.duration if settings[CONF_RAMP_TIMING] == TIMING_FINISH else timedelta(0)
        )
        self.schedule = Schedule.default()
        self.next: DayPlan | None = None
        self.today: DayPlan | None = None
        self.run: Run | None = None

        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}"
        )
        # The start the timer was last set on, as it was stored.
        self._planned: dict[str, Any] | None = None
        # The date whose alarm last went, or was passed over because nobody was there.
        # A later time on that date does not make it go again; an exception set after
        # it does.
        self._done: date | None = None
        self._active = False
        self._listeners: set[Callable[[], None]] = set()
        self._own_contexts: deque[str] = deque(maxlen=OWN_CONTEXTS)
        self._unsub_plan: CALLBACK_TYPE | None = None
        self._unsub_run: CALLBACK_TYPE | None = None
        self._unsub_off: CALLBACK_TYPE | None = None
        # The lights that go off when the end state has had its time.
        self._off_lights: list[str] = []
        self._unsub_lights: CALLBACK_TYPE | None = None
        self._unsubs: list[CALLBACK_TYPE] = []

    # Loading, starting and stopping

    async def async_load(self) -> None:
        """Read the schedule and what was going on from .storage."""
        data = await self._store.async_load() or {}
        if schedule := data.get("schedule"):
            self.schedule = Schedule.from_dict(schedule)
        self._planned = data.get("planned")
        if done := data.get("done"):
            self._done = date.fromisoformat(done)
        if run := data.get("run"):
            self.run = Run.from_dict(run)
        self.schedule.prune(self._today())
        self._compute()

    @callback
    def async_activate(self, _hass: HomeAssistant | None = None) -> None:
        """Start planning, once Home Assistant runs and the lights can be reached."""
        if self._active:
            return
        self._active = True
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
        if self.presence:
            self._unsubs.append(
                async_track_state_change_event(self.hass, self.presence, self._on_presence)
            )
        self._replan()

    async def async_unload(self) -> None:
        """Stop the timers and write what is going on, so a reload picks it up.

        A reload because the options changed ends a run first, as a stop does: the lights
        it switched on may not be the lights of the next load.
        """
        if self.run is not None and _settings(self.entry) != self.options:
            self.async_stop(REASON_OPTIONS)
        self._active = False
        for unsub in (self._unsub_plan, self._unsub_run, self._unsub_lights, *self._unsubs):
            if unsub is not None:
                unsub()
        self._unsub_plan = self._unsub_run = self._unsub_lights = None
        self._unsubs.clear()
        if self._unsub_off is not None:
            # The lights were on their way out; do not leave them on the end state.
            self._unsub_off()
            self._turn_off(self._off_lights)
        await self._store.async_save(self._data())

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
            "ramp_start": None,
            "ramp_end": None,
            "ends_at": None,
            "wake_time": None,
            "reason": None,
            "dry_run": self.dry_run,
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
        # When the lights go off, or nothing when they stay on.
        if (minutes := float(self.options[CONF_AUTO_OFF])) > 0:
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
                {"brightness": step.brightness, "kelvin": step.kelvin} for step in self.ramp.steps
            ],
        }

    @property
    def exceptions(self) -> list[dict[str, Any]]:
        """The dates that differ from the schedule, earliest first.

        Each has its date and exactly one of `skip`, `time` as HH:MM and `shift_minutes`.
        """
        found: list[dict[str, Any]] = []
        for day, exception in sorted(self.schedule.exceptions.items()):
            item: dict[str, Any] = {"date": day.isoformat(), **exception.as_dict()}
            if exception.time is not None:
                item["time"] = exception.time.strftime("%H:%M")
            found.append(item)
        return found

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
            try:
                return int(state.state) > 0
            except ValueError:
                return True
        return state.state in (STATE_HOME, STATE_ON)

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
            "run": self.run.as_dict() if self.run else None,
            "ramp": {
                "steps": [[step.brightness, step.kelvin] for step in self.ramp.steps],
                "interval": self.ramp.interval,
                "transition": self.ramp.transition,
                "lead_seconds": self.lead.total_seconds(),
            },
            "presence_ok": self.presence_ok(),
            "time_zone": str(self._zone()),
        }

    # Changing the schedule

    @callback
    def set_enabled(self, enabled: bool) -> None:
        """The master switch."""
        self.schedule.enabled = enabled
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
    def set_exception(self, day: date, exception: DayException) -> None:
        """Another time, a shift or no alarm for one date."""
        self.schedule.exceptions[day] = exception
        if day == self._done:
            # Set on purpose after the alarm went: this one may go again.
            self._done = None
        self._replan()

    @callback
    def clear_exception(self, day: date) -> None:
        """Back to the schedule for one date."""
        self.schedule.exceptions.pop(day, None)
        self._replan()

    @callback
    def set_vacation(self, start: date, end: date) -> None:
        """No alarm from a date up to and including another."""
        self.schedule.vacation = (start, end)
        self._replan()

    @callback
    def clear_vacation(self) -> None:
        """End the vacation."""
        self.schedule.vacation = None
        self._replan()

    def today_date(self) -> date:
        """Today in Home Assistant's time zone."""
        return self._today()

    # Planning

    def _zone(self) -> tzinfo:
        return dt_util.get_default_time_zone()

    def _today(self) -> date:
        return dt_util.now().date()

    def _compute(self) -> None:
        now = dt_util.utcnow()
        zone = self._zone()
        self.next = next_plan(self.schedule, now, zone, self.lead, self._done)
        self.today = resolve_day(self.schedule, self._today(), zone, self.lead)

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
            if self._active and planned is not None and start is not None and start <= now:
                self._planned = None
                self._start_planned(planned)
        self._compute()
        if self._active:
            plan = self.next
            if plan is not None and plan.start is not None and plan.wake is not None:
                self._planned = {
                    "start": _iso(plan.start),
                    "wake": _iso(plan.wake),
                    "reason": plan.reason,
                }
                self._unsub_plan = async_track_point_in_time(self.hass, self._on_start, plan.start)
            else:
                self._planned = None
        self._changed()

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
        self._done = wake.astimezone(self._zone()).date()
        if self.run is not None:
            _LOGGER.info("%s: already running, the planned start is left out", self.entry.title)
            return
        if not self.presence_ok():
            _LOGGER.info("%s: nobody is there, no wake-up now", self.entry.title)
            return
        self._begin(wake, str(planned.get("reason")), start)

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
        self._replan()

    @callback
    def _on_core_config(self, _event: Event) -> None:
        # The time zone may have changed.
        self._replan()

    @callback
    def _on_presence(self, _event: Event[EventStateChangedData]) -> None:
        self._notify()

    # The run

    @callback
    def async_start(self) -> bool:
        """Begin now, whatever the schedule says. False when a run is going."""
        if self.run is not None:
            return False
        now = dt_util.utcnow()
        self._begin(now, REASON_SERVICE, now)
        return True

    @callback
    def async_stop(self, reason: str = REASON_SERVICE) -> bool:
        """End the run: lights to the end state and off. False when nothing runs."""
        run = self.run
        if run is None:
            return False
        # During a snooze the lights are off already.
        self._end(EVENT_STOPPED, reason, lights_off=run.phase != STATUS_SNOOZED)
        return True

    @callback
    def async_snooze(self, minutes: float | None = None) -> bool:
        """Lights off, and on again later. False when no light is on for a run."""
        run = self.run
        if run is None or run.phase == STATUS_SNOOZED:
            return False
        now = dt_util.utcnow()
        duration = timedelta(minutes=minutes or self.options[CONF_SNOOZE])
        self._cancel_run_timer()
        self._unwatch_lights()
        run.resume_step = max(run.step, 0)
        run.phase = STATUS_SNOOZED
        run.hold_until = None
        run.snooze_until = now + duration
        # Straight off: the end state can be brighter than an early step.
        self._turn_off()
        self._unsub_run = async_track_point_in_time(
            self.hass, self._on_snooze_end, run.snooze_until
        )
        self._fire(EVENT_SNOOZED, REASON_SERVICE, run, until=_iso(run.snooze_until))
        self._changed()
        return True

    def _run_ramp(self, run: Run) -> Ramp:
        if run.interval > 0 and run.interval != self.ramp.interval:
            return self.ramp.with_interval(run.interval)
        return self.ramp

    def _begin(self, wake: datetime, reason: str, ramp_start: datetime) -> None:
        if self._unsub_off is not None:
            # Lights still going off from the run before; this run takes them over.
            self._unsub_off()
            self._unsub_off = None
        self.run = run = Run(
            wake=wake,
            reason=reason,
            started=ramp_start,
            ramp_start=ramp_start,
            interval=self.ramp.interval,
        )
        self._fire(EVENT_STARTED, reason, run)
        self._watch_lights()
        self._advance()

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
            self._apply(step.brightness, step.kelvin, ramp.transition)
            run.step = index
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
        minutes = float(self.options[CONF_AUTO_OFF])
        if minutes <= 0:
            self._end(EVENT_FINISHED, REASON_RAMP_DONE, lights_off=False)
            return
        run.phase = STATUS_HOLDING
        run.hold_until = run.ramp_start + ramp.duration + timedelta(minutes=minutes)
        self._unsub_run = async_track_point_in_time(self.hass, self._on_hold_end, run.hold_until)

    @callback
    def _on_hold_end(self, _now: datetime) -> None:
        self._unsub_run = None
        if self.run is not None:
            self._end(EVENT_FINISHED, REASON_AUTO_OFF, lights_off=True, only_on=True)

    @callback
    def _on_snooze_end(self, _scheduled: datetime) -> None:
        self._unsub_run = None
        run = self.run
        if run is None:
            return
        self._leave_snooze(run)
        self._watch_lights()
        self._advance()

    def _leave_snooze(self, run: Run) -> None:
        """Set the ramp that follows a snooze: again in half the time, or where it was."""
        until = run.snooze_until or dt_util.utcnow()
        if self.options[CONF_AFTER_SNOOZE] == AFTER_SNOOZE_RESTORE:
            resume = min(run.resume_step, self.ramp.last)
            run.interval = self.ramp.interval
            run.ramp_start = until - self.ramp.offset(resume)
            run.step = resume - 1
        else:
            run.interval = self.ramp.interval / 2
            run.ramp_start = until
            run.step = -1
        run.phase = STATUS_RAMPING
        run.snooze_until = None
        if self._unsub_off is not None:
            self._unsub_off()
            self._unsub_off = None

    def _resume(self, now: datetime) -> None:
        """Pick a stored run up where it should be by now.

        A run whose auto-off fell while Home Assistant was down gets it now, so the lights
        do not stay on all day.
        """
        run = self.run
        if run is None:
            return
        if run.phase == STATUS_SNOOZED:
            if run.snooze_until is not None and run.snooze_until > now:
                self._unsub_run = async_track_point_in_time(
                    self.hass, self._on_snooze_end, run.snooze_until
                )
                return
            self._leave_snooze(run)
        ramp = self._run_ramp(run)
        end = run.ramp_start + ramp.duration
        if (minutes := float(self.options[CONF_AUTO_OFF])) > 0:
            end += timedelta(minutes=minutes)
        if now > end:
            _LOGGER.info("%s: the wake-up that was going has ended meanwhile", self.entry.title)
            if minutes > 0:
                self._end(EVENT_FINISHED, REASON_AUTO_OFF, lights_off=True, only_on=True)
            else:
                self.run = None
            return
        self._watch_lights()
        self._advance()

    def _end(self, event: str, reason: str, *, lights_off: bool, only_on: bool = False) -> None:
        """End the run. With `only_on`, a light someone switched off is left alone."""
        run = self.run
        self.run = None
        self._cancel_run_timer()
        self._unwatch_lights()
        if lights_off:
            self._lights_off(self._still_on(run) if only_on and run is not None else None)
        if run is not None:
            self._fire(event, reason, run)
        self._changed()

    def _cancel_run_timer(self) -> None:
        if self._unsub_run is not None:
            self._unsub_run()
            self._unsub_run = None

    # The lights

    def _watch_lights(self) -> None:
        if self._unsub_lights is None and self.lights and self.options[CONF_STOP_ON_LIGHT_OFF]:
            self._unsub_lights = async_track_state_change_event(
                self.hass, self.lights, self._on_light
            )

    def _unwatch_lights(self) -> None:
        if self._unsub_lights is not None:
            self._unsub_lights()
            self._unsub_lights = None

    @callback
    def _on_light(self, event: Event[EventStateChangedData]) -> None:
        """A light that goes off by another hand than this one ends the run."""
        old, new = event.data["old_state"], event.data["new_state"]
        if old is None or new is None or old.state != STATE_ON or new.state != STATE_OFF:
            return
        if new.context.id in self._own_contexts:
            return
        if self.run is None or self.run.phase not in (STATUS_RAMPING, STATUS_HOLDING):
            return
        _LOGGER.debug("%s: %s was switched off, the wake-up ends", self.entry.title, new.entity_id)
        self.async_stop(REASON_LIGHT_OFF)

    def _still_on(self, run: Run) -> list[str]:
        """The lights of a run, without those that went off while it was going."""
        found = []
        for entity_id in self.lights:
            state = self.hass.states.get(entity_id)
            if state is not None and state.state == STATE_OFF and state.last_changed >= run.started:
                continue
            found.append(entity_id)
        return found

    def _apply(
        self, brightness: int, kelvin: int, transition: float, lights: list[str] | None = None
    ) -> None:
        """Send a brightness and a color temperature, to each light what it can take."""
        groups: dict[tuple[tuple[str, int], ...], list[str]] = {}
        for entity_id in self.lights if lights is None else lights:
            state = self.hass.states.get(entity_id)
            data = light_data(brightness, kelvin, state.attributes if state else None)
            groups.setdefault(tuple(sorted(data.items())), []).append(entity_id)
        for data_items, entity_ids in groups.items():
            self._call(
                SERVICE_TURN_ON,
                {ATTR_ENTITY_ID: entity_ids, **dict(data_items), "transition": transition},
            )

    def _lights_off(self, lights: list[str] | None = None) -> None:
        """Off, by way of the end state so the lights come on warm the next time."""
        lights = self.lights if lights is None else lights
        if self._unsub_off is not None:
            self._unsub_off()
            self._unsub_off = None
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

    def _turn_off(self, lights: list[str] | None = None) -> None:
        self._unsub_off = None
        lights = self.lights if lights is None else lights
        if lights:
            self._call(SERVICE_TURN_OFF, {ATTR_ENTITY_ID: lights, "transition": OFF_TRANSITION})

    def _call(self, service: str, data: dict[str, Any]) -> None:
        if self.dry_run:
            _LOGGER.debug("%s: trial mode, not sent: light.%s %s", self.entry.title, service, data)
            return
        context = Context()
        self._own_contexts.append(context.id)
        self.hass.async_create_task(
            self._async_call(service, data, context), f"{DOMAIN} light.{service}"
        )

    async def _async_call(self, service: str, data: dict[str, Any], context: Context) -> None:
        try:
            await self.hass.services.async_call(
                LIGHT_DOMAIN, service, data, blocking=True, context=context
            )
        except HomeAssistantError as err:
            _LOGGER.warning("%s: light.%s failed: %s", self.entry.title, service, err)

    # Events, storage and entities

    def _fire(self, event: str, reason: str, run: Run, **extra: Any) -> None:
        device = dr.async_get(self.hass).async_get_device(
            identifiers={(DOMAIN, self.entry.entry_id)}
        )
        self.hass.bus.async_fire(
            event,
            {
                "config_entry_id": self.entry.entry_id,
                "device_id": device.id if device else None,
                "name": self.entry.title,
                "reason": reason,
                "wake_time": _iso(run.wake),
                "dry_run": self.dry_run,
                **extra,
            },
        )

    def _data(self) -> dict[str, Any]:
        return {
            "schedule": self.schedule.as_dict(),
            "planned": self._planned,
            "done": self._done.isoformat() if self._done else None,
            "run": self.run.as_dict() if self.run else None,
        }

    def _changed(self) -> None:
        self._store.async_delay_save(self._data, SAVE_DELAY)
        self._notify()

    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()
