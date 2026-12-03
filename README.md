<p align="center">
  <img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-icon.png" alt="Life Dashboard Wake icon" width="128" height="128">
</p>

<h1 align="center">Life Dashboard Wake</h1>

<p align="center">
  <b>A wake-up light for Home Assistant: your lights come on slowly at your wake time, from warm and dim to bright.</b><br>
  A time per weekday, one-off changes, vacations, snooze and a card with your week. No account, no cloud, no YAML.
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=owen282000&repository=life-dashboard-wake&category=integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5" alt="HACS custom repository"></a>
  <a href="https://github.com/owen282000/life-dashboard-wake/releases/latest"><img src="https://img.shields.io/github/v/release/owen282000/life-dashboard-wake?label=Release&color=30b77e" alt="Latest release"></a>
  <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home%20Assistant-2026.3%2B-41BDF5" alt="Home Assistant 2026.3 or newer"></a>
  <a href="https://github.com/owen282000/life-dashboard-wake/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#install"><b>Install</b></a>
  &nbsp;·&nbsp;
  <a href="#add-the-card">The card</a>
  &nbsp;·&nbsp;
  <a href="#settings">Settings</a>
  &nbsp;·&nbsp;
  <a href="#automations">Automations</a>
  &nbsp;·&nbsp;
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<!-- life-dashboard:nav -->
<p align="center">
  <sub>Life Dashboard: <a href="https://github.com/owen282000/life-dashboard-companion-app">Android app</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-companion-app-ios">iPhone app</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-ha">Home Assistant integration</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-stack">Grafana stack</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-sleep-card">Sleep card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-screen-time-card">Screen time cards</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-year-card">Year card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-activity-card">Activity card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-before-bed-card">Before bed card</a> &nbsp;·&nbsp; <b>Wake</b></sub>
</p>
<!-- /life-dashboard:nav -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/card/screenshots/week-light.png">
    <img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/card/screenshots/week-dark.png" alt="The Wake card: today's wake time, the time until the lights come on, and the coming week as one timeline per day, with a shifted morning, a skipped day, a day off and a vacation" width="408">
  </picture>
  <br><sub>The card with the coming week. Each bar is the light of one morning: brightening, then staying on.</sub>
</p>

It is a custom integration with its own card. Everything runs inside Home Assistant, and it needs nothing else from Life Dashboard: no phone app and no other integration.

- **A time per weekday**, and each day on or off by itself.
- **One-off changes.** Another time, two hours earlier or no wake-up on a date or a range of dates, a single wake-up on a day that is off, and as many vacations as you like.
- **Your own ramp.** A list of steps, each a brightness and a color temperature, or an even curve between two ends. It starts at the wake time, or early enough to be done by then.
- **Snooze and stop.** From the card, a button next to your bed, or by switching one of the lights off.
- **Only when it makes sense.** Tied to a person, a zone or a bed sensor if you want, and held back by a day off in your calendar, a guest mode or a light that is already on.
- **Events for everything else.** Coffee, music, blinds or a heater on the moment the light starts, or the lights driven by your own script.

## Install

You need Home Assistant 2026.3 or newer and [HACS](https://hacs.xyz/docs/use/). Life Dashboard Wake is not in the HACS default list yet, so you add it as a custom repository first.

1. In HACS, open the three dots at the top right and choose **Custom repositories**.
2. Add `https://github.com/owen282000/life-dashboard-wake` with the type **Integration**.
3. Search for **Life Dashboard Wake** in HACS, download it and restart Home Assistant.

The button below opens the repository in your HACS and offers to add it:

[![Open Life Dashboard Wake in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=owen282000&repository=life-dashboard-wake&category=integration)

## Add the integration

Go to **Settings > Devices & services > Add integration** and choose **Life Dashboard Wake**. It asks three things:

- **Name.** The entities take their names from it: "Wake" gives `switch.wake`.
- **Lights.** One or more lights.
- **Only when present.** Optionally one or more persons, device trackers, zones or binary sensors, and whether anyone or all of them have to be there. Leave it empty to always go.

A new wake-up light is on, set to 07:00 on every day, with Monday to Friday on. Add the integration again for a second wake-up light, in another room or for someone else.

## Add the card

The card comes with the integration and loads by itself, so there is nothing to add under resources.

1. Open a dashboard, choose **Edit dashboard** and then **Add card**.
2. Search for **Wake** and pick **Life Dashboard Wake**.
3. Choose the wake-up light. The editor has the other options.

Or in YAML:

```yaml
type: custom:life-dashboard-wake-card
device_id: 0123456789abcdef0123456789abcdef
title: Bedroom
days: 14
presets:
  - name: Early
    time: "06:00"
  - name: Weekend
    time: "09:00"
```

| Option | Default | What it does |
| --- | --- | --- |
| `device_id` | | The wake-up light to show. With only one, the card finds it by itself |
| `entity` | | Instead of `device_id`: one of its sensors, such as `sensor.wake_status` |
| `title` | The device's name | Text at the top of the card |
| `days` | `7` | `7` or `14` days, with buttons to page through the weeks |
| `presets` | | Quick buttons in the panel of a day, each a `name` and a `time` |
| `controls` | `full` | `snooze_only` shows only snooze and stop while the light is coming on: no switch, no day panel and no way to start it. For a child's room, or a tablet by the bed |
| `compact` | `false` | A smaller card for a narrow column |

Tap a day to change it: another time, a shift, skip it, or put it back. **Vacation** sets a period with no wake-up.

## Settings

Everything except the name is under **Configure** on the integration.

### The ramp

A ramp is how the lights go from off to awake. There are two kinds:

- **Steps.** A list you fill in yourself, each step a brightness in percent and a color temperature in kelvin, with a fixed time between them. The default is five steps two minutes apart: 5% and 15% at 2200 K, then 30% at 2500 K, 50% at 2800 K and 70% at 3000 K. With a wake time of 07:00 the lights come on at 5% at 07:00, are at 30% at 07:04 and reach 70% at 07:08.
- **Curve.** From one brightness and color temperature to another, evenly, over a time you choose. The default goes from 5% at 2200 K to 70% at 3000 K over 8 minutes, with a new value every 30 seconds. Shorter is smoother and sends more commands to your lights.

**Color temperature** is in kelvin: the lower, the warmer. 2200 K is the orange of a sunrise or a candle, 2700 K a regular warm bulb, 4000 K neutral white and 6500 K daylight. Starting low and ending around 3000 K feels like the sun coming up, not like a light switched on. Each light stays within what it can do: a bulb that goes down to 2700 K gets 2700 K for a step at 2200 K. A light without color temperature only gets the brightness.

**Fade per step** is how long a light takes to move to the next step, 10 seconds by default, so the steps don't jump.

**When the ramp begins**: at the wake time, so the lights start at their dimmest then, or done at the wake time, so the ramp starts earlier and the lights are at their brightest by then. With the default steps, done at the wake time starts at 06:52.

### After the ramp

| Setting | Default | What it does |
| --- | --- | --- |
| Lights off after | 40 minutes | How long the lights stay on after the last step. 0 leaves them on |
| End state | On, 2200 K at 40% | Just before the lights go off they get this color temperature and brightness, so they come on warm the next time you switch them on |
| Switching a light off stops the wake-up | On | Switch one of the lights off while the wake-up is going, and it ends and all of them go off |
| Snooze | 9 minutes | How long a snooze lasts |
| After a snooze | Ramp again | Build up again from the first step in half the time, or go straight back to where the lights were |

### When it goes

| Setting | Default | What it does |
| --- | --- | --- |
| Only when present | Empty | Persons, device trackers, zones or binary sensors, checked at the moment the ramp would start. Something that is unavailable counts as there. A skipped morning fires `life_dashboard_wake_skipped` with the reason `away` |
| Not when | Empty | Entities that hold the wake-up back while they are on or home, such as an `input_boolean.day_off` or a guest mode. Reason `blocked` |
| Not when a light is already on | Off | Don't start when one of the lights is already on, so a light you are reading by is left alone. Reason `light_on` |
| Calendar | Empty | A calendar whose events can skip a day. With a keyword, a day with an event that contains it is skipped, such as "Day off" in your own calendar. Without one, every all-day event skips its day, which suits a calendar of public holidays. Reason `calendar` |
| Phone alarm | Empty | A sensor with the next alarm of your phone, such as the **Next alarm** sensor of the Android Companion app. On a day with a phone alarm the light follows it; on other days the schedule goes |

### Trial mode and your own lights

**Trial mode** runs everything, the timers, the status and the events, but leaves the lights alone. Use it to run the integration next to what you use now and compare. Every event carries `dry_run: true` while it is on, so an automation can tell a trial from a real morning.

**Control the lights** is on by default. Turn it off when you want to drive the lights yourself, such as RGB lights, a scene or blinds: the integration sends no light commands, and plans, runs and fires every event as usual, including `life_dashboard_wake_step` with the brightness and color temperature of each step. Unlike trial mode, the events are real (`dry_run: false`).

## Entities

Each wake-up light is one device. With the name "Wake":

| Entity | What it is |
| --- | --- |
| `switch.wake` | The main switch. Off means no wake-up on any day |
| `time.wake_monday` to `time.wake_sunday` | The wake time of each weekday |
| `switch.wake_monday` to `switch.wake_sunday` | Each weekday on or off |
| `sensor.wake_next` | The next wake moment, with one-off changes, vacations, the calendar and the phone alarm counted in |
| `sensor.wake_today` | Today's wake moment, also after it has passed. Unknown when there is no wake-up today |
| `sensor.wake_status` | `off`, `scheduled`, `ramping`, `snoozed`, `holding` or `vacation` |

The entity ids are in English whatever language Home Assistant runs in; the names follow your language.

Attributes:

- `sensor.wake_next`: `ramp_start`, `source`, `reason`, `presence_ok`, `dry_run`, `control_lights`, `exceptions`, `vacations`, and how the light comes on: `ramp_minutes`, `ramp_lead_minutes` (how long before the wake time the ramp starts), `hold_minutes` (0 when the lights stay on) and `ramp_steps`.
  - `source` says where the time comes from: `schedule`, `exception` (another time or skipped), `shift`, `once` (a one-off time on a day that is off), `off`, `vacation`, `away`, `calendar` or `phone`.
  - `exceptions` is a list, each with a `date`, one of `time`, `shift_minutes` and `skip`, and `effective`: the wake time it really gives, or `null`.
  - `vacations` is a list of periods, each with a `start` and an `end` date, both included.
- `sensor.wake_today`: the same `source`, `reason`, `ramp_start` and `presence_ok`, for today.
- `sensor.wake_status`: `step`, `step_count`, `brightness`, `kelvin`, `ramp_start`, `ramp_end`, `ends_at` (when the lights go off, or when a snooze ends), `wake_time`, `reason`, `dry_run` and `unavailable_lights`: lights of this wake-up light that are unavailable or gone right now.

The sensors show the schedule whether you are home or not; `presence_ok` says whether the wake-up would go right now.

## Services

With one wake-up light a service needs no target. With more than one, pass its `device_id`, one of its entities as the target, or its config entry as `config_entry`.

| Service | What it does |
| --- | --- |
| `life_dashboard_wake.start` | Starts the wake-up now, whatever the schedule, presence and the main switch say. Optional for this time only: `duration` (minutes of the ramp), `lights` and `auto_off` (minutes) |
| `life_dashboard_wake.stop` | Ends a wake-up that is going: the lights get their end state and go off |
| `life_dashboard_wake.snooze` | Lights off, and back after the snooze. `duration` overrides the minutes from Configure |
| `life_dashboard_wake.set_exception` | Makes a `date` different, or a range up to and including `end_date`: a `time`, `shift_minutes` (`-120` is two hours earlier) or `skip: true`. A `time` on a day that is off is a single wake-up |
| `life_dashboard_wake.clear_exception` | Puts a `date`, or a range up to `end_date`, back on the schedule |
| `life_dashboard_wake.set_vacation` | Adds a vacation from `start` up to and including `end`. Periods that overlap become one |
| `life_dashboard_wake.clear_vacation` | Removes the vacation that contains `start`, or every vacation without it |
| `life_dashboard_wake.get_schedule` | The coming `days` (1 to 31, 14 by default), as a response |

```yaml
action: life_dashboard_wake.set_exception
data:
  date: "2026-12-24"
  shift_minutes: -120
```

`start`, `stop` and `snooze` answer whether they did something, so a script can tell. `stop` and `snooze` do nothing when no wake-up is going, and answer `false`:

```yaml
action: life_dashboard_wake.stop
response_variable: result
# result: {stopped: true}
```

`start` answers `{started: true}`, or `{started: false, reason: ...}` when it could not. `get_schedule` gives every day with its wake moment, when the ramp starts and why:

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

A day that is skipped for another reason has a `skipped_reason` too. A shift stays within its own date. A vacation goes before exceptions in that period. Exceptions and vacations that have passed are removed by themselves.

## Events

| Event | When |
| --- | --- |
| `life_dashboard_wake_started` | The ramp begins. `reason` is `schedule`, `shifted` or `service`, `wake_time` the wake moment |
| `life_dashboard_wake_step` | Each step: `step`, `step_count`, `brightness`, `kelvin` and `progress` from 0 to 1 |
| `life_dashboard_wake_snoozed` | A snooze begins |
| `life_dashboard_wake_stopped` | Someone ended the wake-up. `reason` is `service`, `light_off`, or `options` when saving the options ended it |
| `life_dashboard_wake_finished` | The wake-up ran to its end. `reason` is `auto_off`, or `ramp_done` when the lights stay on |
| `life_dashboard_wake_skipped` | A morning that would have gone did not. `reason` is `away`, `blocked`, `light_on` or `calendar` |

Every event carries `device_id`, `entry_id`, `name` and `dry_run`. When a service call ends or snoozes a wake-up, the event has that call as its parent context, so the logbook and `trigger.event.context` show who stopped it.

## Automations

With more than one wake-up light, add `event_data: {name: Wake}` under an event trigger to listen to one of them.

**Coffee or music when the light starts**, but not in trial mode:

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_started
conditions:
  - condition: template
    value_template: "{{ not trigger.event.data.dry_run }}"
actions:
  - action: switch.turn_on
    target:
      entity_id: switch.coffee_machine
  - action: media_player.play_media
    target:
      entity_id: media_player.bedroom
    data:
      media_content_id: media-source://radio_browser/your-station
      media_content_type: music
```

**Heat the bathroom half an hour before.** A time trigger on `sensor.wake_today` follows every change of the day, and does nothing on a day without a wake-up:

```yaml
triggers:
  - trigger: time
    at:
      entity_id: sensor.wake_today
      offset: "-00:30:00"
actions:
  - action: climate.set_temperature
    target:
      entity_id: climate.bathroom
    data:
      temperature: 21
```

**A remote next to the bed**: a short press snoozes, a long press stops. The names of the presses differ per remote; the entity's attributes show yours.

```yaml
triggers:
  - trigger: state
    entity_id: event.bedside_remote
    not_from: unavailable
actions:
  - choose:
      - conditions: "{{ trigger.to_state.attributes.event_type == 'short_press' }}"
        sequence:
          - action: life_dashboard_wake.snooze
      - conditions: "{{ trigger.to_state.attributes.event_type == 'long_press' }}"
        sequence:
          - action: life_dashboard_wake.stop
```

**A notification when a morning is skipped:**

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_skipped
actions:
  - action: notify.mobile_app_your_phone
    data:
      message: >
        {{ trigger.event.data.name }} stayed off:
        {{ {'away': 'nobody was home', 'blocked': 'something held it back',
            'light_on': 'a light was already on', 'calendar': 'a day off in the calendar'}
           [trigger.event.data.reason] }}.
```

## Coming from a YAML wake-up script or the sbyx blueprint

If you built your wake-up light from helpers, a script and an automation, or with the [wake-up light alarm blueprint by sbyx](https://gist.github.com/sbyx/96c43b13b90ae1c35b872313ba1d2d2d), this is how the parts map:

| Before | Here |
| --- | --- |
| An `input_boolean` as the main switch | `switch.<name>` |
| An `input_datetime` per weekday, or the blueprint's one manual time for every day | `time.<name>_<day>` and `switch.<name>_<day>`. A day is on or off, so 00:00 is simply midnight |
| The blueprint's alarm timestamp sensor, such as the phone's next alarm | **Phone alarm** under Configure, with the schedule for days without one |
| A `time_pattern` trigger every minute that compares the time, and the `date_time_iso` sensor the blueprint needs | Nothing; the integration sets one timer on the next start |
| A condition on a person being home, or the blueprint's check entity, such as a workday sensor | **Only when present**, which takes persons and binary sensors, or **Not when** |
| A script with a `light.turn_on` per step and delays in between | The steps under **Configure** |
| The blueprint's sunrise duration, which ends at the alarm time | A **Curve** of that duration, with **When the ramp begins** set to done at the wake time |
| The blueprint's brightness from 1 to 255 and its color temperature in mireds | The curve's brightness in percent (254 is 100%) and color temperature in kelvin. Kelvin is 1,000,000 divided by the mireds: 500 mireds is 2000 K, 250 mireds is 4000 K |
| The blueprint's actions before and after the sunrise | Automations on `life_dashboard_wake_started`, and on `life_dashboard_wake_step` with `progress: 1` for the last step |
| A delay and a `light.turn_off` at the end | **Lights off after**, with the end state |
| An `input_boolean` that says the script is running | `sensor.<name>_status` |
| An automation that stops the script when a light goes off, or the blueprint keeping a light off that you switched off | **Switching a light off stops the wake-up** |
| A button or remote that stops the script | An automation that calls `life_dashboard_wake.stop` |
| A template that reads today's wake time | `sensor.<name>_today` |

To move over without a morning in the dark:

1. Add the integration with the same times and turn **Trial mode** on. It plans, runs and fires its events, and leaves the lights alone.
2. Let both run for a few days and compare: does `sensor.<name>_status` go to `ramping` at the moment your script starts?
3. Turn trial mode off and disable your automation or blueprint.
4. Point your remote and anything that read your helpers at the services and the sensors.
5. Remove the helpers and the script once it has run well for a while.

## How it plans

- One timer on the next start, worked out again at every change and at midnight, in Home Assistant's time zone.
- When the clocks go forward, a wake time that does not exist moves to the first moment that does. When they go back, a wake time that comes twice goes once.
- After a restart during a wake-up it carries on at the step it should be on. A start that was missed while Home Assistant was down is made up for only while the ramp would still be going.
- The integration's own light commands carry their own context, so a light that goes off by any other hand counts as you switching it off.

## Troubleshooting

**A lamp does not react.**

- Is **Trial mode** on, or **Control the lights** off? Then the integration leaves the lights alone on purpose.
- Look at `unavailable_lights` on `sensor.<name>_status`. A lamp listed there is unavailable or gone in Home Assistant right now, so it can't follow the ramp.
- Try the lamp in **Developer tools > Actions** with `light.turn_on`, `brightness_pct: 5` and `color_temp_kelvin: 2200`. If that does nothing either, the lamp or its integration is the problem. Some lamps don't turn on at a very low brightness: start the ramp a little higher.
- A lamp that jumps instead of fading ignores the transition. That is up to the lamp; a curve with a short time between steps looks smoother on it.

**The wake-up did not go off.**

- Check the main switch, the switch of that weekday, and `source` on `sensor.<name>_today`: `vacation`, `calendar`, `off` or `exception` explain a day without a wake-up.
- The logbook shows `life_dashboard_wake_skipped` with the reason when presence, **Not when**, a light that was already on or the calendar held it back. An unavailable presence entity counts as there.
- With **Phone alarm** set, the light follows the phone's alarm on that day. A phone that lost its alarm, or whose sensor stopped updating, moves the wake-up.
- The light went on and off at once? An automation that switches the lights off, such as an "all lights off" at night, counts as you switching a light off and stops the wake-up. Turn off **Switching a light off stops the wake-up** or keep that automation away from the morning.
- Home Assistant was restarting at the start time. A missed start is made up for only while the ramp would still be going.

**Trial mode.** While it is on the lights stay off, the card and the sensors behave as on a real morning, and every event has `dry_run: true`. Automations that should only run on a real morning need the `not trigger.event.data.dry_run` condition from the examples above. Turn it off under **Configure** when you are done comparing.

Still stuck? **Download diagnostics** from the three dots on the integration gives a file with the settings, the schedule and what the wake-up light was doing, for an [issue](https://github.com/owen282000/life-dashboard-wake/issues/new/choose).

## Known limitations

- Home Assistant has to be running. There is no fallback on the lamp itself, and a start missed during a restart is only made up for while the ramp would still be going.
- A light without color temperature only gets the brightness. For RGB lights or scenes, turn **Control the lights** off and use the `life_dashboard_wake_step` event.
- **Phone alarm** needs a sensor with the next alarm as a timestamp. The Android Companion app has one; the iPhone Companion app has no such sensor.
- The commands go to all lights at once, one per step. Lamps on a busy Zigbee or Wi-Fi network can lag a few seconds behind each other.
- One wake-up light per entry. For two people with their own times, add the integration twice, each with their own lights.

## Removing the integration

1. Remove the card from your dashboards, and any automation that uses the services or events.
2. Go to **Settings > Devices & services > Life Dashboard Wake** and delete every entry. That removes its device, its entities, and its stored exceptions and vacations.
3. In HACS, open **Life Dashboard Wake**, choose **Remove** and restart Home Assistant. The card goes with it.

## Part of Life Dashboard

Wake stands on its own: it needs no phone app and no other part of Life Dashboard. The rest of the family is below. More at [owen282000.com/life-dashboard](https://owen282000.com/life-dashboard/).

<p align="center">
  <b>Start here: the app on your phone</b><br>
  <a href="https://github.com/owen282000/life-dashboard-companion-app"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/android-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/android-dark.png" alt="Android app: Health Connect and screen time, on Google Play and F-Droid" width="198"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-companion-app-ios"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/ios-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/ios-dark.png" alt="iPhone app: Apple Health, on the App Store, or build it yourself" width="198"></picture></a>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/arrow-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/arrow-dark.png" alt="" width="20"></picture><br>
  <sub>sends your data to</sub>
</p>

<p align="center">
  <b>Where the data goes</b><br>
  <a href="https://github.com/owen282000/life-dashboard-stack"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/stack-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/stack-dark.png" alt="Grafana stack: Postgres and Grafana dashboards, with Docker Compose or Helm" width="168"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-ha"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/ha-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/ha-dark.png" alt="Home Assistant: the integration, with sensors and all your history, in the Marketplace (HACS)" width="168"></picture></a>
  <a href="https://owen282000.com/life-dashboard/health-connect-webhook/"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/own-server-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/own-server-dark.png" alt="Your own server: MQTT or any webhook, such as n8n or Node-RED, guide on owen282000.com" width="168"></picture></a>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/arrow-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/arrow-dark.png" alt="" width="20"></picture>
</p>

<p align="center">
  <b>Cards for your Home Assistant dashboard</b><br>
  <sub>They need Home Assistant; most work with any sensor, and the integration fills them with your history.</sub><br>
  <a href="https://github.com/owen282000/life-dashboard-sleep-card"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/sleep-card-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/sleep-card-dark.png" alt="Sleep card: one night, stage by stage" width="156"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-screen-time-card"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/screen-time-card-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/screen-time-card-dark.png" alt="Screen time cards: today, the week and the family" width="156"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-year-card"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/year-card-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/year-card-dark.png" alt="Year card: a year of any sensor, one square a day" width="156"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-activity-card"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/activity-card-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/activity-card-dark.png" alt="Activity card: daily goals, the week and your streak" width="156"></picture></a>
  <a href="https://github.com/owen282000/life-dashboard-before-bed-card"><picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/before-bed-card-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/before-bed-card-dark.png" alt="Before bed card: your phone in the last hour before sleep" width="156"></picture></a>
  <picture><source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/wake-here-light.png"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/family/wake-here-dark.png" alt="Wake, you're here: your lights as a wake-up light, with its own card" width="156"></picture>
</p>

## Privacy

The integration makes no requests of its own and has no telemetry or analytics. It reads the entities you chose and switches the lights you chose, and its settings, exceptions and vacations stay in Home Assistant's own storage, so your regular backups include them.

<!-- life-dashboard:built -->
## How this is built

Life Dashboard is a one-person project, and [Claude Code](https://claude.com/claude-code) writes a large part of the code. I decide what gets built, read every change before it is merged, and test it on my own phones and Home Assistant before a release. Automated checks run on every pull request, and the [AI policy](https://github.com/owen282000/life-dashboard-companion-app/blob/main/AI_POLICY.md) explains what the AI does and what I check.
<!-- /life-dashboard:built -->

## Help and contributing

Questions go to [Discussions](https://github.com/owen282000/life-dashboard-wake/discussions), bugs to [issues](https://github.com/owen282000/life-dashboard-wake/issues/new/choose). The integration is Python and the card one JavaScript file; [CONTRIBUTING.md](https://github.com/owen282000/life-dashboard-wake/blob/main/CONTRIBUTING.md) has the developer setup and the tests. Pull requests are welcome. Security problems go through a [private advisory](https://github.com/owen282000/life-dashboard-wake/security/advisories/new).

- [Changelog](https://github.com/owen282000/life-dashboard-wake/blob/main/CHANGELOG.md)

## Support the project

Stars, shares and good bug reports all help. If you want to chip in for the evenings that go into it, there's [Ko-fi](https://ko-fi.com/owen282000). The integration stays free and open source (MIT) either way.

MIT licensed. See [LICENSE](https://github.com/owen282000/life-dashboard-wake/blob/main/LICENSE).

<!-- life-dashboard:footer -->
<p align="center">
  <sub>Made by <a href="https://github.com/owen282000">Owen Vogelaar</a> for the self-hosting and quantified self crowd.</sub>
</p>
<!-- /life-dashboard:footer -->
