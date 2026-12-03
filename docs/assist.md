# Assist and voice

Ask your voice assistant to wake you at another time, to skip the next morning, or when the next one is. It works with a voice assistant that uses an AI model, and with the built-in conversation agent of Home Assistant once you add a few sentences.

- [What you can ask](#what-you-can-ask)
- [With an AI model](#with-an-ai-model)
- [With the built-in agent](#with-the-built-in-agent)
- [More than one wake-up light](#more-than-one-wake-up-light)
- [The intents](#the-intents)

## What you can ask

| You say | What happens | The answer |
| --- | --- | --- |
| Wake me tomorrow at 6:45 | A time for that one date, as [`set_exception`](entities-and-services.md#actions) with a `time` does. On a day that is off it is a one-off wake-up | You wake up tomorrow at 06:45 |
| Wake me at 7 on Saturday | The same, for the next Saturday | You wake up on Saturday at 07:00 |
| Skip the next alarm | The next wake-up is skipped, as [Skip next](entities-and-services.md#actions) does | I'll skip the wake-up tomorrow at 07:00 |
| When is my next alarm | Nothing changes | The next wake-up is tomorrow at 07:00 |

Without a day, the time is the first time that clock time comes: today when it is still ahead, otherwise tomorrow. A weekday is the next one, today included while the time is still ahead. The answers follow the language of the conversation: English, Dutch or German. A time that has passed, a day it can't place or a missing time gets an answer that says so, and nothing changes.

## With an AI model

A voice assistant with an AI model and **Assist** under **Control Home Assistant** gets the three intents as tools, with a description of each. You don't need to add anything: ask in your own words, in any language the model speaks. The answer of the tool is in the language Home Assistant gives the conversation, and the model says it in its own words.

## With the built-in agent

The built-in conversation agent only knows the sentences it has. This repository has them ready for English, Dutch and German in [docs/assist/](assist/):

1. Make a folder `custom_sentences` in your Home Assistant configuration folder, the one with `configuration.yaml`, and in it a folder for your language: `en`, `nl` or `de`.
2. Copy the file of your language into it, so you get `config/custom_sentences/en/life_dashboard_wake.yaml`. A file editor in Home Assistant can make the folder and take the content.
3. Restart Home Assistant.
4. Try a sentence in **Developer tools > Assist**, which also shows which sentence matched.

Some sentences in the English file:

- wake me tomorrow at 6:45
- set my alarm for monday at 6:30
- wake me up at 7 tomorrow
- skip the next alarm
- when is my next alarm

In Dutch: "wek me morgen om 6:45", "wek me om zes uur vijfenveertig", "sla de volgende wekker over", "hoe laat gaat mijn wekker". In German: "weck mich morgen um 6:45", "stell den Wecker für Montag auf 6:30", "überspring den nächsten Wecker", "wann klingelt mein Wecker".

Times can be said as 6:45, 6 45 or in words; the hours run from 0 to 23. The files are plain YAML: add sentences of your own in the same form, keeping the slot names `day`, `hours`, `minutes` and `name`. The [Home Assistant docs on custom sentences](https://www.home-assistant.io/voice_control/custom_sentences_yaml/) explain the syntax.

## More than one wake-up light

With one wake-up light you never have to name it. With more, say which at the end:

- wake me tomorrow at 6:45 for bedroom
- wek me morgen om 6:45 voor slaapkamer
- weck mich morgen um 6:45 für Schlafzimmer

The name is the name of the wake-up light, in capitals or not. Without a name the answer asks which one, and lists them.

## The intents

For your own sentences or automations:

| Intent | Slots |
| --- | --- |
| `LifeDashboardWakeSetAlarm` | `day`: `today`, `tomorrow`, a weekday in English such as `monday`, or a date as `2026-12-24`, optional. `time` as `06:45`, or `hours` and `minutes`. `name`, optional |
| `LifeDashboardWakeSkipNext` | `name`, optional |
| `LifeDashboardWakeNext` | `name`, optional |

An answer that could not be acted on has the response type `error` with the code `failed_to_handle`, and nothing is changed.
