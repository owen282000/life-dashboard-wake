"""Assist: set a one-off wake-up, skip the next one, and ask when the next one is.

The intents are registered with Home Assistant, so a voice assistant with an AI model
gets them as tools of the Assist API, and the built-in conversation agent handles them
with the sentences in docs/assist/ copied to config/custom_sentences/<language>/. They
answer in the language of the conversation.

With one wake-up light the name can be left out; with more, the name slot says which.
"""

from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta
from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import intent
from homeassistant.util import dt as dt_util
from homeassistant.util import slugify

from .const import DOMAIN, WEEKDAYS
from .phrases import clock, on_day, text
from .schedule import DayException

if TYPE_CHECKING:
    from .alarm import WakeAlarm

INTENT_SET_ALARM = "LifeDashboardWakeSetAlarm"
INTENT_SKIP_NEXT = "LifeDashboardWakeSkipNext"
INTENT_NEXT = "LifeDashboardWakeNext"
INTENTS = (INTENT_SET_ALARM, INTENT_SKIP_NEXT, INTENT_NEXT)

SLOT_NAME = "name"
SLOT_DAY = "day"
SLOT_TIME = "time"
SLOT_HOURS = "hours"
SLOT_MINUTES = "minutes"

TODAY = "today"
TOMORROW = "tomorrow"

_NAME = {
    vol.Optional(
        SLOT_NAME,
        description="The name of the wake-up light. Only needed when there is more than one.",
    ): cv.string
}

# 6:45, 06.45, 6h45, 6 45, 6u45 or 6, with seconds allowed and ignored.
_TIME = re.compile(r"(\d{1,2})(?:\s*[:.hu ]\s*(\d{1,2}))?(?::\d{1,2})?")


class Unclear(Exception):
    """What the user said can't be acted on; the key of the text that says why."""

    def __init__(self, key: str, **values: str) -> None:
        """Remember the text."""
        super().__init__(key)
        self.key = key
        self.values = values


def parse_time(slots: dict[str, Any]) -> time:
    """The wake time from the time slot, or from the hours and minutes slots."""
    if (given := slots.get(SLOT_TIME, {}).get("value")) is not None:
        found = _TIME.fullmatch(str(given).strip().lower())
        if found is None:
            raise Unclear("no_time")
        hours, minutes = int(found[1]), int(found[2] or 0)
    elif (hours_slot := slots.get(SLOT_HOURS)) is not None:
        hours = int(hours_slot["value"])
        minutes = int(slots.get(SLOT_MINUTES, {}).get("value") or 0)
    else:
        raise Unclear("no_time")
    if not (0 <= hours <= 23 and 0 <= minutes <= 59):
        raise Unclear("no_time")
    return time(hours, minutes)


def parse_day(value: Any, at: time, now: datetime) -> date:
    """The date a wake-up is meant for.

    Without a day it is the first time that clock time comes: today when it is still
    ahead, else tomorrow. A weekday is the next one, today included while it is ahead.
    """
    today = now.date()
    ahead = now.time().replace(second=0, microsecond=0) < at
    if value is None or str(value).strip() == "":
        return today if ahead else today + timedelta(days=1)
    word = str(value).strip().lower()
    if word == TODAY:
        return today
    if word == TOMORROW:
        return today + timedelta(days=1)
    if word in WEEKDAYS:
        offset = (WEEKDAYS.index(word) - today.weekday()) % 7
        if offset == 0 and not ahead:
            offset = 7
        return today + timedelta(days=offset)
    try:
        return date.fromisoformat(word)
    except ValueError as err:
        raise Unclear("bad_day") from err


def _alarms(hass: HomeAssistant) -> list[WakeAlarm]:
    return [entry.runtime_data for entry in hass.config_entries.async_loaded_entries(DOMAIN)]


def find_alarm(hass: HomeAssistant, name: str | None) -> WakeAlarm:
    """The wake-up light a name points to, or the only one there is."""
    alarms = _alarms(hass)
    if not alarms:
        raise Unclear("none_set_up")
    if name:
        wanted = slugify(name)
        for alarm in alarms:
            title = alarm.entry.title
            if title.casefold() == name.strip().casefold() or slugify(title) == wanted:
                return alarm
        if len(alarms) > 1:
            raise Unclear("unknown", name=name)
    if len(alarms) > 1:
        raise Unclear("which", names=", ".join(sorted(alarm.entry.title for alarm in alarms)))
    return alarms[0]


class WakeIntentHandler(intent.IntentHandler):
    """What the three intents share: the wake-up light, the language and the answer."""

    platforms = None

    @property
    def slot_schema(self) -> dict | None:
        """The name, which every intent takes."""
        return dict(_NAME)

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        """Answer in the language of the conversation, also when something is unclear."""
        slots = self.async_validate_slots(intent_obj.slots)
        language = intent_obj.language
        response = intent_obj.create_response()
        try:
            name = slots.get(SLOT_NAME, {}).get("value")
            alarm = find_alarm(intent_obj.hass, name)
            speech = self.act(alarm, slots, language)
        except Unclear as unclear:
            response.async_set_error(
                intent.IntentResponseErrorCode.FAILED_TO_HANDLE,
                text(language, unclear.key, **unclear.values),
            )
            return response
        response.async_set_speech(speech)
        return response

    def act(self, alarm: WakeAlarm, slots: dict[str, Any], language: str) -> str:
        """Do what the intent asks, and say what was done."""
        raise NotImplementedError

    @staticmethod
    def named(alarm: WakeAlarm, language: str, key: str, **values: str) -> str:
        """A text with the name of the wake-up light in it when there are more."""
        if len(_alarms(alarm.hass)) > 1:
            return text(language, f"{key}_named", name=alarm.entry.title, **values)
        return text(language, key, **values)


class SetAlarmHandler(WakeIntentHandler):
    """Wake me tomorrow at 6:45: a time for one date."""

    intent_type = INTENT_SET_ALARM
    description = (
        "Sets a one-off wake-up of a Life Dashboard Wake wake-up light, lights that come "
        "on slowly, for one day and time, such as tomorrow at 06:45. Only that day changes."
    )

    @property
    def slot_schema(self) -> dict | None:
        """The name, the day and the time."""
        return {
            **_NAME,
            vol.Optional(
                SLOT_DAY,
                description=(
                    "today, tomorrow, a weekday in English such as monday, or a date as "
                    "YYYY-MM-DD. Left out: the first time the clock time comes."
                ),
            ): cv.string,
            vol.Optional(SLOT_TIME, description="The wake time as HH:MM, 24-hour."): cv.string,
            vol.Optional(
                SLOT_HOURS, description="The hour of the wake time, when time is not given."
            ): vol.All(vol.Coerce(int), vol.Range(min=0, max=23)),
            vol.Optional(
                SLOT_MINUTES, description="The minutes of the wake time, with hours."
            ): vol.All(vol.Coerce(int), vol.Range(min=0, max=59)),
        }

    def act(self, alarm: WakeAlarm, slots: dict[str, Any], language: str) -> str:
        """Set the time for that date."""
        at = parse_time(slots)
        now = dt_util.now()
        day = parse_day(slots.get(SLOT_DAY, {}).get("value"), at, now)
        if day < now.date() or (day == now.date() and at <= now.time()):
            raise Unclear("passed")
        alarm.set_exception([day], DayException(time=at))
        return self.named(
            alarm, language, "set", day=on_day(language, day, now.date()), time=at.strftime("%H:%M")
        )


class SkipNextHandler(WakeIntentHandler):
    """Skip the next wake-up."""

    intent_type = INTENT_SKIP_NEXT
    description = (
        "Skips the next wake-up of a Life Dashboard Wake wake-up light, once. The days "
        "after it stay as they are."
    )

    def act(self, alarm: WakeAlarm, slots: dict[str, Any], language: str) -> str:
        """Skip it, and say which one."""
        result = alarm.skip_next()
        if not result["skipped"]:
            raise Unclear("nothing_to_skip")
        today = alarm.today_date()
        day = on_day(language, date.fromisoformat(result["date"]), today)
        if (wake := dt_util.parse_datetime(result["wake"] or "")) is None:
            return self.named(alarm, language, "skipped_day", day=day)
        return self.named(alarm, language, "skipped", day=day, time=clock(dt_util.as_local(wake)))


class NextHandler(WakeIntentHandler):
    """When is my next wake-up."""

    intent_type = INTENT_NEXT
    description = "Tells when the next wake-up of a Life Dashboard Wake wake-up light goes."

    def act(self, alarm: WakeAlarm, slots: dict[str, Any], language: str) -> str:
        """Say when."""
        plan = alarm.next
        if plan is None or plan.wake is None:
            return self.named(alarm, language, "no_next")
        wake = dt_util.as_local(plan.wake)
        return self.named(
            alarm,
            language,
            "next",
            day=on_day(language, wake.date(), alarm.today_date()),
            time=clock(wake),
        )


@callback
def async_setup_intents(hass: HomeAssistant) -> None:
    """Register the intents, once for all wake-up lights."""
    for handler in (SetAlarmHandler(), SkipNextHandler(), NextHandler()):
        intent.async_register(hass, handler)
