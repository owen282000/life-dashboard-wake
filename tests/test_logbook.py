"""How the events read in the logbook."""

from __future__ import annotations

from typing import Any

from homeassistant.core import Event, HomeAssistant

from custom_components.life_dashboard_wake.const import (
    DOMAIN,
    EVENT_SKIPPED,
    EVENT_SNOOZED,
    EVENT_STEP,
    EVENT_STOPPED,
)
from custom_components.life_dashboard_wake.logbook import async_describe_events


def test_the_events_read_as_sentences(hass: HomeAssistant) -> None:
    described: dict[str, Any] = {}

    def describe_event(domain: str, event_type: str, describe: Any) -> None:
        assert domain == DOMAIN
        described[event_type] = describe

    async_describe_events(hass, describe_event)
    # A step is left out: there are many, and the status shows them.
    assert EVENT_STEP not in described
    stopped = described[EVENT_STOPPED](
        Event(EVENT_STOPPED, {"name": "Bedroom", "reason": "light_off"})
    )
    assert stopped == {"name": "Bedroom", "message": "stopped the wake-up (light_off)"}
    snoozed = described[EVENT_SNOOZED](
        Event(EVENT_SNOOZED, {"name": "Bedroom", "until": "2026-12-04T06:09:00+00:00"})
    )
    assert snoozed["message"] == "snoozed until 2026-12-04T06:09:00+00:00"
    skipped = described[EVENT_SKIPPED](
        Event(EVENT_SKIPPED, {"date": "2026-12-04", "reason": "away"})
    )
    assert skipped == {"name": DOMAIN, "message": "skipped the wake-up of 2026-12-04 (away)"}
