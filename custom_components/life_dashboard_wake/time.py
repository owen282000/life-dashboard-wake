"""The wake time of each weekday."""

from __future__ import annotations

from datetime import time

from homeassistant.components.time import TimeEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import WEEKDAYS
from .entity import WakeConfigEntry, WakeEntity

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: WakeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the wake times of a wake-up light."""
    async_add_entities(DayTime(entry, weekday) for weekday in range(7))


class DayTime(WakeEntity, TimeEntity):
    """The wake time of one weekday."""

    def __init__(self, entry: WakeConfigEntry, weekday: int) -> None:
        """Set up the wake time of a weekday."""
        super().__init__(entry, "time", WEEKDAYS[weekday])
        self._weekday = weekday
        self._attr_translation_key = WEEKDAYS[weekday]

    @property
    def native_value(self) -> time:
        """The wake time."""
        return self.alarm.schedule.days[self._weekday].time

    async def async_set_value(self, value: time) -> None:
        """Change the wake time. A wake time is a minute on the clock, as an exception is."""
        self.alarm.set_day_time(
            self._weekday, value.replace(second=0, microsecond=0, tzinfo=None)
        )
