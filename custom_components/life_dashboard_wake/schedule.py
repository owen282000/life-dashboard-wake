"""When the alarm goes: plain date arithmetic, no Home Assistant.

A day resolves to at most one wake moment. The master switch and a vacation go before
everything else, then an exception for that one date, then the time of the weekday.
All moments are returned in UTC, so subtracting the lead of the ramp is real time and
not wall clock time across a change of the clocks.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from typing import Any

from .const import (
    DEFAULT_ENABLED_DAYS,
    DEFAULT_TIME,
    REASON_SCHEDULE,
    REASON_SHIFTED,
    SOURCE_OFF,
    SOURCE_SCHEDULE,
    SOURCE_SHIFTED,
    SOURCE_SKIPPED,
    SOURCE_VACATION,
)

# Far enough to look past a long vacation, short enough to stay cheap.
HORIZON_DAYS = 400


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
    def from_dict(cls, data: dict[str, Any]) -> DayException:
        """Read the stored form back."""
        if data.get("skip"):
            return cls(skip=True)
        if data.get("time") is not None:
            return cls(time=time.fromisoformat(data["time"]))
        return cls(shift=int(data.get("shift_minutes") or 0))


@dataclass
class Schedule:
    """Everything that decides when the alarm goes."""

    enabled: bool = True
    days: dict[int, DaySetting] = field(default_factory=dict)
    exceptions: dict[date, DayException] = field(default_factory=dict)
    vacation: tuple[date, date] | None = None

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
            "vacation": (
                {"start": self.vacation[0].isoformat(), "end": self.vacation[1].isoformat()}
                if self.vacation
                else None
            ),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Schedule:
        """Read the stored form back; whatever is missing takes its default."""
        schedule = cls.default()
        schedule.enabled = bool(data.get("enabled", True))
        for key, day in (data.get("days") or {}).items():
            schedule.days[int(key)] = DaySetting(
                time.fromisoformat(day["time"]), bool(day.get("enabled", True))
            )
        schedule.exceptions = {
            date.fromisoformat(key): DayException.from_dict(value)
            for key, value in (data.get("exceptions") or {}).items()
        }
        if vacation := data.get("vacation"):
            schedule.vacation = (
                date.fromisoformat(vacation["start"]),
                date.fromisoformat(vacation["end"]),
            )
        return schedule

    def in_vacation(self, day: date) -> bool:
        """Whether a date falls in the vacation, both ends included."""
        return self.vacation is not None and self.vacation[0] <= day <= self.vacation[1]

    def prune(self, today: date) -> bool:
        """Drop exceptions and a vacation that lie before today. True if anything went."""
        past = [day for day in self.exceptions if day < today]
        for day in past:
            del self.exceptions[day]
        ended = self.vacation is not None and self.vacation[1] < today
        if ended:
            self.vacation = None
        return bool(past) or ended


@dataclass(frozen=True)
class DayPlan:
    """What one date does: a wake moment with the start of its ramp, or why not."""

    day: date
    source: str
    wake: datetime | None = None
    start: datetime | None = None
    shift_minutes: int | None = None

    @property
    def reason(self) -> str:
        """Why the wake time is what it is: the schedule, or an exception moved it."""
        return REASON_SHIFTED if self.source == SOURCE_SHIFTED else REASON_SCHEDULE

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


def _minutes(at: time) -> int:
    return at.hour * 60 + at.minute


def resolve_day(schedule: Schedule, day: date, zone: tzinfo, lead: timedelta) -> DayPlan:
    """What a date does. The ramp starts `lead` before the wake moment."""
    if not schedule.enabled:
        return DayPlan(day, SOURCE_OFF)
    if schedule.in_vacation(day):
        return DayPlan(day, SOURCE_VACATION)
    setting = schedule.days[day.weekday()]
    exception = schedule.exceptions.get(day)
    source = SOURCE_SCHEDULE
    shift: int | None = None
    if exception is None:
        if not setting.enabled:
            return DayPlan(day, SOURCE_OFF)
        at = setting.time
    elif exception.skip:
        # Skipping a day that is off leaves it off.
        return DayPlan(day, SOURCE_SKIPPED if setting.enabled else SOURCE_OFF)
    elif exception.time is not None:
        # Another time counts on a day that is off too: a one-off alarm.
        at = exception.time
        source = SOURCE_SHIFTED
        if setting.enabled:
            shift = _minutes(at) - _minutes(setting.time)
    else:
        if not setting.enabled:
            return DayPlan(day, SOURCE_OFF)
        # A shift stays within its own date.
        moved = min(max(_minutes(setting.time) + (exception.shift or 0), 0), 24 * 60 - 1)
        at = time(moved // 60, moved % 60)
        source = SOURCE_SHIFTED
        shift = moved - _minutes(setting.time)
    wake = localize(day, at, zone)
    return DayPlan(day, source, wake=wake, start=wake - lead, shift_minutes=shift)


def next_plan(
    schedule: Schedule,
    now: datetime,
    zone: tzinfo,
    lead: timedelta,
    done: date | None = None,
) -> DayPlan | None:
    """The first day whose ramp still has to start, or None when nothing is coming.

    `done` is a date whose alarm already went, which a later time on it does not repeat.
    """
    if not schedule.enabled:
        return None
    today = now.astimezone(zone).date()
    for offset in range(HORIZON_DAYS):
        plan = resolve_day(schedule, today + timedelta(days=offset), zone, lead)
        if plan.day == done:
            continue
        if plan.start is not None and plan.start > now:
            return plan
    return None
