# Coming from a YAML script or the sbyx blueprint

If you built your wake-up light from helpers, a script and an automation, or with the [wake-up light alarm blueprint by sbyx](https://gist.github.com/sbyx/96c43b13b90ae1c35b872313ba1d2d2d), this page shows where each part goes, and how to move over without a morning in the dark.

## How the parts map

| Before | Here |
| --- | --- |
| An `input_boolean` as the main switch | `switch.<name>` |
| An `input_datetime` per weekday, or the blueprint's one manual time for every day | `time.<name>_<day>` and `switch.<name>_<day>`. A day is on or off, so 00:00 is simply midnight |
| The blueprint's alarm timestamp sensor, such as the phone's next alarm | **Follow the alarm of a phone** under Configure, with the schedule for days without one |
| A `time_pattern` trigger every minute that compares the time, and the `date_time_iso` sensor the blueprint needs | Nothing; the integration sets one timer on the next start |
| A condition on a person being home, or the blueprint's check entity, such as a workday sensor | **Only when present**, which takes persons and binary sensors, or **Not when** |
| A script with a `light.turn_on` per step and delays in between | The steps under **Configure** |
| The blueprint's sunrise duration, which ends at the alarm time | A **Curve** of that duration, with **When it begins** set to **Done at the wake time** |
| The blueprint's brightness from 1 to 255 and its color temperature in mireds | The curve's brightness in percent (254 is 100%) and color temperature in kelvin. Kelvin is 1,000,000 divided by the mireds: 500 mireds is 2000 K, 250 mireds is 4000 K |
| The blueprint's actions before and after the sunrise | Automations on `life_dashboard_wake_started`, and on `life_dashboard_wake_step` with `progress: 1` for the last step |
| A delay and a `light.turn_off` at the end | **Lights off after**, with the end state |
| An `input_boolean` that says the script is running | `sensor.<name>_status` |
| An automation that stops the script when a light goes off, or the blueprint keeping a light off that you switched off | **Switching a light off stops the wake-up** |
| A button or remote that stops the script | An automation that calls `life_dashboard_wake.stop`, see [a remote by the bed](automations.md#a-remote-by-the-bed) |
| A template that reads today's wake time | `sensor.<name>_today` |

## Moving over

1. Add the integration with the same times and turn **Trial mode** on. It plans, runs and fires its events, and leaves the lights alone.
2. Let both run for a few days and compare: does `sensor.<name>_status` go to `ramping` at the moment your script starts?
3. Turn trial mode off and disable your automation or blueprint.
4. Point your remote and anything that read your helpers at the actions and the sensors.
5. Remove the helpers and the script once it has run well for a while.
