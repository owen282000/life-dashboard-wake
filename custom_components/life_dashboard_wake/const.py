"""Constants for Life Dashboard Wake."""

from __future__ import annotations

from typing import Any, Final

DOMAIN: Final = "life_dashboard_wake"

# The same as in manifest.json.
VERSION: Final = "0.3.0"

DEFAULT_NAME: Final = "Wake"

# Monday is 0, as in datetime.weekday(). The keys end up in entity ids, so they stay
# English whatever language Home Assistant runs in.
WEEKDAYS: Final = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)

# Set when the alarm is added, changed later under Configure.
CONF_LIGHTS: Final = "lights"
CONF_PRESENCE: Final = "presence"
CONF_PRESENCE_MODE: Final = "presence_mode"

PRESENCE_ANY: Final = "any"
PRESENCE_ALL: Final = "all"

# Options.
CONF_RAMP_MODE: Final = "ramp_mode"
CONF_STEPS: Final = "steps"
CONF_STEP_INTERVAL: Final = "step_interval"
CONF_CURVE_START_BRIGHTNESS: Final = "curve_start_brightness"
CONF_CURVE_START_KELVIN: Final = "curve_start_kelvin"
CONF_CURVE_END_BRIGHTNESS: Final = "curve_end_brightness"
CONF_CURVE_END_KELVIN: Final = "curve_end_kelvin"
CONF_CURVE_DURATION: Final = "curve_duration"
CONF_CURVE_INTERVAL: Final = "curve_interval"
CONF_TRANSITION: Final = "transition"
CONF_RAMP_TIMING: Final = "ramp_timing"
CONF_AUTO_OFF: Final = "auto_off"
CONF_END_STATE: Final = "end_state"
CONF_END_KELVIN: Final = "end_kelvin"
CONF_END_BRIGHTNESS: Final = "end_brightness"
CONF_STOP_ON_LIGHT_OFF: Final = "stop_on_light_off"
CONF_SNOOZE: Final = "snooze"
CONF_AFTER_SNOOZE: Final = "after_snooze"
CONF_DRY_RUN: Final = "dry_run"
# Off: no light commands at all, only the events and the status, for whoever drives
# the lights (or the blinds) from an automation.
CONF_CONTROL_LIGHTS: Final = "control_lights"
CONF_SKIP_IF_LIGHT_ON: Final = "skip_if_light_on"
# Entities that hold the wake-up back while they are on or home.
CONF_BLOCKERS: Final = "blockers"
CONF_CALENDAR: Final = "calendar"
CONF_CALENDAR_KEYWORD: Final = "calendar_keyword"
# A timestamp sensor with the next alarm of a phone.
CONF_PHONE_ALARM: Final = "phone_alarm"
# The notify services of the Home Assistant app that get a notification with snooze.
CONF_NOTIFY: Final = "notify_services"
# Color lights go from deep red by way of orange to warm white in the first half.
CONF_SUNRISE_COLOR: Final = "sunrise_color"

# A step in the list of steps.
STEP_BRIGHTNESS: Final = "brightness"
STEP_KELVIN: Final = "kelvin"

RAMP_STEPS: Final = "steps"
RAMP_CURVE: Final = "curve"

# The ramp starts at the wake time, or early enough to be done by then.
TIMING_START: Final = "start_at_wake_time"
TIMING_FINISH: Final = "finish_at_wake_time"

# After a snooze the lights build up again in half the time, or go straight back to
# where they were.
AFTER_SNOOZE_RAMP: Final = "ramp_again"
AFTER_SNOOZE_RESTORE: Final = "restore"

# Five steps, two minutes apart: 5% and 15% at 2200 K, then 30%, 50% and 70% getting
# cooler up to 3000 K.
DEFAULT_STEPS: Final[tuple[dict[str, int], ...]] = (
    {STEP_BRIGHTNESS: 5, STEP_KELVIN: 2200},
    {STEP_BRIGHTNESS: 15, STEP_KELVIN: 2200},
    {STEP_BRIGHTNESS: 30, STEP_KELVIN: 2500},
    {STEP_BRIGHTNESS: 50, STEP_KELVIN: 2800},
    {STEP_BRIGHTNESS: 70, STEP_KELVIN: 3000},
)

DEFAULT_OPTIONS: Final[dict[str, Any]] = {
    CONF_PRESENCE: [],
    CONF_PRESENCE_MODE: PRESENCE_ANY,
    CONF_RAMP_MODE: RAMP_STEPS,
    CONF_STEPS: [dict(step) for step in DEFAULT_STEPS],
    # Seconds between two steps.
    CONF_STEP_INTERVAL: 120,
    CONF_CURVE_START_BRIGHTNESS: 5,
    CONF_CURVE_START_KELVIN: 2200,
    CONF_CURVE_END_BRIGHTNESS: 70,
    CONF_CURVE_END_KELVIN: 3000,
    # Minutes from the first to the last step of a curve.
    CONF_CURVE_DURATION: 8,
    # Seconds between two steps of a curve.
    CONF_CURVE_INTERVAL: 30,
    # Seconds a light takes to fade to a step.
    CONF_TRANSITION: 10,
    CONF_RAMP_TIMING: TIMING_START,
    # Minutes the lights stay on after the last step; 0 leaves them on.
    CONF_AUTO_OFF: 40,
    CONF_END_STATE: True,
    CONF_END_KELVIN: 2200,
    CONF_END_BRIGHTNESS: 40,
    CONF_STOP_ON_LIGHT_OFF: True,
    # Minutes.
    CONF_SNOOZE: 9,
    CONF_AFTER_SNOOZE: AFTER_SNOOZE_RAMP,
    CONF_DRY_RUN: False,
    CONF_CONTROL_LIGHTS: True,
    CONF_SKIP_IF_LIGHT_ON: False,
    CONF_BLOCKERS: [],
    CONF_CALENDAR: None,
    CONF_CALENDAR_KEYWORD: "",
    CONF_PHONE_ALARM: None,
    CONF_SUNRISE_COLOR: False,
    CONF_NOTIFY: [],
}

# A new alarm: 07:00 every day, on from Monday to Friday.
DEFAULT_TIME: Final = "07:00:00"
DEFAULT_ENABLED_DAYS: Final = (0, 1, 2, 3, 4)

# The end state is sent with a short fade, the lights go off two seconds later.
END_STATE_TRANSITION: Final = 1
END_STATE_DELAY: Final = 2
OFF_TRANSITION: Final = 2

# Why a wake time is what it is.
REASON_SCHEDULE: Final = "schedule"
REASON_SHIFTED: Final = "shifted"
REASON_SERVICE: Final = "service"
REASON_LIGHT_OFF: Final = "light_off"
REASON_OPTIONS: Final = "options"
REASON_AUTO_OFF: Final = "auto_off"
REASON_RAMP_DONE: Final = "ramp_done"
REASON_DISABLED: Final = "disabled"
# A button on the notification on the phone.
REASON_NOTIFICATION: Final = "notification"

REASON_PHONE: Final = "phone"

# What a day does and why. An exception that skips a day that is on is `exception`
# without a wake moment; a time on a day that is off is `once`.
SOURCE_SCHEDULE: Final = "schedule"
SOURCE_EXCEPTION: Final = "exception"
SOURCE_SHIFT: Final = "shift"
SOURCE_ONCE: Final = "once"
SOURCE_OFF: Final = "off"
SOURCE_VACATION: Final = "vacation"
SOURCE_CALENDAR: Final = "calendar"
SOURCE_PHONE: Final = "phone"

# Why a day that would have gone did not, decided at the moment it would start.
SKIP_AWAY: Final = "away"
SKIP_BLOCKED: Final = "blocked"
SKIP_LIGHT_ON: Final = "light_on"
SKIP_CALENDAR: Final = "calendar"

STATUS_OFF: Final = "off"
STATUS_SCHEDULED: Final = "scheduled"
STATUS_RAMPING: Final = "ramping"
STATUS_SNOOZED: Final = "snoozed"
STATUS_HOLDING: Final = "holding"
STATUS_VACATION: Final = "vacation"
STATUSES: Final = (
    STATUS_OFF,
    STATUS_SCHEDULED,
    STATUS_RAMPING,
    STATUS_SNOOZED,
    STATUS_HOLDING,
    STATUS_VACATION,
)

EVENT_STARTED: Final = f"{DOMAIN}_started"
EVENT_FINISHED: Final = f"{DOMAIN}_finished"
EVENT_STOPPED: Final = f"{DOMAIN}_stopped"
EVENT_SNOOZED: Final = f"{DOMAIN}_snoozed"
EVENT_STEP: Final = f"{DOMAIN}_step"
EVENT_SKIPPED: Final = f"{DOMAIN}_skipped"
EVENTS: Final = (
    EVENT_STARTED,
    EVENT_STEP,
    EVENT_FINISHED,
    EVENT_STOPPED,
    EVENT_SNOOZED,
    EVENT_SKIPPED,
)

SERVICE_START: Final = "start"
SERVICE_STOP: Final = "stop"
SERVICE_SNOOZE: Final = "snooze"
SERVICE_SET_EXCEPTION: Final = "set_exception"
SERVICE_CLEAR_EXCEPTION: Final = "clear_exception"
SERVICE_SET_VACATION: Final = "set_vacation"
SERVICE_CLEAR_VACATION: Final = "clear_vacation"
SERVICE_GET_SCHEDULE: Final = "get_schedule"
SERVICE_SKIP_NEXT: Final = "skip_next"
SERVICE_UNSKIP_NEXT: Final = "unskip_next"
SERVICE_GET_SETTINGS: Final = "get_settings"
SERVICE_CONFIGURE: Final = "configure"

ATTR_CONFIG_ENTRY: Final = "config_entry"
ATTR_DATE: Final = "date"
ATTR_TIME: Final = "time"
ATTR_SKIP: Final = "skip"
ATTR_SHIFT: Final = "shift_minutes"
ATTR_END_DATE: Final = "end_date"
ATTR_MINUTES: Final = "minutes"
ATTR_DURATION: Final = "duration"
ATTR_LIGHTS: Final = "lights"
ATTR_AUTO_OFF: Final = "auto_off"
ATTR_DAYS: Final = "days"
ATTR_START: Final = "start"
ATTR_END: Final = "end"

# The card the integration serves and loads on every dashboard.
CARD_FILENAME: Final = "life-dashboard-wake-card.js"
CARD_URL: Final = f"/{DOMAIN}/{CARD_FILENAME}"

# The stored schedule. Minor 2: a list of vacations instead of one.
STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 2
