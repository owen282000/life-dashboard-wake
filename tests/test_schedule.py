"""The date arithmetic: which moment a day resolves to, and which day comes next."""

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest

from custom_components.life_dashboard_wake.schedule import (
    DayException,
    DaySetting,
    Schedule,
    localize,
    next_plan,
    resolve_day,
)

AMSTERDAM = ZoneInfo("Europe/Amsterdam")
NO_LEAD = timedelta(0)

# 2026-12-03 is a Thursday.
THURSDAY = date(2026, 12, 3)
FRIDAY = date(2026, 12, 4)
SATURDAY = date(2026, 12, 5)
MONDAY = date(2026, 12, 7)


def utc(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=UTC)


def test_default_schedule_is_seven_on_weekdays() -> None:
    schedule = Schedule.default()
    assert schedule.enabled
    assert [schedule.days[day].time for day in range(7)] == [time(7, 0)] * 7
    assert [schedule.days[day].enabled for day in range(7)] == [True] * 5 + [False] * 2


def test_localize_winter_and_summer() -> None:
    assert localize(THURSDAY, time(7, 0), AMSTERDAM) == utc("2026-12-03 06:00")
    assert localize(date(2026, 7, 1), time(7, 0), AMSTERDAM) == utc("2026-07-01 05:00")


def test_a_time_the_clocks_skip_moves_to_the_first_moment_that_exists() -> None:
    # 29 March 2026: 02:00 becomes 03:00, so 02:30 does not exist.
    assert localize(date(2026, 3, 29), time(2, 30), AMSTERDAM) == utc("2026-03-29 01:00")
    assert localize(date(2026, 3, 29), time(2, 0), AMSTERDAM) == utc("2026-03-29 01:00")
    # Either side of the gap is untouched.
    assert localize(date(2026, 3, 29), time(1, 59), AMSTERDAM) == utc("2026-03-29 00:59")
    assert localize(date(2026, 3, 29), time(3, 0), AMSTERDAM) == utc("2026-03-29 01:00")
    assert localize(date(2026, 3, 29), time(3, 1), AMSTERDAM) == utc("2026-03-29 01:01")


def test_a_gap_of_half_an_hour() -> None:
    # Lord Howe Island moves its clocks by thirty minutes: 02:00 becomes 02:30.
    zone = ZoneInfo("Australia/Lord_Howe")
    moment = localize(date(2026, 10, 4), time(2, 15), zone)
    assert moment.astimezone(zone).replace(tzinfo=None) == datetime(2026, 10, 4, 2, 30)


def test_a_time_that_comes_twice_is_its_first_occurrence() -> None:
    # 25 October 2026: 03:00 becomes 02:00, so 02:30 comes twice.
    assert localize(date(2026, 10, 25), time(2, 30), AMSTERDAM) == utc("2026-10-25 00:30")


def test_resolve_day_follows_the_schedule() -> None:
    schedule = Schedule.default()
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "schedule"
    assert plan.reason == "schedule"
    assert plan.wake == plan.start == utc("2026-12-03 06:00")
    assert plan.shift_minutes is None


def test_resolve_day_with_a_lead_starts_earlier() -> None:
    plan = resolve_day(Schedule.default(), THURSDAY, AMSTERDAM, timedelta(minutes=8))
    assert plan.wake == utc("2026-12-03 06:00")
    assert plan.start == utc("2026-12-03 05:52")


def test_a_day_that_is_off_has_no_wake() -> None:
    plan = resolve_day(Schedule.default(), SATURDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "off"
    assert plan.wake is None


def test_midnight_is_a_time_like_any_other() -> None:
    schedule = Schedule.default()
    schedule.days[3] = DaySetting(time(0, 0), True)
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.wake == utc("2026-12-02 23:00")


def test_the_master_switch_goes_before_everything() -> None:
    schedule = Schedule.default()
    schedule.enabled = False
    schedule.exceptions[THURSDAY] = DayException(time=time(9, 0))
    assert resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD).source == "off"
    assert next_plan(schedule, utc("2026-12-01 00:00"), AMSTERDAM, NO_LEAD) is None


def test_an_exception_with_another_time() -> None:
    schedule = Schedule.default()
    schedule.exceptions[THURSDAY] = DayException(time=time(9, 30))
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "shifted"
    assert plan.reason == "shifted"
    assert plan.wake == utc("2026-12-03 08:30")
    assert plan.shift_minutes == 150


def test_another_time_counts_on_a_day_that_is_off() -> None:
    schedule = Schedule.default()
    schedule.exceptions[SATURDAY] = DayException(time=time(10, 0))
    plan = resolve_day(schedule, SATURDAY, AMSTERDAM, NO_LEAD)
    assert plan.wake == utc("2026-12-05 09:00")
    assert plan.shift_minutes is None


def test_an_exception_with_a_shift() -> None:
    schedule = Schedule.default()
    schedule.exceptions[THURSDAY] = DayException(shift=-120)
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "shifted"
    assert plan.wake == utc("2026-12-03 04:00")
    assert plan.shift_minutes == -120


def test_a_shift_follows_a_change_of_the_time() -> None:
    schedule = Schedule.default()
    schedule.exceptions[THURSDAY] = DayException(shift=60)
    schedule.days[3] = DaySetting(time(8, 15), True)
    assert resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD).wake == utc("2026-12-03 08:15")


@pytest.mark.parametrize(
    ("shift", "expected", "actual_shift"),
    [(-600, "2026-12-02 23:00", -420), (1200, "2026-12-03 22:59", 1019)],
)
def test_a_shift_stays_within_its_date(shift: int, expected: str, actual_shift: int) -> None:
    schedule = Schedule.default()
    schedule.exceptions[THURSDAY] = DayException(shift=shift)
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.wake == utc(expected)
    assert plan.shift_minutes == actual_shift


def test_a_shift_on_a_day_that_is_off_does_nothing() -> None:
    schedule = Schedule.default()
    schedule.exceptions[SATURDAY] = DayException(shift=60)
    assert resolve_day(schedule, SATURDAY, AMSTERDAM, NO_LEAD).source == "off"


def test_a_skipped_day() -> None:
    schedule = Schedule.default()
    schedule.exceptions[THURSDAY] = DayException(skip=True)
    plan = resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "skipped"
    assert plan.wake is None


def test_skipping_a_day_that_is_off_leaves_it_off() -> None:
    schedule = Schedule.default()
    schedule.exceptions[SATURDAY] = DayException(skip=True)
    plan = resolve_day(schedule, SATURDAY, AMSTERDAM, NO_LEAD)
    assert plan.source == "off"
    assert plan.wake is None


def test_a_vacation_covers_both_ends_and_goes_before_exceptions() -> None:
    schedule = Schedule.default()
    schedule.vacation = (THURSDAY, FRIDAY)
    schedule.exceptions[FRIDAY] = DayException(time=time(9, 0))
    assert resolve_day(schedule, THURSDAY, AMSTERDAM, NO_LEAD).source == "vacation"
    assert resolve_day(schedule, FRIDAY, AMSTERDAM, NO_LEAD).source == "vacation"
    assert resolve_day(schedule, MONDAY, AMSTERDAM, NO_LEAD).source == "schedule"


def test_next_plan_is_today_until_the_start_has_passed() -> None:
    schedule = Schedule.default()
    before = next_plan(schedule, utc("2026-12-03 05:59:59"), AMSTERDAM, NO_LEAD)
    assert before is not None and before.day == THURSDAY
    at = next_plan(schedule, utc("2026-12-03 06:00:00"), AMSTERDAM, NO_LEAD)
    assert at is not None and at.day == FRIDAY


def test_next_plan_counts_the_lead() -> None:
    lead = timedelta(minutes=8)
    schedule = Schedule.default()
    plan = next_plan(schedule, utc("2026-12-03 05:53"), AMSTERDAM, lead)
    assert plan is not None and plan.day == FRIDAY


def test_next_plan_skips_days_that_are_off_skipped_or_vacation() -> None:
    schedule = Schedule.default()
    now = utc("2026-12-04 12:00")
    weekend = next_plan(schedule, now, AMSTERDAM, NO_LEAD)
    assert weekend is not None and weekend.day == MONDAY
    schedule.exceptions[MONDAY] = DayException(skip=True)
    skipped = next_plan(schedule, now, AMSTERDAM, NO_LEAD)
    assert skipped is not None and skipped.day == date(2026, 12, 8)
    schedule.vacation = (date(2026, 12, 9), date(2026, 12, 23))
    schedule.exceptions[date(2026, 12, 8)] = DayException(skip=True)
    after = next_plan(schedule, now, AMSTERDAM, NO_LEAD)
    assert after is not None and after.day == date(2026, 12, 24)


def test_next_plan_passes_over_the_day_that_already_woke() -> None:
    schedule = Schedule.default()
    schedule.days[4] = DaySetting(time(9, 0), True)
    now = utc("2026-12-04 07:00")
    plan = next_plan(schedule, now, AMSTERDAM, NO_LEAD, done=FRIDAY)
    assert plan is not None and plan.day == MONDAY
    other = next_plan(schedule, now, AMSTERDAM, NO_LEAD, done=THURSDAY)
    assert other is not None and other.day == FRIDAY


def test_next_plan_with_every_day_off_is_none() -> None:
    schedule = Schedule.default()
    for weekday in range(7):
        schedule.days[weekday] = DaySetting(time(7, 0), False)
    assert next_plan(schedule, utc("2026-12-03 12:00"), AMSTERDAM, NO_LEAD) is None


def test_next_plan_across_midnight_with_a_lead() -> None:
    # Awake at 00:05 with eight minutes of ramp: the start is the evening before.
    schedule = Schedule.default()
    schedule.days[4] = DaySetting(time(0, 5), True)
    plan = next_plan(schedule, utc("2026-12-03 12:00"), AMSTERDAM, timedelta(minutes=8))
    assert plan is not None
    assert plan.day == FRIDAY
    assert plan.start == utc("2026-12-03 22:57")


def test_prune_drops_what_lies_before_today() -> None:
    schedule = Schedule.default()
    schedule.exceptions[date(2026, 12, 2)] = DayException(skip=True)
    schedule.exceptions[THURSDAY] = DayException(skip=True)
    schedule.vacation = (date(2026, 11, 20), date(2026, 12, 2))
    assert schedule.prune(THURSDAY)
    assert list(schedule.exceptions) == [THURSDAY]
    assert schedule.vacation is None
    assert not schedule.prune(THURSDAY)


def test_the_stored_form_reads_back() -> None:
    schedule = Schedule.default()
    schedule.enabled = False
    schedule.days[5] = DaySetting(time(9, 45), True)
    schedule.exceptions[THURSDAY] = DayException(time=time(6, 15))
    schedule.exceptions[FRIDAY] = DayException(shift=-90)
    schedule.exceptions[MONDAY] = DayException(skip=True)
    schedule.vacation = (date(2026, 12, 9), date(2026, 12, 23))
    stored = schedule.as_dict()
    assert stored["exceptions"] == {
        "2026-12-03": {"time": "06:15:00"},
        "2026-12-04": {"shift_minutes": -90},
        "2026-12-07": {"skip": True},
    }
    assert stored["vacation"] == {"start": "2026-12-09", "end": "2026-12-23"}
    assert Schedule.from_dict(stored) == schedule


def test_an_empty_store_gives_the_default_schedule() -> None:
    assert Schedule.from_dict({}) == Schedule.default()
