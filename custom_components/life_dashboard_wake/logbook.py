"""How the events of a wake-up light read in the logbook.

The logbook names who did it from the context, which an event that answers a call or a
light switched off by hand carries as its parent. A step is left out: there are many,
and the status sensor already shows them.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.components.logbook import LOGBOOK_ENTRY_MESSAGE, LOGBOOK_ENTRY_NAME
from homeassistant.core import Event, HomeAssistant, callback

from .const import (
    DOMAIN,
    EVENT_FINISHED,
    EVENT_SKIPPED,
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STOPPED,
)

_MESSAGES = {
    EVENT_STARTED: "started the wake-up ({reason})",
    EVENT_FINISHED: "finished the wake-up ({reason})",
    EVENT_STOPPED: "stopped the wake-up ({reason})",
    EVENT_SNOOZED: "snoozed until {until}",
    EVENT_SKIPPED: "skipped the wake-up of {date} ({reason})",
}


@callback
def async_describe_events(
    hass: HomeAssistant,
    async_describe_event: Callable[[str, str, Callable[[Event], dict[str, Any]]], None],
) -> None:
    """Describe the events of a wake-up light."""

    @callback
    def describe(event: Event) -> dict[str, Any]:
        data = dict(event.data)
        text = _MESSAGES[event.event_type]
        return {
            LOGBOOK_ENTRY_NAME: data.get("name") or DOMAIN,
            LOGBOOK_ENTRY_MESSAGE: text.format_map({"reason": "", "until": "", "date": "", **data}),
        }

    for event_type in _MESSAGES:
        async_describe_event(DOMAIN, event_type, describe)
