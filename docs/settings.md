# Settings

Everything you can set on a wake-up light, from adding it to removing it. The times and the days are not here: you change those on the card, or on the device page with the time and switch entities.

- [Adding a wake-up light](#adding-a-wake-up-light)
- [Configure](#configure)
  - [How the light builds up](#how-the-light-builds-up)
  - [Color temperature](#color-temperature)
  - [Sunrise colors](#sunrise-colors)
  - [When it does not go](#when-it-does-not-go)
  - [Phone and calendar](#phone-and-calendar)
  - [The lights](#the-lights)
  - [Snooze](#snooze)
  - [Notification on the phone](#notification-on-the-phone)
  - [Test mode](#test-mode)
  - [Driving the lights yourself](#driving-the-lights-yourself)
- [Name and lights](#name-and-lights)
- [More than one wake-up light](#more-than-one-wake-up-light)
- [Removing it](#removing-it)

## Adding a wake-up light

Go to **Settings > Devices & services > Add integration** and choose **Life Dashboard Wake**. It asks three things:

- **Name.** The entities take their names from it: "Bedroom" gives `switch.bedroom` and `sensor.bedroom_next`. A second wake-up light can't have the same name, also not one that only differs in capitals, spaces or accents.
- **Lights.** One or more lights. A light without color temperature only gets the brightness.
- **Only when present.** Optionally one or more persons, device trackers, zones or binary sensors, such as a bed sensor. With more than one, the next step asks whether anyone or all of them have to be there. Leave it empty to always go.

A new wake-up light is on right away, at 07:00 from Monday to Friday. Saturday and Sunday are off, also at 07:00.

## Configure

Everything except the name is under **Configure** on the integration. The lights, how they build up, when they go off, the end state and the snooze can also be set on the card, by an administrator: see [The card](card.md#settings-on-the-card). Both change the same settings, and so do the actions `life_dashboard_wake.get_settings` and `life_dashboard_wake.configure` in [Entities, actions and events](entities-and-services.md#the-settings). The first page has the lights, how they build up, when that begins, and test mode. The rest is folded away in five sections and works as it is for most people. The steps or the curve are on the next page.

### How the light builds up

There are two kinds of ramp:

- **Steps.** A list you fill in yourself, each step a brightness in percent and a color temperature in kelvin, with a fixed **Time between steps** in minutes. The default is five steps two minutes apart: 5% and 15% at 2200 K, then 30% at 2500 K, 50% at 2800 K and 70% at 3000 K. With a wake time of 07:00 the lights come on at 5% at 07:00, are at 30% at 07:04 and reach 70% at 07:08.
- **Curve.** From a start brightness and color temperature to an end, evenly, over a **Duration** you choose. The default goes from 5% at 2200 K to 70% at 3000 K over 8 minutes, with a new value every 30 seconds. A shorter **Time between steps** is smoother and sends more commands to your lights.

**When it begins** is either **At the wake time**, so the lights start at their dimmest then, or **Done at the wake time**, so the ramp starts earlier and the lights are at their brightest by then. With the default steps and a wake time of 07:00, done at the wake time starts at 06:52.

### Color temperature

Color temperature is in kelvin: the lower, the warmer. 2200 K is the orange of a sunrise or a candle, 2700 K a regular warm bulb, 4000 K neutral white and 6500 K daylight. Starting low and ending around 3000 K feels like the sun coming up, not like a light being switched on.

Each light stays within what it can do: a bulb that goes down to 2700 K gets 2700 K for a step at 2200 K. A light without color temperature only gets the brightness.

### Sunrise colors

**Sunrise colors** under **The lights** is off by default. Switch it on and lights that can show a color (hs, xy or rgb) go from deep red by way of orange to warm white over the first half of the steps, and follow the color temperature of the steps after that. Lights with only color temperature or only brightness get the steps as before.

With the default five steps:

| Step | Brightness | A color light gets | Other lights get |
| --- | --- | --- | --- |
| 1 | 5% | Deep red | 2200 K |
| 2 | 15% | Orange | 2200 K |
| 3 | 30% | Warm white | 2500 K |
| 4 | 50% | 2800 K | 2800 K |
| 5 | 70% | 3000 K | 3000 K |

The brightness and the color go out in one command, so a light does not flash its last color first. A sunrise always starts dim: in the colored half the brightness is at most 5% at the first step, rising evenly to 100% at the end of that half, and never more than the step asks for. Steps that start at 60% begin at 5% red. A ramp of one step has no sunrise.

### When it does not go

Leave all of this empty to wake up on every day the schedule says. Each of these is checked at the moment the ramp would start, and a morning it holds back fires `life_dashboard_wake_skipped` with the reason in brackets.

| Setting | Default | What it does |
| --- | --- | --- |
| Only when present | Empty | Persons, device trackers, zones or binary sensors that have to be home or on (`away`). Something that is unavailable counts as there |
| Who has to be there | Anyone of them | With more than one: anyone of them, or all of them |
| Not when | Empty | Entities that hold the wake-up back while they are on or home, such as an `input_boolean.day_off`, a guest mode or a person who works nights (`blocked`) |
| Not when a light is already on | Off | Don't start when one of the lights is already on: you are up already, or reading by it (`light_on`) |

The sensors show the schedule whether you are home or not. `presence_ok` on `sensor.<name>_next` says whether the wake-up would go right now.

### Phone and calendar

Where the wake time can come from besides the schedule.

| Setting | Default | What it does |
| --- | --- | --- |
| Follow the alarm of a phone | Empty | A sensor with the next alarm of your phone, such as the **Next alarm** sensor of the Android Companion app. On the date of that alarm the lights follow it; on other days the schedule counts |
| Skip days with an appointment | Empty | A calendar with days off or shifts. A day with a matching appointment gets no wake-up (`calendar`) |
| Word in the appointment | Empty | Only appointments with this word in their title count, such as "Off" or "Night". Leave it empty and every appointment that lasts all day counts, which suits a calendar of public holidays |

### The lights

What the lights do during and after the ramp.

| Setting | Default | What it does |
| --- | --- | --- |
| Sunrise colors | Off | Color lights go from deep red by way of orange to warm white in the first half, see [above](#sunrise-colors) |
| Fade per step | 10 seconds | How long a light takes to move to the next step, so the steps don't jump |
| Lights off after | 40 minutes | How long the lights stay on after the last step. 0 leaves them on |
| Set an end state before switching off | On, 2200 K at 40% | Just before the lights go off they get this color temperature and brightness, so they come on warm the next time you switch them on |
| Switching a light off stops the wake-up | On | Switch one of the lights off while the wake-up is going, and it ends and all of them go off |
| Send the lights their steps | On | Off: the integration sends no light commands and you drive the lights yourself, see [below](#driving-the-lights-yourself) |

### Snooze

What **Snooze** on the card or the snooze action does.

| Setting | Default | What it does |
| --- | --- | --- |
| Snooze length | 9 minutes | How long the lights stay off |
| After a snooze | Build up again in half the time | Or **Back to where the lights were**, straight away |

### Notification on the phone

| Setting | Default | What it does |
| --- | --- | --- |
| Send to | Empty | The notify services of the Home Assistant app, such as `notify.mobile_app_pixel_8`. While the lights come on, each of these phones gets a notification with Snooze, a longer snooze, Switch off and Skip the next one |

[Notifications on your phone](notifications.md) shows what it looks like on Android and on an iPhone.

### Test mode

Test mode runs everything, the timers, the status, the card and the events, but leaves the lights alone. Use it to see whether the times are right, or to run the integration next to what you use now and compare. The card marks the wake-up light with a chip at the top while it is on.

Every event carries `dry_run: true` in test mode, so an automation can tell a test from a real morning. [Automations](automations.md) has the condition for that.

### Driving the lights yourself

Switch **Send the lights their steps** off when you want to drive the lights yourself, such as color lights, a scene or blinds. The integration then sends no light commands, and plans, runs and fires every event as usual, including `life_dashboard_wake_step` with the brightness and color temperature of each step. Unlike trial mode, the events are real (`dry_run: false`). [Automations](automations.md#your-own-lights-on-the-steps) has an example.

## Name and lights

**Reconfigure** on the integration changes the name and the lights. A new name keeps the entity ids as they are, so your automations and the card keep working.

## More than one wake-up light

Add the integration again for a second wake-up light, in another room or for someone else with their own times. Each is a device of its own, with its own entities and its own settings.

Two wake-up lights can share a light. The one that starts first drives it, and the other leaves it alone until then.

With more than one, an action needs to know which one you mean: see [Entities, actions and events](entities-and-services.md#actions).

## Removing it

1. Remove the card from your dashboards, and any automation that uses the actions or events.
2. Go to **Settings > Devices & services > Life Dashboard Wake** and delete every entry. That removes its device, its entities, and its stored exceptions and vacations.
3. In the Marketplace (HACS before Home Assistant 2026.11), open **Life Dashboard Wake**, choose **Remove** and restart Home Assistant. The card goes with it.
