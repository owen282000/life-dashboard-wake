<p align="center">
  <img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-icon.png" alt="Life Dashboard Wake icon" width="128" height="128">
</p>

<h1 align="center">Life Dashboard Wake</h1>

<p align="center">
  <b>A wake-up light for Home Assistant: your lights come on slowly at your wake time, from warm and dim to bright.</b><br>
  A time per weekday, changes for a single date, vacations, snooze and a card with your week. No account, no cloud, no YAML.
</p>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=owen282000&repository=life-dashboard-wake&category=integration"><img src="https://img.shields.io/badge/HACS-Custom-41BDF5" alt="HACS custom repository"></a>
  <a href="https://github.com/owen282000/life-dashboard-wake/releases/latest"><img src="https://img.shields.io/github/v/release/owen282000/life-dashboard-wake?label=Release&color=30b77e" alt="Latest release"></a>
  <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home%20Assistant-2026.3%2B-41BDF5" alt="Home Assistant 2026.3 or newer"></a>
  <a href="https://github.com/owen282000/life-dashboard-wake/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://github.com/owen282000/life-dashboard-wake#install"><b>Install</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/owen282000/life-dashboard-wake#configure">Configure</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/owen282000/life-dashboard-wake/blob/main/docs/automations.md">Automations</a>
  &nbsp;·&nbsp;
  <a href="https://owen282000.com/life-dashboard/">Website</a>
</p>

<!-- life-dashboard:nav -->
<p align="center">
  <sub>Life Dashboard: <a href="https://github.com/owen282000/life-dashboard-companion-app">Android app</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-companion-app-ios">iPhone app</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-ha">Home Assistant integration</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-stack">Grafana stack</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-sleep-card">Sleep card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-screen-time-card">Screen time cards</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-year-card">Year card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-activity-card">Activity card</a> &nbsp;·&nbsp; <a href="https://github.com/owen282000/life-dashboard-before-bed-card">Before bed card</a> &nbsp;·&nbsp; <b>Wake</b></sub>
</p>
<!-- /life-dashboard:nav -->

<p align="center">
  <picture>
    <source media="(max-width: 600px) and (prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-hero-phone-light.png">
    <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-hero-phone.png">
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-hero-light.png">
    <img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/readme-hero.png" alt="On the left a dashboard with the small Wake card between the tiles of a bedroom: 05:15 tomorrow, two hours earlier, lights on in 7h 35m, a Skip button and the week with Friday moved, Saturday skipped, Sunday off and a vacation from Wednesday. On the right the schedule it opens: the coming week as a timeline per day, with the main switch at the top" width="900">
  </picture>
  <br><sub>Sample data. Each block is the light of one morning, first brightening and then staying on. Tap a day to change every Friday or only this one.</sub>
</p>

Pick your lights and a time per weekday. At that time the lights come on at 5% and 2200 K, the warm orange of a candle, and build up to 70% at 3000 K over eight minutes, the way the sun comes up. They go off by themselves 40 minutes later, warm again for the next time you switch them on.

It is a custom integration with its own card. Everything runs inside Home Assistant, and it needs nothing else from Life Dashboard: no phone app and no other integration.

## What you get

- **A time per weekday.** Each day on or off by itself, set on the card or through the time and switch entities you can use anywhere.
- **The next wake-up at a glance.** A small card with the time, how long until the light, the week and one button to skip the next morning. A tap opens the full schedule: the light of each morning on a timeline, 7 or 14 days at once, up to 31 days ahead.
- **Changes for a single date.** Another time, an hour earlier or no wake-up on one date or a run of dates, a single wake-up on a day that is off, quick times of your own, and as many vacations as you like.
- **Your own ramp.** Steps of brightness and color temperature, or an even curve between two ends. It starts at the wake time, or early enough to be done by then.
- **Snooze and stop.** From the card, a remote by the bed, or by switching one of the lights off.
- **Only when it makes sense.** Tied to a person, a zone or a bed sensor if you want, held back by a day off in your calendar, a guest mode or a light that is already on, and following your phone's alarm if you like.
- **A test before the first real morning.** Test mode runs everything but leaves the lights off, so you can check the times or run it next to what you use now.
- **Events for everything else.** Coffee, music, blinds or a heater on the moment the light starts, or your own lights driven step by step.
- **Your language and theme.** The card in English, Arabic, Chinese, Dutch, French, German, Hindi, Italian, Japanese, Portuguese and Spanish, with your time format and the colors of your theme in light and dark.

## Install

### What you need

- **Home Assistant 2026.3 or newer.** From 2026.11 the Marketplace is built in; older versions need [HACS](https://hacs.xyz/docs/use/).
- **One or more lights that can dim.** Color temperature makes the sunrise: a light without it only gets the brightness.

### Through the Home Assistant Marketplace

Wake is not in the Marketplace's own list yet, so you add it as a custom repository first.

1. In **Settings > Marketplace** (HACS before Home Assistant 2026.11), open the three dots at the top right and choose **Custom repositories**.
2. Add `https://github.com/owen282000/life-dashboard-wake` with the type **Integration**.
3. Search for **Life Dashboard Wake**, download it and restart Home Assistant.

The button opens the repository in your Home Assistant and offers to add it:

[![Open your Home Assistant instance and open this repository in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=owen282000&repository=life-dashboard-wake&category=integration)

### By hand

Download `life_dashboard_wake.zip` from the [latest release](https://github.com/owen282000/life-dashboard-wake/releases/latest), unpack it into `custom_components/life_dashboard_wake` in your Home Assistant configuration folder, and restart Home Assistant.

### Add a wake-up light

Go to **Settings > Devices & services > Add integration** and choose **Life Dashboard Wake**. It asks for a name, the lights, and optionally who has to be home. A new wake-up light is on right away, at 07:00 from Monday to Friday.

Add the integration again for a second wake-up light, in another room or for someone else. [Settings](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/settings.md#adding-a-wake-up-light) has the details.

### Is it working?

You should now see a device with a main switch, a time and a switch per weekday, and three sensors. With the name "Wake", `sensor.wake_next` shows the next wake moment.

To see the lights without waiting for the morning, press **Start now** on the card and tap again to confirm, or call `life_dashboard_wake.start` in **Developer tools > Actions**. **Turn off** on the card ends it.

If something is off:

- **"Custom element doesn't exist: life-dashboard-wake-card"**: refresh the browser after the restart.
- **The lights stay off**: **Test mode** is on, or **Send the lights their steps** is off. Otherwise the [troubleshooting page](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/troubleshooting.md#why-does-a-lamp-not-react) goes through the lamp.
- **The card says the alarm is not reachable**: the integration did not load. Look under **Settings > Devices & services** for an error.

## Configure

### The card

The card comes with the integration and loads by itself, so there is nothing to add under resources. Open a dashboard, choose **Edit dashboard** and **Add card**, search for **Wake** and pick **Life Dashboard Wake**. The visual editor has every option. Or in YAML:

```yaml
type: custom:life-dashboard-wake-card
device_id: 0123456789abcdef0123456789abcdef
title: Bedroom
display: summary
days: 14
presets:
  - name: Early
    time: "06:00"
  - name: Weekend
    time: "09:00"
```

| Option | Required | Description |
| --- | --- | --- |
| `type` | yes | `custom:life-dashboard-wake-card` |
| `device_id` | no | The wake-up light to show. With only one, the card finds it by itself |
| `entity` | no | Instead of `device_id`: one of its sensors, such as `sensor.wake_status` |
| `title` | no | The name in the schedule, the device's name by default. A title of your own also shows on the small card |
| `display` | no | `summary` (default): the next wake-up, one button and the week, two rows high. `tile`: one line. `full`: the whole schedule on the dashboard |
| `days` | no | `7` or `14` days at once in the schedule, 7 by default, with buttons to page through the weeks |
| `presets` | no | Up to six quick times in the panel of a day, each a `name` and a `time` |
| `controls` | no | `snooze_only` shows only Snooze and Turn off while the light comes on: no switch, no panel and no way to start it. For a child's room, or a tablet by the bed |

The small card and the tile open the schedule in the dialog of Home Assistant: a sheet from below on a phone, a dialog on a computer. The back button closes it. Leave the height under **Layout** on automatic, as the card grows with large text and a tile grows while the light comes on. `compact` from 0.2.0 is gone, the week of the small card took its place.

**Skip** on the small card skips the next wake-up after a second tap, **Bring back** undoes it with one. In the schedule, tap a day to open its panel. **Every Friday** changes the weekday, **Only Friday 4 December** changes that one date: another time, a shift, a quick time or Skip. **Vacation** at the bottom sets a period with no wake-up. **Settings** next to it holds every setting of the wake-up light, the same as under Configure and in the same groups; an administrator changes them there, anyone else reads them. [The card](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/card.md) goes through all of it.

Language, time format and time zone follow your Home Assistant profile.

### The wake-up light

These are under **Settings** in the schedule, and under **Configure** on the integration:

- **How the light builds up**: steps or a curve, and whether it begins at the wake time or is done by then.
- **When it does not go**: who has to be home, entities that hold it back, and a light that is already on.
- **Phone and calendar**: follow your phone's alarm, or skip days with an appointment.
- **The lights**: the fade, when they go off, the warm end state, and whether switching one off stops the wake-up.
- **Snooze**: how long, and how the lights come back.
- **Test mode**: everything runs, the lights stay off.

[Settings](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/settings.md) has every option with its default, and what kelvin means for your lights.

## Automations

The wake-up light fires an event when the ramp starts, at each step, on a snooze, when it stops or finishes, and when a morning is skipped. `sensor.wake_today` holds today's wake moment, so a time trigger with an offset runs half an hour before, on every day that has a wake-up.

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
```

[Automations](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/automations.md) has more, such as a remote by the bed and your own color lights on the steps. [Entities, actions and events](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/entities-and-services.md) lists every attribute, the actions with what they answer, and every event.

## Coming from a YAML script or the sbyx blueprint

Helpers, a script with a delay per step and a trigger every minute, or the [wake-up light alarm blueprint by sbyx](https://gist.github.com/sbyx/96c43b13b90ae1c35b872313ba1d2d2d): each part has a place here. [Moving over](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/migrating.md) maps them one by one, and runs both side by side in test mode first, so you never wake up in the dark.

## Part of Life Dashboard

Wake stands on its own: it needs no phone app and no other part of Life Dashboard. The rest of Life Dashboard brings your sleep, steps and screen time from your phone into Home Assistant, with the Life Dashboard app. It is listed on Google Play and the App Store as Health Data for Home Assistant. More at [owen282000.com/life-dashboard](https://owen282000.com/life-dashboard/).

<a href="https://play.google.com/store/apps/details?id=com.owen282000.lifedashboard&referrer=utm_source%3Dgh-wake-readme%26utm_medium%3Dreadme"><img src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" alt="Get it on Google Play" height="60" align="middle"></a> <a href="https://apps.apple.com/app/apple-store/id6824075761?pt=128699800&ct=gh-wake-readme&mt=8"><img src="https://raw.githubusercontent.com/owen282000/life-dashboard-wake/main/docs/badges/app-store.png" alt="Download on the App Store" height="40" align="middle"></a>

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

The integration makes no requests of its own and has no telemetry or analytics. It reads the entities you chose and switches the lights you chose, and its settings, exceptions and vacations stay in Home Assistant's own storage, so your regular backups include them. The card only talks to your own Home Assistant.

<!-- life-dashboard:built -->
## How this is built

Life Dashboard is a one-person project, and [Claude Code](https://claude.com/claude-code) writes a large part of the code. I decide what gets built, read every change before it is merged, and test it on my own phones and Home Assistant before a release. Automated checks run on every pull request, and the [AI policy](https://github.com/owen282000/life-dashboard-companion-app/blob/main/AI_POLICY.md) explains what the AI does and what I check.
<!-- /life-dashboard:built -->

## Documentation

- [Settings](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/settings.md): everything under Configure, test mode, driving the lights yourself and removing it
- [The card](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/card.md): the small card, the schedule, the panel of a day, vacations and the child's card
- [Entities, actions and events](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/entities-and-services.md): every attribute, the actions with their answers, and the events
- [Automations](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/automations.md): examples to copy
- [Moving over](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/migrating.md) from a YAML script or the sbyx blueprint
- [Troubleshooting](https://github.com/owen282000/life-dashboard-wake/blob/main/docs/troubleshooting.md): a lamp that does not react, a morning that did not go, how it plans and known limitations
- [Changelog](https://github.com/owen282000/life-dashboard-wake/blob/main/CHANGELOG.md)

## Help and contributing

Questions go to [Discussions](https://github.com/owen282000/life-dashboard-wake/discussions), bugs to [issues](https://github.com/owen282000/life-dashboard-wake/issues/new/choose). No GitHub account? Use the [feedback board](https://owen282000.com/life-dashboard/feedback/), which needs no account. Everything on it is public, so leave out logs and anything about your home.

Pull requests are welcome. The integration is Python and the card one JavaScript file with no build step; [CONTRIBUTING.md](https://github.com/owen282000/life-dashboard-wake/blob/main/CONTRIBUTING.md) has the developer setup and the tests. Security problems go through a [private advisory](https://github.com/owen282000/life-dashboard-wake/security/advisories/new).

## Support the project

Stars, shares and good bug reports all help. If you want to chip in for the evenings that go into it, there's [Ko-fi](https://ko-fi.com/owen282000). The integration stays free and open source (MIT) either way.

MIT licensed. See [LICENSE](https://github.com/owen282000/life-dashboard-wake/blob/main/LICENSE).

<!-- life-dashboard:footer -->
<p align="center">
  <sub>Made by <a href="https://github.com/owen282000">Owen Vogelaar</a> for the self-hosting and quantified self crowd.</sub><br>
  <sub>Google Play and the Google Play logo are trademarks of Google LLC.</sub><br>
  <sub>Apple, the Apple logo and App Store are trademarks of Apple Inc.</sub>
</p>
<!-- /life-dashboard:footer -->
