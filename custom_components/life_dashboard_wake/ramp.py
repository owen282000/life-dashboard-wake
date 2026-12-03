"""The build-up of the light: plain arithmetic, no Home Assistant.

A ramp is a list of steps, each a brightness and a color temperature, sent a fixed
interval apart. Steps are given as such or drawn from a curve between two ends. What a
light gets depends on what it can do: no color temperature where it has none, and the
color temperature kept within the range the light reports.

With the sunrise colors on, the first half of the ramp also carries a color, from deep
red by way of orange to warm white, for the lights that can show one. The brightness of
that part starts low whatever the steps say, so a sunrise never begins bright.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import timedelta
from itertools import pairwise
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
    CONF_SUNRISE_COLOR,
    CONF_TRANSITION,
    RAMP_CURVE,
    STEP_BRIGHTNESS,
    STEP_KELVIN,
)

# Color modes that take a color temperature: the light's own, or one Home Assistant
# works out from its colors.
_COLOR_MODES = frozenset({"color_temp", "hs", "rgb", "rgbw", "rgbww", "xy"})
# Color modes that take a color as such.
_HS_MODES = frozenset({"hs", "rgb", "rgbw", "rgbww", "xy"})

# The part of the ramp, counted in steps from the first to the last, that has a color.
SUNRISE_SHARE = 0.5
# The colors of a sunrise as hue and saturation, at points along that part: deep red,
# orange, and the warm white of 2200 K. A step between two points gets a color between
# them.
SUNRISE_COLORS: tuple[tuple[float, tuple[float, float]], ...] = (
    (0.0, (0.0, 100.0)),
    (0.5, (22.0, 100.0)),
    (1.0, (30.0, 85.0)),
)
# The brightness a sunrise starts at, at most. It is allowed to rise evenly to 100% by
# the end of the colored part; a step that asks for less gets less.
SUNRISE_START_BRIGHTNESS = 5


@dataclass(frozen=True)
class Step:
    """One step of the ramp, with a color as hue and saturation in a sunrise."""

    brightness: int
    kelvin: int
    hs_color: tuple[float, float] | None = None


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


def sunrise_color(progress: float) -> tuple[float, float] | None:
    """The color of a step this far along the ramp (0 to 1), or None past the sunrise."""
    if progress > SUNRISE_SHARE:
        return None
    part = max(0.0, progress / SUNRISE_SHARE)
    pairs = list(pairwise(SUNRISE_COLORS))
    (low, low_color), (high, high_color) = next(
        (pair for pair in pairs if part <= pair[1][0]), pairs[-1]
    )
    share = (part - low) / (high - low)
    return (
        round(low_color[0] + (high_color[0] - low_color[0]) * share, 1),
        round(low_color[1] + (high_color[1] - low_color[1]) * share, 1),
    )


def sunrise_brightness(brightness: int, progress: float) -> int:
    """The brightness of a step in the sunrise: low at its start, rising with it."""
    part = max(0.0, min(1.0, progress / SUNRISE_SHARE))
    ceiling = SUNRISE_START_BRIGHTNESS + (100 - SUNRISE_START_BRIGHTNESS) * part
    return max(1, min(brightness, round(ceiling)))


def with_sunrise(steps: tuple[Step, ...]) -> tuple[Step, ...]:
    """The steps with the colors of a sunrise over the first part of them.

    A ramp of one step has no sunrise: it is all end.
    """
    last = len(steps) - 1
    if last < 1:
        return steps
    found = []
    for index, step in enumerate(steps):
        progress = index / last
        if (color := sunrise_color(progress)) is None:
            found.append(step)
        else:
            found.append(Step(sunrise_brightness(step.brightness, progress), step.kelvin, color))
    return tuple(found)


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
    if options.get(CONF_SUNRISE_COLOR):
        steps = with_sunrise(steps)
    return Ramp(steps, interval, min(transition, interval) if len(steps) > 1 else transition)


def light_data(
    brightness: int,
    kelvin: int,
    attributes: Mapping[str, Any] | None,
    hs_color: tuple[float, float] | None = None,
) -> dict[str, Any]:
    """What light.turn_on gets for one light, given the attributes of its state.

    A color goes to a light that can show one, in the same command as the brightness;
    any other light gets the color temperature of the step, or only the brightness.
    """
    data: dict[str, Any] = {"brightness_pct": max(1, min(100, int(brightness)))}
    if not attributes:
        return data
    modes = attributes.get("supported_color_modes") or ()
    if hs_color is not None and _HS_MODES.intersection(modes):
        data["hs_color"] = hs_color
        return data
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
