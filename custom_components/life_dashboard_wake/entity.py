"""What every entity of a wake-up light shares."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity import Entity
from homeassistant.util import slugify

from .alarm import WakeAlarm
from .const import DOMAIN

type WakeConfigEntry = ConfigEntry[WakeAlarm]


class WakeEntity(Entity):
    """An entity that shows a part of a wake-up light and follows its changes."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, entry: WakeConfigEntry, platform: str, key: str | None) -> None:
        """Set the identity. `key` is None for the entity that is the wake-up light itself."""
        self.alarm = entry.runtime_data
        self._attr_unique_id = f"{entry.entry_id}_{key or 'enabled'}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer="Life Dashboard",
            model="Wake",
            entry_type=DeviceEntryType.SERVICE,
        )
        # The entity ids are the same in every language: automations and the card
        # count on switch.<name>_monday and sensor.<name>_next.
        name = slugify(entry.title) or DOMAIN
        self.entity_id = f"{platform}.{name}_{key}" if key else f"{platform}.{name}"

    async def async_added_to_hass(self) -> None:
        """Follow the wake-up light."""
        self.async_on_remove(self.alarm.async_add_listener(self.async_write_ha_state))
