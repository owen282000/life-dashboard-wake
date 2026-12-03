"""When the alarm goes: plain date arithmetic, no Home Assistant.

A day resolves to at most one wake moment. The master switch and a vacation go before
everything else, then an exception for that one date, the next alarm of a phone and
last the time of the weekday. An appointment in the calendar skips whatever that gives,
except a time set for that one date.
All moments are returned in UTC, so subtracting the lead of the ramp is real time and
not wall clock time across a change of the clocks.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from typing import Any

from .const import (
    DEFAULT_ENABLED_DAYS,
    DEFAULT_TIME,
    REASON_PHONE,
    REASON_SCHEDULE,
    REASON_SHIFTED,
    SOURCE_CALENDAR,
    SOURCE_EXCEPTION,
    SOURCE_OFF,
    SOURCE_ONCE,
    SOURCE_PHONE,
    SOURCE_SCHEDULE,
    SOURCE_SHIFT,
    SOURCE_VACATION,
)

_LOGGER = logging.getLogger(__name__)

# Far enough to look past a long vacation, short enough to stay cheap.
HORIZON_DAYS = 400

# The most dates one call can give an exception.
MAX_RANGE_DAYS = 366


@dataclass(frozen=True)
class DaySetting:
    """The wake time of a weekday and whether that day is on."""

    time: time
    enabled: bool


@dataclass(frozen=True)
class DayException:
    """What one date does differently: another time, a shift in minutes, or nothing."""

    time: time | None = None
    shift: int | None = None
    skip: bool = False

    def as_dict(self) -> dict[str, Any]:
        """The stored form, which is also what the attributes show."""
        if self.skip:
            return {"skip": True}
        if self.time is not None:
            return {"time": self.time.isoformat()}
        return {"shift_minutes": self.shift}

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> DayException:
        """Read the stored form back."""
        if data.get("skip"):
            return cls(skip=True)
        if data.get("time") is not None:
            return cls(time=time.fromisoformat(data["time"]).replace(second=0, microsecond=0))
        return cls(shift=int(data.get("shift_minutes") or 0))


def _minutes(at: time) -> int:
    return at.hour * 60 + at.minute


def effective_time(setting: DaySetting, exception: DayException) -> time | None:
    """The wake time an exception comes to on its weekday, or None when it does not go.

    A shift stays within its own date, and does nothing on a day that is off.
    """
    if exception.skip:
        return None
    if exception.time is not None:
        return exception.time
    if not setting.enabled:
        return None
    moved = min(max(_minutes(setting.time) + (exception.shift or 0), 0), 24 * 60 - 1)
    return time(moved // 60, moved % 60)


def dates(start: date, end: date) -> list[date]:
    """Every date from one to another, both included."""
    return [start + timedelta(days=offset) for offset in range((end - start).days + 1)]


@dataclass
class Schedule:
    """Everything that decides when the alarm goes."""

    enabled: bool = True
    days: dict[int, DaySetting] = field(default_factory=dict)
    exceptions: dict[date, DayException] = field(default_factory=dict)
    # Sorted, both ends included, none overlapping or touching another.
    vacations: list[tuple[date, date]] = field(default_factory=list)

    @classmethod
    def default(cls) -> Schedule:
        """A new alarm."""
        return cls(
            days={
                weekday: DaySetting(
                    time.fromisoformat(DEFAULT_TIME), weekday in DEFAULT_ENABLED_DAYS
                )
                for weekday in range(7)
            }
        )

    def as_dict(self) -> dict[str, Any]:
        """The stored form."""
        return {
            "enabled": self.enabled,
            "days": {
                str(weekday): {"time": day.time.isoformat(), "enabled": day.enabled}
                for weekday, day in sorted(self.days.items())
            },
            "exceptions": {
                day.isoformat(): exception.as_dict()
                for day, exception in sorted(self.exceptions.items())
            },
            "vacations": self.vacations_as_list(),
        }

    def vacations_as_list(self) -> list[dict[str, str]]:
        """The vacations as the attributes and .storage show them."""
        return [
            {"start": start.isoformat(), "end": end.isoformat()} for start, end in self.vacations
        ]

    @classmethod
    def from_dict(cls, data: Any) -> Schedule:
        """Read the stored form back.

        Whatever is missing or cannot be read takes its default, part by part, so a
        damaged file costs one day or one exception and not the whole schedule.
        """
        schedule = cls.default()
        if not isinstance(data, Mapping):
            return schedule
        schedule.enabled = bool(data.get("enabled", True))
        days = data.get("days")
        for key, day in days.items() if isinstance(days, Mapping) else ():
            try:
                weekday = int(key)
                if weekday in schedule.days:
                    schedule.days[weekday] = DaySetting(
                        time.fromisoformat(day["time"]).replace(second=0, microsecond=0),
                        bool(day.get("enabled", True)),
                    )
            except (TypeError, ValueError, KeyError, AttributeError):
                _LOGGER.warning("Left out a weekday that could not be read: %s", key)
        exceptions = data.get("exceptions")
        for key, value in exceptions.items() if isinstance(exceptions, Mapping) else ():
            try:
                schedule.exceptions[date.fromisoformat(key)] = DayException.from_dict(value)
            except (TypeError, ValueError, AttributeError):
                _LOGGER.warning("Left out an exception that could not be read: %s", key)
        vacations = data.get("vacations")
        for item in vacations if isinstance(vacations, list) else ():
            try:
                schedule.add_vacation(
                    date.fromisoformat(item["start"]), date.fromisoformat(item["end"])
                )
            except (TypeError, ValueError, KeyError):
                _LOGGER.warning("Left out a vacation that could not be read: %s", item)
        return schedule

    def in_vacation(self, day: date) -> bool:
        """Whether a date falls in a vacation, both ends included."""
        return any(start <= day <= end for start, end in self.vacations)

    def add_vacation(self, start: date, end: date) -> None:
        """Add a period, merged with any it overlaps or touches."""
        periods = sorted([*self.vacations, (min(start, end), max(start, end))])
        merged: list[tuple[date, date]] = []
        for first, last in periods:
            if merged and first <= merged[-1][1] + timedelta(days=1):
                merged[-1] = (merged[-1][0], max(merged[-1][1], last))
            else:
                merged.append((first, last))
        self.vacations = merged

    def remove_vacation(self, day: date | None = None) -> bool:
        """Remove the vacation that holds a date, or all of them. True if any went."""
        before = len(self.vacations)
        self.vacations = (
            []
            if day is None
            else [(start, end) for start, end in self.vacations if not start <= day <= end]
        )
        return len(self.vacations) != before

    def prune(self, today: date) -> bool:
        """Drop exceptions and vacations that lie before today. True if anything went."""
        past = [day for day in self.exceptions if day < today]
        for day in past:
            del self.exceptions[day]
        kept = [(start, end) for start, end in self.vacations if end >= today]
        ended = len(kept) != len(self.vacations)
        self.vacations = kept
        return bool(past) or ended


@dataclass(frozen=True)
class Outside:
    """What the planner knows from outside the schedule.

    `calendar` holds the dates with an appointment that skips the wake-up; `phone` is
    the next alarm of a phone, which sets the wake time of its own date.
    """

    calendar: frozenset[date] = frozenset()
    phone: datetime | None = None


NOTHING_OUTSIDE = Outside()


@dataclass(frozen=True)
class DayPlan:
    """What one date does: a wake moment with the start of its ramp, or why not.

    A date that the calendar skips keeps the moment it would have woken at in
    `skipped_wake` and `skipped_start`, so the skip can be told when it falls.
    """

    day: date
    source: str
    wake: datetime | None = None
    start: datetime | None = None
    shift_minutes: int | None = None
    skipped_wake: datetime | None = None
    skipped_start: datetime | None = None

    @property
    def reason(self) -> str:
        """Why the wake time is what it is: the schedule, an exception or the phone."""
        if self.source == SOURCE_SCHEDULE:
            return REASON_SCHEDULE
        if self.source == SOURCE_PHONE:
            return REASON_PHONE
        return REASON_SHIFTED

    def as_dict(self) -> dict[str, Any]:
        """The form the attributes show."""
        return {
            "date": self.day.isoformat(),
            "weekday": self.day.weekday(),
            "source": self.source,
            "wake": self.wake.isoformat() if self.wake else None,
            "ramp_start": self.start.isoformat() if self.start else None,
            "shift_minutes": self.shift_minutes,
        }


def _exists(moment: datetime, zone: tzinfo) -> bool:
    """Whether a wall clock time exists in its zone, which it does not in a spring gap."""
    return moment.astimezone(UTC).astimezone(zone).replace(tzinfo=None) == moment.replace(
        tzinfo=None
    )


def localize(day: date, at: time, zone: tzinfo) -> datetime:
    """The UTC moment of a wall clock time on a date.

    A time the clocks skip (02:30 on the last Sunday of March in Amsterdam) becomes the
    first moment that does exist, 03:00. A time that comes twice (02:30 on the last
    Sunday of October) is its first occurrence, so it goes once.
    """
    naive = datetime.combine(day, at.replace(tzinfo=None))
    first = naive.replace(tzinfo=zone, fold=0)
    if _exists(first, zone):
        return first.astimezone(UTC)
    # In a gap the two readings of the wall clock time lie on either side of the change:
    # the later offset gives a moment before it, the earlier offset one after it. The
    # change itself is the first moment with the later offset.
    before = naive.replace(tzinfo=zone, fold=1).astimezone(UTC)
    after = first.astimezone(UTC)
    target = after.astimezone(zone).utcoffset()
    low, high = int(before.timestamp()), int(after.timestamp())
    while high - low > 1:
        middle = (low + high) // 2
        if datetime.fromtimestamp(middle, UTC).astimezone(zone).utcoffset() == target:
            high = middle
        else:
            low = middle
    return datetime.fromtimestamp(high, UTC)


def resolve_day(
    schedule: Schedule,
    day: date,
    zone: tzinfo,
    lead: timedelta,
    outside: Outside = NOTHING_OUTSIDE,
) -> DayPlan:
    """What a date does. The ramp starts `lead` before the wake moment."""
    if not schedule.enabled:
        return DayPlan(day, SOURCE_OFF)
    if schedule.in_vacation(day):
        return DayPlan(day, SOURCE_VACATION)
    plan = _resolve_wake(schedule, day, zone, lead, outside)
    # A time set for this one date is meant, whatever the calendar says.
    exception = schedule.exceptions.get(day)
    chosen = exception is not None and exception.time is not None
    if plan.wake is not None and day in outside.calendar and not chosen:
        return DayPlan(day, SOURCE_CALENDAR, skipped_wake=plan.wake, skipped_start=plan.start)
    return plan


def _resolve_wake(
    schedule: Schedule, day: date, zone: tzinfo, lead: timedelta, outside: Outside
) -> DayPlan:
    setting = schedule.days[day.weekday()]
    exception = schedule.exceptions.get(day)
    shift: int | None = None
    if exception is not None:
        at = effective_time(setting, exception)
        if at is None:
            # Skipping a day that is off leaves it off, as does a shift.
            skipped = setting.enabled and exception.skip
            return DayPlan(day, SOURCE_EXCEPTION if skipped else SOURCE_OFF)
        if exception.time is None:
            source = SOURCE_SHIFT
        else:
            # Another time counts on a day that is off too: a one-off alarm.
            source = SOURCE_EXCEPTION if setting.enabled else SOURCE_ONCE
        if setting.enabled:
            shift = _minutes(at) - _minutes(setting.time)
        wake = localize(day, at, zone)
    elif outside.phone is not None and outside.phone.astimezone(zone).date() == day:
        source = SOURCE_PHONE
        wake = outside.phone.astimezone(UTC).replace(second=0, microsecond=0)
    elif setting.enabled:
        source = SOURCE_SCHEDULE
        wake = localize(day, setting.time, zone)
    else:
        return DayPlan(day, SOURCE_OFF)
    return DayPlan(day, source, wake=wake, start=wake - lead, shift_minutes=shift)


def next_plan(
    schedule: Schedule,
    now: datetime,
    zone: tzinfo,
    lead: timedelta,
    done: date | None = None,
    outside: Outside = NOTHING_OUTSIDE,
    *,
    with_skips: bool = False,
) -> DayPlan | None:
    """The first day whose ramp still has to start, or None when nothing is coming.

    `done` is a date whose alarm already went, which a later time on it does not repeat.
    With `with_skips`, a date the calendar skips counts too, at the moment it would have
    started, so the skip can be told then.
    """
    if not schedule.enabled:
        return None
    today = now.astimezone(zone).date()
    for offset in range(HORIZON_DAYS):
        plan = resolve_day(schedule, today + timedelta(days=offset), zone, lead, outside)
        if plan.day == done:
            continue
        start = plan.start or (plan.skipped_start if with_skips else None)
        if start is not None and start > now:
            return plan
    return None
