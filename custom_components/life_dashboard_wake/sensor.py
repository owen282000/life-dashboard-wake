"""The next wake-up, today's wake-up and what the wake-up light is doing."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import STATUSES
from .entity import WakeConfigEntry, WakeEntity
from .schedule import DayPlan

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: WakeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the sensors of a wake-up light."""
    async_add_entities([NextSensor(entry), TodaySensor(entry), StatusSensor(entry)])


def _plan_attributes(plan: DayPlan | None) -> dict[str, Any]:
    return {
        "ramp_start": plan.start.isoformat() if plan and plan.start else None,
        "reason": plan.reason if plan and plan.wake else None,
        "shift_minutes": plan.shift_minutes if plan else None,
    }


class NextSensor(WakeEntity, SensorEntity):
    """The next wake moment, with exceptions and vacations counted in."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_translation_key = "next"
    # What describes the schedule and the ramp changes when you change it, not with
    # time; the recorder has no use for a copy at every state.
    _unrecorded_attributes = frozenset({"exceptions", "vacations", "ramp_steps"})

    def __init__(self, entry: WakeConfigEntry) -> None:
        """Set up the sensor."""
        super().__init__(entry, "sensor", "next")

    @property
    def native_value(self) -> datetime | None:
        """The next wake moment."""
        return self.alarm.next.wake if self.alarm.next else None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """When the ramp starts and why, how it goes, and what differs from the schedule."""
        alarm = self.alarm
        return {
            **_plan_attributes(alarm.next),
            "source": alarm.next.source if alarm.next else None,
            "presence_ok": alarm.presence_ok(),
            **alarm.ramp_attributes,
            "exceptions": alarm.exceptions,
            "vacations": alarm.schedule.vacations_as_list(),
            "skipped_next": alarm.skipped_next,
            "dry_run": alarm.dry_run,
            "control_lights": alarm.control_lights,
        }


class TodaySensor(WakeEntity, SensorEntity):
    """Today's wake moment, or unknown when the alarm does not go today."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_translation_key = "today"

    def __init__(self, entry: WakeConfigEntry) -> None:
        """Set up the sensor."""
        super().__init__(entry, "sensor", "today")

    @property
    def native_value(self) -> datetime | None:
        """Today's wake moment, or none when it was passed over at its start."""
        today = self.alarm.today_plan
        return today.wake if today else None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """When the ramp starts, and where the wake time comes from or why it is not."""
        return {
            **_plan_attributes(self.alarm.today_plan),
            "source": self.alarm.today_source,
            "presence_ok": self.alarm.presence_ok(),
        }


class StatusSensor(WakeEntity, SensorEntity):
    """What the wake-up light is doing."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = list(STATUSES)
    _attr_translation_key = "status"

    def __init__(self, entry: WakeConfigEntry) -> None:
        """Set up the sensor."""
        super().__init__(entry, "sensor", "status")

    @property
    def native_value(self) -> str:
        """The status."""
        return self.alarm.status

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """The step the run is on and when this part of it ends."""
        return self.alarm.status_attributes
