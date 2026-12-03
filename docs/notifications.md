# Notifications on your phone

While the lights come on, the wake-up light can put a notification on your phone with **Snooze** on it. You don't have to find the card or a button: the phone on the nightstand is enough.

- [Setting it up](#setting-it-up)
- [What you see](#what-you-see)
- [Android and iPhone](#android-and-iphone)
- [When it goes away](#when-it-goes-away)
- [Trial mode](#trial-mode)
- [The alarm of the phone itself](#the-alarm-of-the-phone-itself)
- [Your own notification](#your-own-notification)

## Setting it up

You need the Home Assistant app on the phone, logged in to your Home Assistant. The app adds a notify service for every phone it runs on, named after the phone: `notify.mobile_app_pixel_8` or `notify.mobile_app_iphone`.

1. Go to **Settings > Devices & services > Life Dashboard Wake** and choose **Configure**.
2. Open **Notification on the phone** at the bottom.
3. Under **Send to**, choose one or more phones. The list shows the notify services of the app; you can also type one in.
4. Save.

Leave **Send to** empty for no notification. Each wake-up light has its own list, so the child's wake-up light does not end up on your phone.

Not sure which service is yours? Go to **Developer tools > Actions**, type `notify.mobile_app` and pick the one with the name of your phone. Choose the service of the app, not a group such as `notify.notify`: only the app knows the buttons.

## What you see

When the ramp begins:

> **Wake**
> The lights are coming on, wake time 07:00.
> `Snooze 9 min` `More`

**Snooze** snoozes for the length set under **Configure**, as Snooze on the card does. **More** replaces the notification with a second one:

> **Wake**
> Snooze longer, switch off, or skip the next wake-up.
> `Snooze 20 min` `Switch off` `Skip tomorrow`

- **Snooze 20 min** snoozes for 20 minutes, or for twice your usual snooze when that is 20 minutes or more.
- **Skip tomorrow** skips the next wake-up after this one, as [Skip next](entities-and-services.md#actions) does. It names the day: tomorrow, or a weekday such as Monday on a Friday. The wake-up that is going goes on, and the first notification comes back with "Tomorrow is skipped." The button is not there when nothing is coming or the next one is skipped already.
- **Switch off** does not switch off yet. It asks first, so a sleepy thumb can't end the wake-up by mistake:

> **Really switch off?**
> The lights go off and this wake-up ends.
> `Yes, switch off` `Keep it on`

**Yes, switch off** ends the wake-up as the stop action does. **Keep it on** brings the first notification back.

The texts follow the language Home Assistant runs in: English, Dutch or German. A snooze or a stop from the notification fires the usual events with `reason: notification`, and the logbook shows who tapped it.

## Android and iPhone

The notification works on both, with the same buttons. The differences:

| | Android | iPhone |
| --- | --- | --- |
| Buttons | Under the notification, up to three | Press and hold the notification, or pull it down |
| Sound | None: it goes to its own channel, **Wake-up light**, with low importance | None, and it shows through a Focus such as Sleep (time-sensitive) |
| Replaced and cleared | Yes, by its tag | Yes, by its tag |

On Android the channel is made the first time a notification arrives. After that Android keeps its settings, and you can change them under the notification settings of the Home Assistant app, for example to let it make a sound after all.

On an iPhone time-sensitive notifications need to be allowed for the Home Assistant app: **Settings > Notifications > Home Assistant > Time Sensitive Notifications**. A Sleep focus lets them through only when that is on for the app.

## When it goes away

Every notification of a wake-up light has the same tag, so a new one replaces the old one and Home Assistant can clear it:

- when the wake-up ends: stopped, finished or switched off on the main switch;
- when it goes into a snooze. When the snooze is over, a new one comes with the buttons again.

The phone may only clear it when the app has been in use recently, so an old notification can stay now and then. Its buttons do nothing then.

## Trial mode

In [trial mode](settings.md#trial-mode) the notification comes as usual, with "Trial mode:" before the name in the title. The buttons work: they snooze and stop the trial.

## The alarm of the phone itself

The notification snoozes and stops the wake-up light, not the alarm clock of your phone. Home Assistant can't snooze or stop the alarm app of a phone: Android and iOS don't let other apps do that. If you use both, stop the alarm on the phone itself. The wake-up light can follow the time of that alarm, see [Phone and calendar](settings.md#phone-and-calendar).

## Your own notification

Want other texts or buttons? Leave **Send to** empty and build your own with an automation on [`life_dashboard_wake_started`](automations.md), calling `life_dashboard_wake.snooze` and `life_dashboard_wake.stop` from the `mobile_app_notification_action` event.
