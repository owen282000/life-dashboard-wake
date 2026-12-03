# The card

The card comes with the integration and loads by itself, so there is nothing to add under resources. The options are in the [README](../README.md#the-card). This page goes through what the card shows and what you can do on it.

- [The week](#the-week)
- [The panel of a day](#the-panel-of-a-day)
- [Vacations](#vacations)
- [While the light comes on](#while-the-light-comes-on)
- [When something is off](#when-something-is-off)
- [A card for a child's room](#a-card-for-a-childs-room)
- [The compact card](#the-compact-card)
- [Language and layout](#language-and-layout)

## The week

At the top are the name, what the wake-up light is doing and its main switch. Under that, the next wake time and how long until the lights come on.

Then a row per day. Each row has a timeline of the morning with the light as a block: the darker part is the ramp, the lighter part the time the lights stay on after it. Today has a mark for now. On the right is the wake time, or what the day does instead:

- **A tag** for a day that differs from the schedule: how far it moved, such as `-2h`, **One-off** for a time on a day that is off, the name of a quick time, or **Phone** when the time comes from the phone's alarm.
- **Skipped** for a date you skipped, with a dashed outline where the light would have been. **Not home** and **Calendar** say why a day was skipped for you.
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

**Vacation** at the bottom of the card opens the list of vacations: each a period from a first to a last day, both included, with no wake-up in between. Add one with **From** and **Through**. The form stays open for the next. **Remove** takes one period away and asks for a second tap first.

## While the light comes on

While the light comes on, the card shows the step it is at and when the lights go off, with two buttons:

- **Snooze** switches the lights off and brings them back after the snooze.
- **Turn off** ends this wake-up: the lights get their end state and go off. Tomorrow goes as usual.

The main switch at the top turns the wake-up light off for the coming days too, and the card says so while a wake-up is going.

**Start now** at the bottom starts a wake-up straight away, also to try your settings. It asks for a second tap first, so a stray tap at night does nothing.

## When something is off

- **Trial mode** puts a chip next to the name. The card works as on a real morning and says the lights stay off.
- **Not reachable.** When Home Assistant gets no answer from the integration, the card says so instead of showing a schedule that may be wrong.
- **A lamp that does not respond** is named on the card, from `unavailable_lights` on the status sensor.
- **Nobody home.** With **Only when present** set, the card says when the wake-up would not go right now.
- **Your own lights.** With **Send the lights their steps** off, the card talks about the wake-up running instead of the lights.

## A card for a child's room

`controls: snooze_only` leaves only **Snooze** and **Turn off** while the light is coming on. There is no main switch, no panel and no way to start it, so the week can be looked at and not changed. It suits a child's room, or a tablet by the bed.

## The compact card

`compact: true` puts the days in a strip under the next wake time, for a narrow column or a dashboard with several wake-up lights. Tap a day in the strip and its panel opens under it, the same as in the full card.

## Language and layout

The card follows your Home Assistant profile: its language, time format and time zone, and the colors of your theme in light and dark. It speaks English, Arabic, Chinese, Dutch, French, German, Hindi, Italian, Japanese, Portuguese and Spanish, and is laid out from right to left in Arabic. With large text on a phone the rows stack, so nothing gets cut off. Every button is big enough to tap, and a screen reader hears each day in words.
