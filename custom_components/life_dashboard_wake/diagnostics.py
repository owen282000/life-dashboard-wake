"""Diagnostics for a wake-up light: its settings, its schedule and what it is doing.

Nothing in here is secret: entity ids of lights and of what tells presence, wake times
and the steps of the ramp.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .entity import WakeConfigEntry


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: WakeConfigEntry
) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    return {
        "entry": {"title": entry.title, "data": dict(entry.data), "options": dict(entry.options)},
        "card_url": hass.data.get(DOMAIN, {}).get("card_url"),
        **entry.runtime_data.diagnostics(),
    }
