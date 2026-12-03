"""The master switch, a switch per weekday and one that skips the next wake-up."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, WEEKDAYS
from .entity import WakeConfigEntry, WakeEntity

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: WakeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the switches of a wake-up light."""
    async_add_entities(
        [
            MasterSwitch(entry),
            *(DaySwitch(entry, weekday) for weekday in range(7)),
            SkipNextSwitch(entry),
        ]
    )


class MasterSwitch(WakeEntity, SwitchEntity):
    """The wake-up light on or off as a whole."""

    _attr_name = None
    _attr_translation_key = "enabled"

    def __init__(self, entry: WakeConfigEntry) -> None:
        """Set up the master switch."""
        super().__init__(entry, "switch", None)

    @property
    def is_on(self) -> bool:
        """Whether the wake-up light is on."""
        return self.alarm.schedule.enabled

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn the wake-up light on."""
        self.alarm.set_enabled(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn the wake-up light off, and end a wake-up that is going."""
        self.alarm.set_enabled(False, context=self._context)


class DaySwitch(WakeEntity, SwitchEntity):
    """One weekday on or off."""

    def __init__(self, entry: WakeConfigEntry, weekday: int) -> None:
        """Set up the switch of a weekday."""
        super().__init__(entry, "switch", WEEKDAYS[weekday])
        self._weekday = weekday
        self._attr_translation_key = WEEKDAYS[weekday]

    @property
    def is_on(self) -> bool:
        """Whether this weekday is on."""
        return self.alarm.schedule.days[self._weekday].enabled

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn this weekday on."""
        self.alarm.set_day_enabled(self._weekday, True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn this weekday off."""
        self.alarm.set_day_enabled(self._weekday, False)


class SkipNextSwitch(WakeEntity, SwitchEntity):
    """On while the next wake-up is skipped by skip_next; off undoes that skip."""

    _attr_translation_key = "skip_next"

    def __init__(self, entry: WakeConfigEntry) -> None:
        """Set up the switch."""
        super().__init__(entry, "switch", "skip_next")

    @property
    def is_on(self) -> bool:
        """Whether the next wake-up is skipped."""
        return self.alarm.skipped_next is not None

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Skip the next wake-up."""
        if not self.alarm.skip_next()["skipped"]:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="nothing_to_skip"
            )

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Let the skipped wake-up go again."""
        self.alarm.unskip_next()
