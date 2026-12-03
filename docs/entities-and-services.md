# Entities, actions and events

Each wake-up light is one device with a main switch, a time and a switch per weekday, a switch that skips the next wake-up, and three sensors. Actions change single dates and vacations, start and stop a wake-up or change the settings, and events tell your automations what happens.

- [Entities](#entities)
- [Attributes](#attributes)
- [Actions](#actions)
- [What the actions answer](#what-the-actions-answer)
- [The settings](#the-settings)
- [Events](#events)

## Entities

With the name "Wake":

| Entity | What it is |
| --- | --- |
| `switch.wake` | The main switch. Off means no wake-up on any day |
| `time.wake_monday` to `time.wake_sunday` | The wake time of each weekday |
| `switch.wake_monday` to `switch.wake_sunday` | Each weekday on or off |
| `switch.wake_skip_next` | On while the next wake-up is skipped with **Skip next**. Switching it on skips the next one, switching it off lets it go again |
| `sensor.wake_next` | The next wake moment, with single dates, vacations, the calendar and the phone alarm counted in |
| `sensor.wake_today` | Today's wake moment, also after it has passed. Unknown when there is no wake-up today |
| `sensor.wake_status` | `off`, `scheduled`, `ramping`, `snoozed`, `holding` or `vacation` |

The entity ids are in English whatever language Home Assistant runs in; the names follow your language. A new name under **Reconfigure** keeps the ids as they are.

## Attributes

`sensor.wake_next`:

- `ramp_start`: when the ramp begins.
- `source`: where the time comes from. `schedule`, `exception` (another time or skipped), `shift`, `once` (a single time on a day that is off), `off`, `vacation`, `away`, `calendar` or `phone`.
- `reason`, `presence_ok` (whether the wake-up would go right now), `dry_run` and `control_lights`.
- `exceptions`: a list, each with a `date`, one of `time`, `shift_minutes` and `skip`, and `effective`: the wake time it really gives, or `null`.
- `vacations`: a list of periods, each with a `start` and an `end` date, both included.
- `skipped_next`: the wake-up that `skip_next` skipped, as `{date, wake}`, as long as it is still ahead, or `null`. `wake` is the moment it would have gone, or `null` when that date would not have gone anyway, such as in a vacation. A card can show "Tomorrow 07:15 skipped" with a way to take it back.
- How the light comes on: `ramp_minutes`, `ramp_lead_minutes` (how long before the wake time the ramp starts), `hold_minutes` (0 when the lights stay on), `ramp_steps` and `sunrise_color`. Each step has `brightness`, `kelvin` and `hs_color`: hue and saturation for a color light during a [sunrise](settings.md#sunrise-colors), or `null`.

`sensor.wake_today` has the same `source`, `reason`, `ramp_start` and `presence_ok`, for today. Its `source` is `away` or `calendar` when today was skipped for that reason.

`sensor.wake_status` has `step`, `step_count`, `brightness`, `kelvin`, `hs_color`, `ramp_start`, `ramp_end`, `ends_at` (when the lights go off, or when a snooze ends), `wake_time`, `reason`, `dry_run` and `unavailable_lights`: lights of this wake-up light that are unavailable or gone right now.

## Actions

With one wake-up light an action needs no target. With more than one, pass its `device_id`, one of its entities as the target, or its config entry as `config_entry`.

| Action | What it does |
| --- | --- |
| `life_dashboard_wake.start` | Starts the wake-up now, whatever the schedule, presence and the main switch say. Optional for this time only: `duration` (minutes of the ramp), `lights` and `auto_off` (minutes) |
| `life_dashboard_wake.stop` | Ends a wake-up that is going: the lights get their end state and go off. Tomorrow goes as usual |
| `life_dashboard_wake.snooze` | Lights off, and back after the snooze. `duration` overrides the minutes from **Configure** |
| `life_dashboard_wake.set_exception` | Makes a `date` different, or a run up to and including `end_date`: a `time`, `shift_minutes` (`-120` is two hours earlier) or `skip: true`. A `time` on a day that is off is a single wake-up |
| `life_dashboard_wake.clear_exception` | Puts a `date`, or a run up to `end_date`, back on the schedule |
| `life_dashboard_wake.set_vacation` | Adds a vacation from `start` up to and including `end` |
| `life_dashboard_wake.clear_vacation` | Ends the vacation that contains `start`, or every vacation without it |
| `life_dashboard_wake.get_schedule` | The coming `days` from today (1 to 31, 14 by default), as an answer |
| `life_dashboard_wake.skip_next` | Skips the next wake-up that would go, with a skip on its date. Asked again while that skip stands, it changes nothing, so a button pressed twice does not skip two mornings |
| `life_dashboard_wake.unskip_next` | Takes back what `skip_next` did: the date gets back what it had before, such as another time set for it |
| `life_dashboard_wake.get_settings` | Every setting of **Configure** as it is now, as an answer. Anyone may ask |
| `life_dashboard_wake.configure` | Changes any setting of **Configure**, as Configure does. Only an administrator, or an automation or script without a user |

```yaml
action: life_dashboard_wake.set_exception
data:
  date: "2026-12-24"
  shift_minutes: -120
```

The rules for dates:

- `set_exception` takes exactly one of `time`, `shift_minutes` and `skip`, and replaces an earlier exception for those dates. The date has to be today or later, and a run is at most 366 days.
- A shift stays within its own date: two hours earlier than 01:00 is 00:00, not the evening before. On a day that is off a shift does nothing; give a `time` instead.
- A vacation goes before exceptions in that period. Vacations that overlap or touch become one.
- Exceptions and vacations that have passed are removed by themselves.

## What the actions answer

`start`, `stop` and `snooze` answer whether they did something, so a script can tell. `stop` and `snooze` do nothing when no wake-up is going, and answer `false`:

```yaml
action: life_dashboard_wake.stop
response_variable: result
# result: {stopped: true}
```

`start` answers `{started: true}`, or `{started: false, reason: already_running}` when a wake-up is already going. `snooze` answers `{snoozed: true}` or `false`.

`skip_next` answers with the date and the moment it skipped, or `{skipped: false}` when no wake-up is coming:

```yaml
action: life_dashboard_wake.skip_next
response_variable: result
# result: {skipped: true, date: "2026-12-04", wake: "2026-12-04T07:15:00+01:00"}
```

`unskip_next` answers `{unskipped: true}`, or `false` when there was nothing to take back: the skipped moment has passed, or the date got another exception since.

During a wake-up, `skip_next` skips the one after it. The skip is an ordinary exception for that date, so it shows in `exceptions` and `get_schedule` like any other. Clearing it or setting another exception on that date ends the skip as well.

`get_schedule` gives every day with its wake moment, when the ramp starts and where it comes from:

```yaml
action: life_dashboard_wake.get_schedule
data:
  days: 3
response_variable: schedule
# schedule:
#   days:
#     - date: "2026-12-04"
#       wake: "2026-12-04T05:15:00+01:00"
#       ramp_start: "2026-12-04T05:15:00+01:00"
#       source: shift
#     - date: "2026-12-05"
#       wake: null
#       ramp_start: null
#       source: exception
#     - date: "2026-12-06"
#       wake: null
#       ramp_start: null
#       source: off
```

A day that is skipped for another reason, such as the calendar, has a `skipped_reason` too. `get_schedule` only reads: it adds nothing to the logbook and fires no events.

## The settings

`get_settings` and `configure` are how the card reads and changes the settings. They are the same as under **Configure**, and stay in the integration: the wake-up light goes without a dashboard, and two cards can't each have their own lights. `get_settings` answers with every field below, the defaults included:

```yaml
action: life_dashboard_wake.get_settings
response_variable: settings
# settings:
#   lights: [light.bedside_left, light.ceiling]
#   ramp_mode: steps
#   steps:
#     - {brightness: 5, kelvin: 2200}
#     - {brightness: 15, kelvin: 2200}
#     - {brightness: 30, kelvin: 2500}
#     - {brightness: 50, kelvin: 2800}
#     - {brightness: 70, kelvin: 3000}
#   step_minutes: 2
#   curve_start_brightness: 5
#   curve_start_kelvin: 2200
#   curve_end_brightness: 70
#   curve_end_kelvin: 3000
#   curve_duration: 8
#   curve_interval: 30
#   ramp_timing: start_at_wake_time
#   transition: 10
#   auto_off: 40
#   end_state: true
#   end_kelvin: 2200
#   end_brightness: 40
#   stop_on_light_off: true
#   sunrise_color: false
#   control_lights: true
#   presence: []
#   presence_mode: any
#   blockers: []
#   skip_if_light_on: false
#   phone_alarm: null
#   calendar: null
#   calendar_keyword: ""
#   snooze: 9
#   after_snooze: ramp_again
#   notify_services: []
#   dry_run: false
```

`configure` takes the same fields, each of them optional: what you leave out keeps what it has, and an empty list, `null` or an empty text takes away what was chosen. It answers with all settings as they are after the change:

```yaml
action: life_dashboard_wake.configure
data:
  steps:
    - {brightness: 5, kelvin: 2200}
    - {brightness: 70, kelvin: 3000}
  step_minutes: 3
  auto_off: 20
response_variable: settings
```

```yaml
action: life_dashboard_wake.configure
data:
  presence: [person.owen, person.sanne]
  presence_mode: all
  phone_alarm: sensor.pixel_8_next_alarm
  notify_services: [notify.mobile_app_pixel_8]
  calendar: null
```

- The checks are those of **Configure**, with the same limits: a brightness from 1 to 100%, a color temperature from 1000 to 10000 K, `step_minutes` from 0.5 to 60, `curve_duration` from 1 to 120 minutes, `curve_interval` from 5 to 600 seconds, `transition` up to 300 seconds, `auto_off` up to 240 minutes (0 leaves the lights on) and `snooze` from 1 to 120 minutes. At least one light, and at least one step. The entities have to be of the kinds Configure offers: persons, device trackers, zones or binary sensors for `presence`; binary sensors, input booleans, switches, persons, device trackers or groups for `blockers`; a sensor for `phone_alarm` and a calendar for `calendar`. `presence_mode` is `any` or `all`. `notify_services` are notify services, stored with `notify.` in front as Configure does, each once. A switch such as `dry_run` takes `true` or `false`.
- Only what differs from the defaults is stored, as **Configure** does, so a better default in a later version still reaches you.
- A change loads the wake-up light again. A wake-up that is going ends first, as when you save **Configure**: `life_dashboard_wake_stopped` with `reason: options`, with the call as its parent context.
- A user who is not an administrator gets "Only an administrator can change the settings of a wake-up light." An automation or a script without a user may.

## Events

| Event | When |
| --- | --- |
| `life_dashboard_wake_started` | The ramp begins. `reason` is `schedule`, `shifted`, `phone` or `service`, `wake_time` the wake moment |
| `life_dashboard_wake_step` | Each step: `step`, `step_count`, `brightness` in percent, `kelvin`, `hs_color` (the color of a sunrise, or `null`) and `progress` from 0 to 1 |
| `life_dashboard_wake_snoozed` | A snooze begins. `reason` is `service`, or `notification` for the button on the phone, and `until` when it ends |
| `life_dashboard_wake_stopped` | Someone ended the wake-up. `reason` is `service`, `notification` for the button on the phone, `light_off`, `disabled` when the main switch went off, or `options` when saving the options ended it |
| `life_dashboard_wake_finished` | The wake-up ran to its end. `reason` is `auto_off`, or `ramp_done` when the lights stay on |
| `life_dashboard_wake_skipped` | A morning that would have gone did not. `reason` is `away`, `blocked`, `light_on` or `calendar` |

Every event carries `device_id`, `entry_id`, `name` and `dry_run`. When an action ends or snoozes a wake-up, the event has that call as its parent context, so the logbook and `trigger.event.context` show who stopped it. The events also show in the logbook in words.

[Automations](automations.md) has examples for each of them.
