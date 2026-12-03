"""The build-up of the light: plain arithmetic, no Home Assistant.

A ramp is a list of steps, each a brightness and a color temperature, sent a fixed
interval apart. Steps are given as such or drawn from a curve between two ends. What a
light gets depends on what it can do: no color temperature where it has none, and the
color temperature kept within the range the light reports.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import timedelta
from typing import Any

from .const import (
    CONF_CURVE_DURATION,
    CONF_CURVE_END_BRIGHTNESS,
    CONF_CURVE_END_KELVIN,
    CONF_CURVE_INTERVAL,
    CONF_CURVE_START_BRIGHTNESS,
    CONF_CURVE_START_KELVIN,
    CONF_RAMP_MODE,
    CONF_STEP_INTERVAL,
    CONF_STEPS,
    CONF_TRANSITION,
    RAMP_CURVE,
    STEP_BRIGHTNESS,
    STEP_KELVIN,
)

# Color modes that take a color temperature: the light's own, or one Home Assistant
# works out from its colors.
_COLOR_MODES = frozenset({"color_temp", "hs", "rgb", "rgbw", "rgbww", "xy"})


@dataclass(frozen=True)
class Step:
    """One step of the ramp."""

    brightness: int
    kelvin: int


@dataclass(frozen=True)
class Ramp:
    """The steps, the seconds between two of them and the fade of each."""

    steps: tuple[Step, ...]
    interval: float
    transition: float

    @property
    def last(self) -> int:
        """The index of the last step."""
        return len(self.steps) - 1

    @property
    def duration(self) -> timedelta:
        """From the first step to the last."""
        return timedelta(seconds=self.last * self.interval)

    def offset(self, index: int) -> timedelta:
        """How long after the start a step is sent."""
        return timedelta(seconds=index * self.interval)

    def index_at(self, elapsed: timedelta) -> int:
        """The step that should be showing this long after the start."""
        if self.interval <= 0 or elapsed.total_seconds() <= 0:
            return 0
        return min(self.last, int(elapsed.total_seconds() // self.interval))

    def with_interval(self, interval: float) -> Ramp:
        """The same steps at another pace; a fade never outlasts its step."""
        return replace(self, interval=interval, transition=min(self.transition, interval))


def build_ramp(options: Mapping[str, Any]) -> Ramp:
    """The ramp the options describe."""
    transition = float(options[CONF_TRANSITION])
    if options[CONF_RAMP_MODE] == RAMP_CURVE:
        interval = float(options[CONF_CURVE_INTERVAL])
        count = max(1, round(float(options[CONF_CURVE_DURATION]) * 60 / interval))
        start = Step(options[CONF_CURVE_START_BRIGHTNESS], options[CONF_CURVE_START_KELVIN])
        end = Step(options[CONF_CURVE_END_BRIGHTNESS], options[CONF_CURVE_END_KELVIN])
        steps = tuple(
            Step(
                round(start.brightness + (end.brightness - start.brightness) * index / count),
                round(start.kelvin + (end.kelvin - start.kelvin) * index / count),
            )
            for index in range(count + 1)
        )
    else:
        interval = float(options[CONF_STEP_INTERVAL])
        steps = tuple(
            Step(int(step[STEP_BRIGHTNESS]), int(step[STEP_KELVIN])) for step in options[CONF_STEPS]
        )
    return Ramp(steps, interval, min(transition, interval) if len(steps) > 1 else transition)


def light_data(
    brightness: int, kelvin: int, attributes: Mapping[str, Any] | None
) -> dict[str, int]:
    """What light.turn_on gets for one light, given the attributes of its state."""
    data = {"brightness_pct": max(1, min(100, int(brightness)))}
    if not attributes:
        return data
    modes = attributes.get("supported_color_modes") or ()
    if not _COLOR_MODES.intersection(modes):
        return data
    low = attributes.get("min_color_temp_kelvin")
    high = attributes.get("max_color_temp_kelvin")
    if low is not None:
        kelvin = max(kelvin, int(low))
    if high is not None:
        kelvin = min(kelvin, int(high))
    data["color_temp_kelvin"] = int(kelvin)
    return data
