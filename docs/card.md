# The card

The card comes with the integration and loads by itself, so there is nothing to add under resources. The options are in the [README](../README.md#the-card). This page goes through what the card shows and what you can do on it.

- [The small card](#the-small-card)
- [The schedule](#the-schedule)
- [The panel of a day](#the-panel-of-a-day)
- [Vacations](#vacations)
- [Settings on the card](#settings-on-the-card)
- [While the light comes on](#while-the-light-comes-on)
- [When something is off](#when-something-is-off)
- [A card for a child's room](#a-card-for-a-childs-room)
- [A tile, or everything on the dashboard](#a-tile-or-everything-on-the-dashboard)
- [Language and layout](#language-and-layout)

## The small card

By default the card is two rows high. The largest text is the next wake time with its day, such as **05:15 tomorrow**, with a tag when that date differs from the schedule. Under it how long until the lights come on. The name is there when you gave the card a title, or when you have more than one wake-up light.

Then the week: seven days from today, each with its time. The next one has a warm field, a moved day a warm time, a skipped day is struck through, a day off is a dash and a vacation a blue band with a suitcase.

The button on the right does the most likely thing:

- **Skip** skips the next wake-up. It asks for a second tap first, so a stray thumb in the dark does nothing. The card then shows the wake-up after it and says which one was skipped.
- **Bring back** undoes that skip with one tap, and gives the date back whatever it had, such as an earlier time.
- **Turn on** when the wake-up light is off.

There is no on and off switch on the small card. Turning it off takes away every coming wake-up until someone remembers, so the switch sits in the schedule.

While the light comes on, the week makes way for a bar with how far it is, **Snooze** as the big button and **Turn off** as the small one. Turn off asks for a second tap. During a snooze only **Turn off for today** is left.

## The schedule

Tap the card to open the schedule. On a phone it is a sheet from below, on a computer a dialog, both the ones Home Assistant uses for its own details. Swipe it down, tap outside it, press Escape or use the back button to close it. Tap a day in the week and the schedule opens on that date.

At the top are the name, what the wake-up light is doing and its main switch. Under that, the next wake time and how long until the lights come on.

Then a row per day. Each row has a timeline of the morning with the light as a block: the darker part is the ramp, the lighter part the time the lights stay on after it. Today has a mark for now. On the right is the wake time, or what the day does instead:

- **A tag** for a day that differs from the schedule: how far it moved, such as `-2h`, **One-off** for a time on a day that is off, the name of a quick time, or **Phone** when the time comes from the phone's alarm.
- **Skipped** for a date you skipped, with a dashed outline where the light would have been. **Not home**, **Calendar**, **Held back** (an entity under **Not when**) and **Light on** (a light was already on) say why a day was skipped for you.
- **Off** for a weekday that is off.
- **A bar** across the timeline for a vacation, with its last day.

The arrows page by week, up to 31 days ahead. `days: 14` shows two weeks at once.

## The panel of a day

Tap a day to open its panel. It has two parts, so it is always clear what you change.

**Every Friday** is the weekday: its wake time and its switch. A change here counts for every Friday from now on.

**Only Friday 4 December** is that one date:

- **Quick times**, when you set `presets`: one tap sets that time for the date.
- **Wake time** for only this date. On a day that is off, a time here is a single wake-up.
- **-1h, -30m, +30m and +1h** move the date. A second tap adds up.
- **Skip** takes the date out. Tap it again to put it back.
- **Back to schedule** clears whatever you changed for the date.

Set the time back to the weekday's time and the date is simply back on the schedule. On a day in a vacation the panel offers **End vacation**, which asks for a second tap first.

## Vacations

**Vacation** at the bottom of the schedule opens the list of vacations: each a period from a first to a last day, both included, with no wake-up in between. Add one with **From** and **Through**. The form stays open for the next. **Remove** takes one period away and asks for a second tap first.

## Settings on the card

**Settings** at the bottom of the schedule, next to **Vacation**, opens the settings of the wake-up light. They belong to the wake-up light, not to the card: they are the same as under **Configure** on the integration, every card shows the same, and the wake-up light goes without any dashboard. They are in the groups of Configure, in its order, so you find a setting in the same place in both. **Lights and build-up** is open, the others are folded, with a line in their head that says how they are set, such as "Only when Owen is home" or "Off".

- **Lights and build-up**: the lights, with the picker of Home Assistant. How the light comes on: **Gentle** takes 15 minutes in six steps, **Standard** is the default of five steps two minutes apart, 8 minutes, and **Quick** takes those five steps in 4 minutes. **Custom** shows the steps as they are: how many, the minutes between them, and the brightness and color temperature at the start and the end, or a curve with its length. A changed number or end draws the steps again from one end to the other, starting slowly; only the minutes between them leave the steps as they are. Under it a bar in the colors of the steps says how long it takes. Then when it begins (at the wake time, or done by then), the fade per step, whether switching a light off stops the wake-up, sunrise colors, and **I drive the lights myself**.
- **When it does not go**: who has to be home (persons, trackers, zones or a sensor such as a bed sensor), with **Anyone** or **Everyone** once you chose two or more, **Not when** for entities that hold it back, and a light that is on already.
- **Phone and calendar**: the next alarm sensor of a phone, and a calendar with the word an appointment needs, which shows once a calendar is chosen.
- **After waking**: when the lights go off (0 leaves them on), and the end state before they do.
- **Snooze**: how long, and whether the lights build up again or go straight back.
- **Notification on your phone**: every phone with the Home Assistant app, by the name of the phone, to tick.
- **Test mode**: a switch that keeps the lights off while everything else runs. It is sent as soon as you switch it, without Save.

The pickers are those of Home Assistant, with the same filters as under Configure; the wake-up light's own entities are left out. Until Home Assistant has loaded its picker the card lists the entities to tick or choose.

**Save** sends only what changed, through the `configure` action, and says **Saved** or why it did not work. A value outside the limits of Configure is marked under its field and not sent. Saving while the light is on ends that wake-up, as saving Configure does, and the card says so before you save. A line under it links to the same settings under **Settings > Devices & services**.

Someone who is no administrator of Home Assistant can open **Settings** too, and reads the line of each group without changing anything.

The visual editor of the card has the same groups, under **The alarm** below the options of the card. There a change is saved as soon as it rests, without Save, since it is not part of the card.

![The settings in the schedule](../card/screenshots/settings-light.png)

## While the light comes on

While the light comes on, the card shows the step it is at and when the lights go off, with two buttons:

- **Snooze** switches the lights off and brings them back after the snooze. It is the big one and takes one tap.
- **Turn off** ends this wake-up: the lights get their end state and go off. Tomorrow goes as usual. It asks for a second tap first.

With sunrise colors on, the bar and the timeline go from deep red by way of orange to warm white, as the lights do.

The main switch at the top turns the wake-up light off for the coming days too, and the card says so while a wake-up is going.

**Start now** at the bottom of the schedule starts a wake-up straight away, also to try your settings. It asks for a second tap first, so a stray tap at night does nothing.

## When something is off

- **Test mode** puts a chip next to the name in the schedule, and says so on the small card. The card works as on a real morning and says the lights stay off.
- **Not reachable.** When Home Assistant gets no answer from the integration, the card says so instead of showing a schedule that may be wrong.
- **A lamp that does not respond** is named on the card, from `unavailable_lights` on the status sensor. The small card puts a dot on its icon.
- **Nobody home.** With **Only when present** set, the card says when the wake-up would not go right now.
- **Your own lights.** With **Send the lights their steps** off, the card talks about the wake-up running instead of the lights.

## A card for a child's room

`controls: snooze_only` leaves only **Snooze** and **Turn off** while the light is coming on. There is no Skip button, no main switch, no panel and no way to start it, so the week can be looked at and not changed. The schedule still opens, to read. It suits a child's room, or a tablet by the bed.

## A tile, or everything on the dashboard

`display: tile` is one line of 56px, the size of a tile of Home Assistant: the next wake-up and the button, without the week. While the light comes on it grows to two rows for Snooze and Turn off. At six columns wide the small card and the tile drop the button and the week, so two wake-up lights fit side by side with their time and name.

`display: full` puts the whole schedule on the dashboard, as the card was before 0.3.0. It suits a page of its own for the bedroom, or a tablet on the wall. `compact` from 0.2.0 is gone: the week of the small card took its place.

## Language and layout

The card follows your Home Assistant profile: its language, time format and time zone, and the colors of your theme in light and dark. It speaks English, Arabic, Chinese, Dutch, French, German, Hindi, Italian, Japanese, Portuguese and Spanish, and is laid out from right to left in Arabic. With large text on a phone the rows of the schedule stack, and the button of the small card gets a line of its own with the week in two lines, so nothing gets cut off. Every button is big enough to tap, and a screen reader hears each day in words.
