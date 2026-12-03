# Changelog

All notable changes to this integration are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- A wake-up light per config entry: a name, one or more lights, and optionally who or what
  has to be there (a person, a device tracker, a zone or a binary sensor, anyone or all of
  them), checked at the moment the ramp starts.
- A master switch, a wake time and a switch per weekday, and three sensors: the next wake
  moment, today's wake moment and the status (`off`, `scheduled`, `ramping`, `snoozed`,
  `holding`, `vacation`), with the start of the ramp, the reason, the exceptions, the
  vacation and the coming week as attributes.
- The ramp as a list of steps or as a curve, starting at the wake time or done by then.
  The default is five steps two minutes apart: 5% and 15% at 2200 K, 30% at 2500 K, 50% at
  2800 K and 70% at 3000 K, each with a fade of 10 seconds.
- Lights off 40 minutes after the last step, by way of an end state (2200 K at 40%) so
  they come on warm the next time. Both can be changed or turned off.
- Switching one of the lights off during a wake-up stops it. The integration tells its own
  commands apart by their context.
- Snooze: lights off for 9 minutes, then the ramp again in half the time, or straight back
  to where the lights were.
- Services `start`, `stop`, `snooze`, `set_exception`, `clear_exception`, `set_vacation`
  and `clear_vacation`, and events `life_dashboard_wake_started`, `_finished`, `_stopped`
  and `_snoozed`.
- One timer on the next start, worked out again at every change and at midnight. A wake
  time the clocks skip moves to the first moment that exists, one that comes twice goes
  once. A restart during a wake-up carries on at the step it should be on, and a start
  missed while Home Assistant was down is made up for only while the ramp would still be
  going.
- A light without color temperature only gets a brightness, and a color temperature is
  kept within the range each light reports.
- Trial mode: everything runs, but the lights are left alone.
- The card `custom:life-dashboard-wake-card` is served and loaded by the integration when
  it is installed with it.
- English, Dutch and German.
