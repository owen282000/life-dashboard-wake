# Changelog

All notable changes to this integration are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Settings on the card. **Settings** under the schedule, in the window and with
  `display: full`, holds every setting of the wake-up light, in the groups and order of
  Configure: Lights and build-up (the lights with Home Assistant's own picker, Gentle in
  15 minutes, Standard in 8, Quick in 4 or Custom with a preview of the colors and the
  length, when it begins, the fade, stopping when a light goes off, sunrise colors and
  driving the lights yourself), When it does not go, Phone and calendar, After waking,
  Snooze, Notification on your phone (the phones with the Home Assistant app, by name)
  and Test mode. Each group folds, with a line that says how it is set. Save sends only
  what changed and says whether it worked; test mode switches at once. A line under it
  links to the same settings under Settings > Devices & services. Someone who is no
  administrator reads the line of each group. The visual editor of the card has the same
  groups, saved as soon as they change. Buttons and links read in any theme, also with a
  purple primary color. In all eleven languages.
- The services `get_settings` and `configure`: read every setting of Configure, and
  change any of them, with the checks and limits of Configure. An empty list or nothing
  takes away what was chosen. Only what differs from the defaults is stored, a wake-up
  that is going ends first as with Configure, and only an administrator, or an
  automation without a user, can change them. Both answer with the settings. The
  settings stay in the integration, so the wake-up light goes without a dashboard and two
  cards never disagree.

## [0.3.0] - 2026-12-03

The first public release: a wake-up light with a time per weekday, one-off changes, vacations, snooze, notifications on the phone, Assist and a card for your week.

### Added

- A notification on the phone while the lights come on, with Snooze and More: a longer
  snooze, Switch off with a question first, and skipping the next wake-up. It goes to the
  notify services of the Home Assistant app chosen under Configure, works on Android and
  an iPhone without a sound, is replaced and cleared by its tag, goes away when the
  wake-up ends or snoozes and comes back after a snooze. English, Dutch and German, and
  in test mode with Test mode in the title. A snooze or stop from it has the reason
  `notification`.
- Skipping the next wake-up with one tap: the services `skip_next` and `unskip_next`, the
  switch `switch.<name>_skip_next`, and `skipped_next` on the next sensor with the date
  and the moment that was skipped. Taking it back gives that date the exception it had.
- Assist: the intents `LifeDashboardWakeSetAlarm`, `LifeDashboardWakeSkipNext` and
  `LifeDashboardWakeNext` set a one-off wake-up for a day and time, skip the next one and
  say when it is, in English, Dutch or German. An AI model gets them as tools; for the
  built-in agent there are sentences in `docs/assist/` to copy to `custom_sentences`.
- Sunrise colors, off by default: lights that can show a color go from deep red by way of
  orange to warm white in the first half of the steps, starting dim, and follow the
  color temperature after that. `ramp_steps`, the status and the step event carry
  `hs_color`, and the next sensor `sunrise_color`.
- A small card by default, `display: summary`: the next wake-up with its day, the time
  until the light, the week and one button that skips the next wake-up after a second tap
  and brings it back with one. A tap opens the full schedule in the dialog of Home
  Assistant, a sheet on a phone. `display: tile` is one line, `display: full` the card as
  before. The card shows days held back by Not when or a light that was on, and the colors
  of a sunrise.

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
- Test mode: everything runs, but the lights are left alone.
- The card `custom:life-dashboard-wake-card` is served and loaded by the integration when
  it is installed with it.
- English, Dutch and German.
- More than one vacation: `set_vacation` adds a period, merged with any it overlaps or
  touches, and `clear_vacation` with a date ends the one that holds it. The next sensor
  shows them as `vacations`.
- `set_exception` and `clear_exception` take an `end_date` for a run of dates. Each
  exception shows `effective`, the wake time it comes to.
- `source` on the next and today sensors: `schedule`, `exception`, `shift`, `once` (a
  time on a day that is off), `off`, `vacation`, `calendar`, `phone`, and on today why a
  wake-up was passed over at its start (`away`, `blocked`, `light_on`).
- The service `get_schedule`, which answers with the coming days, and answers from
  `start`, `stop` and `snooze`. `start` takes a duration, lights and an auto-off for that
  one time.
- Events `life_dashboard_wake_step` for every step and `life_dashboard_wake_skipped` when
  a wake-up does not go. Every event carries the device, the entry, the name and whether
  test mode is on, and one that answers a call or a light switched off by hand has the
  caller as its parent, so the logbook and automations see who did it. The logbook
  describes them.
- Options: leave the lights to an automation and only send the events, skip when a light
  is on already, entities that hold the wake-up back ("not when"), a calendar whose
  appointments skip a day (all-day ones, or those with a word in the title), and the next
  alarm of a phone, which sets the wake time of its date.
- Reconfigure, to change the name and the lights.
- A repair issue for a chosen light that is gone or has been unavailable for an hour; it
  goes away by itself when the light is back. The status shows `unavailable_lights`.

### Changed

- Configure folds everything but the lights and the build-up into sections, and asks who
  has to be there only when there is more than one. The texts say steps instead of ramp,
  explain kelvin with an example, show how long the build-up lasts, and say that a new
  wake-up light is on right away from Monday to Friday at 07:00.
- Only options that differ from the defaults are stored, so a better default reaches
  every wake-up light that never changed it. Entries and .storage carry a minor version
  and are brought up to date when loaded; a damaged file falls back part by part.
- Switching the wake-up light off during a wake-up ends it.
- A time set for one date goes before an appointment in the calendar.
- The snooze length is called `duration`; `minutes` still works.
- On the card, Snooze is the big button while the light comes on, and Turn off asks for a
  second tap.
- Trial mode is called Test mode, as on the card.
- The `compact` option of the card is gone; the week of the small card took its place.

### Fixed

- A light that was unavailable gets the step it should be on as soon as it is back, and a
  wake-up that starts without it says so in the log and in the started event.
- Light commands run as background tasks of the wake-up light with a timeout of 15
  seconds and a queue of one per light, so a light that does not answer no longer holds
  up the next step or the shutdown.
- Two wake-up lights that share a light no longer fight over it: the one that started
  first drives it, an off from the other is not taken for someone switching it off, and
  adding a light that already belongs to another wake-up light gives a warning.
- Two names that make the same entity ids, such as Wake and wake, are refused.
- A weekday time set with seconds is kept on the minute.

[Unreleased]: https://github.com/owen282000/life-dashboard-wake/compare/0.3.0...HEAD
[0.3.0]: https://github.com/owen282000/life-dashboard-wake/releases/tag/0.3.0
