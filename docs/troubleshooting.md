# Troubleshooting

The logbook shows what the wake-up light did and why, and `sensor.<name>_status` and `sensor.<name>_today` show what it is doing now. The questions below cover what comes up most.

- [Why does a lamp not react?](#why-does-a-lamp-not-react)
- [Why did the wake-up not go off?](#why-did-the-wake-up-not-go-off)
- [Why did the light go on and off at once?](#why-did-the-light-go-on-and-off-at-once)
- [Why does the card say the alarm is not reachable?](#why-does-the-card-say-the-alarm-is-not-reachable)
- [How does trial mode behave?](#how-does-trial-mode-behave)
- [How it plans](#how-it-plans)
- [Known limitations](#known-limitations)
- [How do I report a bug?](#how-do-i-report-a-bug)

## Why does a lamp not react?

- Is **Trial mode** on, or **Send the lights their steps** off? Then the integration leaves the lights alone on purpose.
- Look at `unavailable_lights` on `sensor.<name>_status`, or on the card, which names the lamp. A lamp listed there is unavailable or gone in Home Assistant right now, so it can't follow the ramp.
- Try the lamp in **Developer tools > Actions** with `light.turn_on`, `brightness_pct: 5` and `color_temp_kelvin: 2200`. If that does nothing either, the lamp or its integration is the problem. Some lamps don't turn on at a very low brightness: start the ramp a little higher.
- A lamp that jumps instead of fading ignores the transition. That is up to the lamp; a curve with a short time between steps looks smoother on it.
- A lamp that is in two wake-up lights follows the one that started first.

## Why did the wake-up not go off?

- Check the main switch, the switch of that weekday, and `source` on `sensor.<name>_today`: `vacation`, `calendar`, `away`, `off` or `exception` explain a day without a wake-up.
- The logbook shows `life_dashboard_wake_skipped` with the reason when presence, **Not when**, a light that was already on or the calendar held it back. An unavailable presence entity counts as there.
- With **Follow the alarm of a phone** set, the light follows the phone's alarm on that date. A phone that lost its alarm, or whose sensor stopped updating, moves the wake-up.
- Home Assistant was restarting at the start time. A missed start is made up for only while the ramp would still be going.

## Why did the light go on and off at once?

An automation that switches the lights off, such as an "all lights off" at night, counts as you switching a light off and stops the wake-up. Turn off **Switching a light off stops the wake-up**, or keep that automation away from the morning.

## Why does the card say the alarm is not reachable?

The card gets no answer from the main switch or the sensors: they are unavailable. That happens while Home Assistant starts, and when the integration failed to load. Look under **Settings > Devices & services > Life Dashboard Wake** for an error, and in **Settings > System > Logs**.

## How does trial mode behave?

While it is on the lights stay off, the card and the sensors behave as on a real morning, and every event has `dry_run: true`. Automations that should only run on a real morning need the `not trigger.event.data.dry_run` condition from [Automations](automations.md). Turn it off under **Configure** when you are done comparing.

## How it plans

- One timer on the next start, worked out again at every change and at midnight, in Home Assistant's time zone.
- When the clocks go forward, a wake time that does not exist moves to the first moment that does. When they go back, a wake time that comes twice goes once.
- After a restart during a wake-up it carries on at the step it should be on. A start that was missed while Home Assistant was down is made up for only while the ramp would still be going.
- The integration's own light commands carry their own context, so a light that goes off by any other hand counts as you switching it off.

## Known limitations

- Home Assistant has to be running. There is no fallback on the lamp itself, and a start missed during a restart is only made up for while the ramp would still be going.
- A light without color temperature only gets the brightness. For color lights or scenes, switch **Send the lights their steps** off and use the `life_dashboard_wake_step` event.
- **Follow the alarm of a phone** needs a sensor with the next alarm as a timestamp. The Android Companion app has one; the iPhone Companion app has no such sensor.
- The commands go to all lights at once, one per step. Lamps on a busy Zigbee or Wi-Fi network can lag a few seconds behind each other.
- One wake-up light per entry. For two people with their own times, add the integration twice, each with their own lights.

## How do I report a bug?

**Download diagnostics** from the three dots on the integration gives a file with the settings, the schedule and what the wake-up light was doing. Attach it to an [issue](https://github.com/owen282000/life-dashboard-wake/issues/new/choose).

For more detail, turn on debug logging under the three dots, or in `configuration.yaml`:

```yaml
logger:
  logs:
    custom_components.life_dashboard_wake: debug
```
