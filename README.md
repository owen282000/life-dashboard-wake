# Life Dashboard Wake

A wake-up light for Home Assistant: your lights come on slowly at your wake time, from warm and dim to bright, with a time per day, one-off changes, holidays, snooze and a card with your week.

It is a custom integration with its own card. Everything runs inside Home Assistant: no account, no cloud, no YAML.

- **A time per weekday**, and each day on or off by itself.
- **One-off changes.** Another time, two hours earlier or no wake-up for a single date, and a vacation from date to date.
- **Your own ramp.** A list of steps, each a brightness and a color temperature, or an even curve between two ends. It starts at the wake time, or early enough to be done by then.
- **Snooze and stop.** Switching one of the lights off stops the wake-up, and so does a service call from a button next to your bed.
- **Only when you are there.** Optionally tied to a person, a zone or a bed sensor.
- **Events** to hang music, blinds or coffee on.

## Install

You need Home Assistant 2026.2 or newer and [HACS](https://hacs.xyz/docs/use/).

1. In HACS, open the three dots at the top right and choose **Custom repositories**.
2. Add `https://github.com/owen282000/life-dashboard-wake` with the type **Integration**.
3. Find **Life Dashboard Wake** in HACS, download it and restart Home Assistant.
4. Go to **Settings > Devices & services > Add integration** and choose **Life Dashboard Wake**.

## Set up

Adding the integration asks three things:

- **Name.** The entities take their names from it; "Wake" gives `switch.wake`.
- **Lights.** One or more lights. A light without color temperature only gets a brightness, and a color temperature is kept within what each light can do.
- **Only when present.** Optionally one or more persons, device trackers, zones or binary sensors, and whether anyone or all of them have to be there. It is checked at the moment the ramp starts. Something that is unavailable counts as there.

A new wake-up light is on, set to 07:00 on every day, with Monday to Friday on.

Add the integration again for a second wake-up light, in another room.

Everything else is under **Configure**, with these defaults:

| Option | Default |
| --- | --- |
| Ramp | Steps: 5% at 2200 K, 15% at 2200 K, 30% at 2500 K, 50% at 2800 K, 70% at 3000 K, two minutes apart. Or a curve from one brightness and color temperature to another, over 8 minutes with a step every 30 seconds |
| Fade per step | 10 seconds |
| When the ramp begins | At the wake time. Or done at the wake time: the last step is sent then |
| Lights off after | 40 minutes after the last step. 0 leaves them on |
| End state | 2200 K at 40% just before the lights go off, so they come on warm the next time. Can be turned off |
| Switching a light off stops the wake-up | On |
| Snooze | 9 minutes, then the ramp again in half the time. Or straight back to where the lights were |
| Trial mode | Off. When on, everything runs but the lights are left alone |

## Card

The card ships with the integration and loads by itself; there is nothing to add under resources. Its type is `custom:life-dashboard-wake-card`.

## Entities

Each wake-up light is one device. With the name "Wake":

| Entity | What it is |
| --- | --- |
| `switch.wake` | The master switch. Off means no wake-up on any day |
| `time.wake_monday` to `time.wake_sunday` | The wake time of each weekday |
| `switch.wake_monday` to `switch.wake_sunday` | Each weekday on or off |
| `sensor.wake_next` | The next wake moment, with one-off changes and the vacation counted in |
| `sensor.wake_today` | Today's wake moment, also after it has passed. Unknown when there is no wake-up today |
| `sensor.wake_status` | `off`, `scheduled`, `ramping`, `snoozed`, `holding` or `vacation` |

The entity ids are in English whatever language Home Assistant runs in; the names follow your language.

Attributes:

- `sensor.wake_next`: `ramp_start`, `reason` (`schedule` or `shifted`), `shift_minutes`, `presence_ok`, `exceptions` (a list, each with a `date` and one of `time`, `shift_minutes` and `skip`), `vacation` (`start` and `end`), and how the light comes on: `ramp_minutes`, `ramp_lead_minutes` (how long before the wake time the ramp starts), `hold_minutes` (0 when the lights stay on) and `ramp_steps`.
- `sensor.wake_today`: `ramp_start`, `reason`, `shift_minutes`, `source` (`schedule`, `shifted`, `skipped`, `vacation` or `off`) and `presence_ok`.
- `sensor.wake_status`: `step`, `step_count`, `brightness`, `kelvin`, `ramp_start`, `ramp_end`, `ends_at` (when the lights go off, or when a snooze ends), `wake_time`, `reason` and `dry_run`.

The sensors show the schedule whether you are home or not; `presence_ok` says whether the wake-up would go right now.

## Services

With one wake-up light a service needs no target. With more than one, pass its device or one of its entities as the target, or its config entry as `config_entry`.

| Service | What it does |
| --- | --- |
| `life_dashboard_wake.start` | Starts the wake-up now, whatever the schedule, presence and the master switch say |
| `life_dashboard_wake.stop` | Ends a wake-up that is going: the lights get their end state and go off. Does nothing otherwise |
| `life_dashboard_wake.snooze` | Lights off, and back after the snooze. `minutes` overrides the duration from Configure |
| `life_dashboard_wake.set_exception` | Makes one `date` different: a `time`, `shift_minutes` (`-120` is two hours earlier) or `skip: true` |
| `life_dashboard_wake.clear_exception` | Puts one `date` back on the schedule |
| `life_dashboard_wake.set_vacation` | No wake-up from `start` up to and including `end` |
| `life_dashboard_wake.clear_vacation` | Ends the vacation |

```yaml
action: life_dashboard_wake.set_exception
data:
  date: "2026-12-24"
  shift_minutes: -120
```

A `time` also works on a day that is switched off. A shift stays within its own date. A vacation goes before exceptions in that period. Exceptions and a vacation that have passed are removed by themselves.

## Events

| Event | When |
| --- | --- |
| `life_dashboard_wake_started` | The ramp begins |
| `life_dashboard_wake_snoozed` | A snooze begins; `until` is when the lights come back |
| `life_dashboard_wake_stopped` | Someone ended the wake-up. `reason` is `service`, `light_off`, or `options` when saving the options ended it |
| `life_dashboard_wake_finished` | The wake-up ran to its end. `reason` is `auto_off`, or `ramp_done` when the lights stay on |

Every event carries `config_entry_id`, `device_id`, `name`, `reason`, `wake_time` and `dry_run`. The `reason` of `started` is `schedule`, `shifted` or `service`.

```yaml
triggers:
  - trigger: event
    event_type: life_dashboard_wake_started
actions:
  - action: media_player.play_media
    target:
      entity_id: media_player.bedroom
    data:
      media_content_id: media-source://radio_browser/your-station
      media_content_type: music
```

## How it plans

- One timer on the next start, worked out again at every change and at midnight, in Home Assistant's time zone.
- When the clocks go forward, a wake time that does not exist moves to the first moment that does. When they go back, a wake time that comes twice goes once.
- After a restart during a wake-up it carries on at the step it should be on. A start that was missed while Home Assistant was down is made up for only while the ramp would still be going.
- The integration's own light commands carry their own context, so a light that goes off by any other hand counts as you switching it off.

## Coming from a YAML wake-up script

If you built your wake-up light from helpers, a script and an automation, this is how the parts map:

| In YAML | Here |
| --- | --- |
| An `input_boolean` as the main switch | `switch.<name>` |
| An `input_datetime` per weekday | `time.<name>_<day>` and `switch.<name>_<day>`. A day is on or off, so 00:00 is simply midnight |
| A `time_pattern` trigger every minute that compares the time | Nothing; the integration sets one timer on the next start |
| A condition on a person being home | **Only when present** |
| A script with a `light.turn_on` per step and delays in between | The steps under **Configure** |
| A delay and a `light.turn_off` at the end | **Lights off after**, with the end state |
| An `input_boolean` that says the script is running | `sensor.<name>_status` |
| An automation that stops the script when a light goes off | **Switching a light off stops the wake-up** |
| A button or remote that stops the script | An automation that calls `life_dashboard_wake.stop`. It does nothing when no wake-up is going |
| A template that reads today's wake time | `sensor.<name>_today` |

To move over without a morning in the dark:

1. Add the integration with the same times and turn **Trial mode** on. It plans, runs and fires its events, and leaves the lights alone.
2. Let both run for a few days and compare: does `sensor.<name>_status` go to `ramping` at the moment your script starts?
3. Turn trial mode off and disable your automation.
4. Point your remote and anything that read your helpers at the service and the sensors.
5. Remove the helpers and the script once it has run well for a while.

## License

[MIT](LICENSE)
