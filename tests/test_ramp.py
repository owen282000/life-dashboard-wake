"""The ramp: its steps, its pace, and what each kind of light gets."""

from datetime import timedelta

from custom_components.life_dashboard_wake.const import (
    CONF_CURVE_DURATION,
    CONF_CURVE_INTERVAL,
    CONF_RAMP_MODE,
    CONF_STEP_INTERVAL,
    CONF_STEPS,
    CONF_TRANSITION,
    DEFAULT_OPTIONS,
    RAMP_CURVE,
)
from custom_components.life_dashboard_wake.ramp import Step, build_ramp, light_data


def test_the_default_ramp_is_five_steps_over_eight_minutes() -> None:
    ramp = build_ramp(DEFAULT_OPTIONS)
    assert ramp.steps == (
        Step(5, 2200),
        Step(15, 2200),
        Step(30, 2500),
        Step(50, 2800),
        Step(70, 3000),
    )
    assert ramp.interval == 120
    assert ramp.transition == 10
    assert ramp.duration == timedelta(minutes=8)
    assert [ramp.offset(index) for index in range(5)] == [
        timedelta(minutes=minutes) for minutes in (0, 2, 4, 6, 8)
    ]


def test_the_step_that_should_be_showing() -> None:
    ramp = build_ramp(DEFAULT_OPTIONS)
    assert ramp.index_at(timedelta(seconds=-5)) == 0
    assert ramp.index_at(timedelta(0)) == 0
    assert ramp.index_at(timedelta(seconds=119)) == 0
    assert ramp.index_at(timedelta(seconds=120)) == 1
    assert ramp.index_at(timedelta(minutes=5)) == 2
    assert ramp.index_at(timedelta(minutes=8)) == 4
    assert ramp.index_at(timedelta(hours=3)) == 4


def test_a_curve_goes_evenly_from_start_to_end() -> None:
    ramp = build_ramp({**DEFAULT_OPTIONS, CONF_RAMP_MODE: RAMP_CURVE})
    # Eight minutes with a step every thirty seconds.
    assert len(ramp.steps) == 17
    assert ramp.interval == 30
    assert ramp.duration == timedelta(minutes=8)
    assert ramp.steps[0] == Step(5, 2200)
    assert ramp.steps[8] == Step(38, 2600)
    assert ramp.steps[-1] == Step(70, 3000)
    brightness = [step.brightness for step in ramp.steps]
    assert brightness == sorted(brightness)


def test_a_curve_shorter_than_its_interval_still_has_two_ends() -> None:
    ramp = build_ramp(
        {
            **DEFAULT_OPTIONS,
            CONF_RAMP_MODE: RAMP_CURVE,
            CONF_CURVE_DURATION: 1,
            CONF_CURVE_INTERVAL: 600,
        }
    )
    assert ramp.steps == (Step(5, 2200), Step(70, 3000))


def test_half_the_time_keeps_the_steps_and_the_fade_within_a_step() -> None:
    ramp = build_ramp({**DEFAULT_OPTIONS, CONF_STEP_INTERVAL: 16, CONF_TRANSITION: 10})
    faster = ramp.with_interval(ramp.interval / 2)
    assert faster.steps == ramp.steps
    assert faster.interval == 8
    assert faster.transition == 8
    assert faster.duration == ramp.duration / 2


def test_a_single_step_has_no_length() -> None:
    ramp = build_ramp({**DEFAULT_OPTIONS, CONF_STEPS: [{"brightness": 60, "kelvin": 2700}]})
    assert ramp.duration == timedelta(0)
    assert ramp.index_at(timedelta(minutes=5)) == 0
    assert ramp.transition == 10


def test_a_light_with_color_temperature_gets_both() -> None:
    attributes = {
        "supported_color_modes": ["color_temp", "xy"],
        "min_color_temp_kelvin": 2000,
        "max_color_temp_kelvin": 6500,
    }
    assert light_data(30, 2500, attributes) == {"brightness_pct": 30, "color_temp_kelvin": 2500}


def test_a_light_without_color_temperature_only_gets_brightness() -> None:
    assert light_data(30, 2500, {"supported_color_modes": ["brightness"]}) == {"brightness_pct": 30}
    assert light_data(30, 2500, {"supported_color_modes": ["onoff"]}) == {"brightness_pct": 30}
    assert light_data(30, 2500, {}) == {"brightness_pct": 30}
    assert light_data(30, 2500, None) == {"brightness_pct": 30}


def test_the_color_temperature_stays_within_what_the_light_can_do() -> None:
    narrow = {
        "supported_color_modes": ["color_temp"],
        "min_color_temp_kelvin": 2700,
        "max_color_temp_kelvin": 2900,
    }
    assert light_data(5, 2200, narrow)["color_temp_kelvin"] == 2700
    assert light_data(50, 2800, narrow)["color_temp_kelvin"] == 2800
    assert light_data(70, 3000, narrow)["color_temp_kelvin"] == 2900


def test_a_color_light_without_a_range_gets_the_color_temperature_as_asked() -> None:
    # Home Assistant works a color temperature out for a light that only has colors.
    assert light_data(15, 2200, {"supported_color_modes": ["hs"]}) == {
        "brightness_pct": 15,
        "color_temp_kelvin": 2200,
    }


def test_brightness_stays_between_one_and_a_hundred() -> None:
    assert light_data(0, 2200, None) == {"brightness_pct": 1}
    assert light_data(140, 2200, None) == {"brightness_pct": 100}
