"""A notification on the phone while the lights come on, with snooze and stop on it.

It goes to the notify services of the Home Assistant app that are chosen under
Configure, as an actionable notification that works on Android and on an iPhone. The
first one has Snooze and More; More replaces it with a longer snooze, Switch off and
skipping the next wake-up, and Switch off asks once more before it ends the wake-up,
so a sleepy thumb does not end it by mistake. Every notification of a wake-up light has
the same tag, so the next one replaces it and it can be cleared: when the run ends,
and when it goes into a snooze. When the snooze is over it comes back.

The buttons come back as a mobile_app_notification_action event with an action id that
holds the config entry, so two wake-up lights on one phone do not answer each other.
"""

from __future__ import annotations

import logging
from datetime import date
from typing import TYPE_CHECKING, Any

from homeassistant.core import Event, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .const import CONF_SNOOZE, DOMAIN, REASON_NOTIFICATION, STATUS_SNOOZED
from .phrases import clock, day_name, text

if TYPE_CHECKING:
    from .alarm import WakeAlarm

_LOGGER = logging.getLogger(__name__)

NOTIFY_DOMAIN = "notify"
EVENT_NOTIFICATION_ACTION = "mobile_app_notification_action"
CLEAR_NOTIFICATION = "clear_notification"

# The snooze behind More: twenty minutes, or twice the usual one when that is longer.
LONG_SNOOZE = 20

ACTION_SNOOZE = "snooze"
ACTION_MORE = "more"
ACTION_SNOOZE_LONG = "snooze_long"
ACTION_STOP = "stop"
ACTION_STOP_CONFIRM = "stop_confirm"
ACTION_KEEP = "keep"
ACTION_SKIP_NEXT = "skip_next"
ACTIONS = (
    ACTION_SNOOZE,
    ACTION_MORE,
    ACTION_SNOOZE_LONG,
    ACTION_STOP,
    ACTION_STOP_CONFIRM,
    ACTION_KEEP,
    ACTION_SKIP_NEXT,
)


def action_id(kind: str, entry_id: str) -> str:
    """The id a button sends back: the domain, what it does and the wake-up light."""
    return f"{DOMAIN}.{kind}.{entry_id}"


def parse_action(value: Any, entry_id: str) -> str | None:
    """What a button of this wake-up light does, or None for any other button."""
    if not isinstance(value, str):
        return None
    domain, _, rest = value.partition(".")
    kind, _, entry = rest.partition(".")
    if domain != DOMAIN or entry != entry_id or kind not in ACTIONS:
        return None
    return kind


def notify_service(value: str) -> str:
    """A notify service as stored: notify.mobile_app_phone, also when given without notify."""
    value = value.strip()
    return value if value.startswith(f"{NOTIFY_DOMAIN}.") else f"{NOTIFY_DOMAIN}.{value}"


class PhoneNotifier:
    """The notification of one wake-up light on the chosen phones."""

    def __init__(self, alarm: WakeAlarm, services: list[str]) -> None:
        """Remember where the notifications go; nothing is sent until a run starts."""
        self.alarm = alarm
        self.services = [notify_service(service) for service in services if service.strip()]
        self.tag = f"{DOMAIN}_{alarm.entry.entry_id}"

    @property
    def language(self) -> str:
        """The language Home Assistant runs in."""
        return self.alarm.hass.config.language

    def long_snooze(self) -> int:
        """The minutes of the snooze behind More."""
        usual = int(self.alarm.options[CONF_SNOOZE])
        return LONG_SNOOZE if usual < LONG_SNOOZE else usual * 2

    # What is shown

    def _title(self) -> str:
        name = self.alarm.entry.title
        return text(self.language, "trial", name=name) if self.alarm.dry_run else name

    def _button(self, kind: str, title: str, **extra: Any) -> dict[str, Any]:
        return {"action": action_id(kind, self.alarm.entry.entry_id), "title": title, **extra}

    def _skip_day(self) -> str | None:
        """The next wake-up as a word for Skip, or None when there is nothing to skip."""
        alarm = self.alarm
        if alarm.skipped_next is not None or alarm.next is None:
            return None
        return day_name(self.language, alarm.next.day, alarm.today_date())

    @callback
    def show(self) -> None:
        """The first notification: Snooze and More."""
        run = self.alarm.run
        if not self.services or run is None:
            return
        language = self.language
        message = text(language, "coming_on", time=clock(dt_util.as_local(run.wake)))
        if (skipped := self.alarm.skipped_next) is not None:
            day = day_name(language, date.fromisoformat(skipped["date"]), self.alarm.today_date())
            message += " " + text(language, "is_skipped", day=day)
        minutes = str(int(self.alarm.options[CONF_SNOOZE]))
        self._send(
            self._title(),
            message,
            [
                self._button(ACTION_SNOOZE, text(language, "snooze", minutes=minutes)),
                self._button(ACTION_MORE, text(language, "more")),
            ],
        )

    @callback
    def show_more(self) -> None:
        """The second notification: a longer snooze, Switch off and skip the next one."""
        language = self.language
        buttons = [
            self._button(
                ACTION_SNOOZE_LONG, text(language, "snooze", minutes=str(self.long_snooze()))
            ),
            self._button(ACTION_STOP, text(language, "stop")),
        ]
        if (day := self._skip_day()) is not None:
            buttons.append(self._button(ACTION_SKIP_NEXT, text(language, "skip", day=day)))
        self._send(self._title(), text(language, "more_message"), buttons)

    @callback
    def show_confirm(self) -> None:
        """Ask once more before the wake-up ends."""
        language = self.language
        self._send(
            text(language, "confirm_title"),
            text(language, "confirm_message"),
            [
                self._button(ACTION_STOP_CONFIRM, text(language, "confirm_yes"), destructive=True),
                self._button(ACTION_KEEP, text(language, "confirm_no")),
            ],
        )

    @callback
    def clear(self) -> None:
        """Take the notification away."""
        if self.services:
            self._call({"message": CLEAR_NOTIFICATION, "data": {"tag": self.tag}})

    def _send(self, title: str, message: str, actions: list[dict[str, Any]]) -> None:
        self._call(
            {
                "title": title,
                "message": message,
                "data": {
                    "tag": self.tag,
                    "actions": actions,
                    # Android: a channel of its own that makes no sound, delivered at once.
                    "channel": text(self.language, "channel"),
                    "importance": "low",
                    "priority": "high",
                    "ttl": 0,
                    # iPhone: through a Focus such as Sleep, without a sound.
                    "push": {"interruption-level": "time-sensitive", "sound": "none"},
                },
            }
        )

    def _call(self, data: dict[str, Any]) -> None:
        # Not a task of the config entry: a clear sent while it unloads, when saving the
        # options ends a wake-up, has to reach the phone all the same.
        for service in self.services:
            self.alarm.hass.async_create_background_task(
                self._async_call(service, data), f"{DOMAIN} {service}"
            )

    async def _async_call(self, service: str, data: dict[str, Any]) -> None:
        domain, _, name = service.partition(".")
        try:
            await self.alarm.hass.services.async_call(domain, name, data, blocking=True)
        except HomeAssistantError as err:
            _LOGGER.warning("%s: could not notify %s: %s", self.alarm.entry.title, service, err)

    # What comes back

    @callback
    def on_action(self, event: Event) -> None:
        """A button on the notification was tapped."""
        kind = parse_action(event.data.get("action"), self.alarm.entry.entry_id)
        if kind is None:
            return
        alarm = self.alarm
        run = alarm.run
        if run is None:
            # A notification that outlived its wake-up.
            self.clear()
            return
        context = event.context
        if kind == ACTION_SNOOZE:
            alarm.async_snooze(reason=REASON_NOTIFICATION, context=context)
        elif kind == ACTION_SNOOZE_LONG:
            alarm.async_snooze(self.long_snooze(), reason=REASON_NOTIFICATION, context=context)
        elif kind == ACTION_MORE:
            self.show_more()
        elif kind == ACTION_STOP:
            self.show_confirm()
        elif kind == ACTION_STOP_CONFIRM:
            alarm.async_stop(REASON_NOTIFICATION, context=context)
        else:
            if kind == ACTION_SKIP_NEXT:
                alarm.skip_next()
            # Keep it on, or skipped: back to the first notification, unless the lights
            # are in a snooze.
            if run.phase == STATUS_SNOOZED:
                self.clear()
            else:
                self.show()
