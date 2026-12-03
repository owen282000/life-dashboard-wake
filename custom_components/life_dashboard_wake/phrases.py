"""What the wake-up light says on a phone and through Assist, in English, Dutch and German.

Notifications and spoken answers are not part of what Home Assistant translates for an
integration, so the texts live here and follow the language Home Assistant runs in, or
the language of the conversation. Any other language gets English.
"""

from __future__ import annotations

from datetime import date, datetime

LANGUAGES = ("en", "nl", "de")

TEXTS: dict[str, dict[str, str]] = {
    "en": {
        "channel": "Wake-up light",
        "trial": "Trial mode: {name}",
        "coming_on": "The lights are coming on, wake time {time}.",
        "is_skipped": "{day} is skipped.",
        "more_message": "Snooze longer, switch off, or skip the next wake-up.",
        "snooze": "Snooze {minutes} min",
        "more": "More",
        "stop": "Switch off",
        "skip": "Skip {day}",
        "confirm_title": "Really switch off?",
        "confirm_message": "The lights go off and this wake-up ends.",
        "confirm_yes": "Yes, switch off",
        "confirm_no": "Keep it on",
        "today": "today",
        "tomorrow": "tomorrow",
        "on": "on {day}",
        "set": "You wake up {day} at {time}.",
        "set_named": "{name} wakes you {day} at {time}.",
        "skipped": "I'll skip the wake-up {day} at {time}.",
        "skipped_named": "I'll skip {name} {day} at {time}.",
        "skipped_day": "I'll skip the wake-up {day}.",
        "skipped_day_named": "I'll skip {name} {day}.",
        "nothing_to_skip": "There is no wake-up coming to skip.",
        "next": "The next wake-up is {day} at {time}.",
        "next_named": "{name} goes {day} at {time}.",
        "no_next": "No wake-up is planned.",
        "no_next_named": "{name} has no wake-up planned.",
        "which": "Which wake-up light? {names}.",
        "unknown": "I don't know a wake-up light called {name}.",
        "none_set_up": "There is no wake-up light set up.",
        "no_time": "At what time?",
        "bad_day": "I don't understand which day you mean.",
        "passed": "That moment has passed.",
    },
    "nl": {
        "channel": "Lampenwekker",
        "trial": "Proefstand: {name}",
        "coming_on": "De lampen gaan aan, wektijd {time}.",
        "is_skipped": "{day} wordt overgeslagen.",
        "more_message": "Langer snoozen, uitzetten of de volgende overslaan.",
        "snooze": "Snooze {minutes} min",
        "more": "Meer",
        "stop": "Uitzetten",
        "skip": "Sla {day} over",
        "confirm_title": "Echt uitzetten?",
        "confirm_message": "De lampen gaan uit en deze wekker stopt.",
        "confirm_yes": "Ja, uitzetten",
        "confirm_no": "Laat aan",
        "today": "vandaag",
        "tomorrow": "morgen",
        "on": "op {day}",
        "set": "Je wordt {day} om {time} gewekt.",
        "set_named": "{name} wekt je {day} om {time}.",
        "skipped": "Ik sla de wekker {day} om {time} over.",
        "skipped_named": "Ik sla {name} {day} om {time} over.",
        "skipped_day": "Ik sla de wekker {day} over.",
        "skipped_day_named": "Ik sla {name} {day} over.",
        "nothing_to_skip": "Er komt geen wekker om over te slaan.",
        "next": "De volgende wekker gaat {day} om {time}.",
        "next_named": "{name} gaat {day} om {time}.",
        "no_next": "Er staat geen wekker gepland.",
        "no_next_named": "{name} heeft geen wekker gepland.",
        "which": "Welke wekker? {names}.",
        "unknown": "Ik ken geen wekker met de naam {name}.",
        "none_set_up": "Er is geen wekker ingesteld.",
        "no_time": "Hoe laat?",
        "bad_day": "Ik begrijp niet welke dag je bedoelt.",
        "passed": "Dat moment is al voorbij.",
    },
    "de": {
        "channel": "Lichtwecker",
        "trial": "Probemodus: {name}",
        "coming_on": "Die Lampen gehen an, Weckzeit {time}.",
        "is_skipped": "{day} wird ausgelassen.",
        "more_message": "Länger schlummern, ausschalten oder das nächste Wecken auslassen.",
        "snooze": "Schlummern {minutes} Min.",
        "more": "Mehr",
        "stop": "Ausschalten",
        "skip": "{day} auslassen",
        "confirm_title": "Wirklich ausschalten?",
        "confirm_message": "Die Lampen gehen aus und dieses Wecken endet.",
        "confirm_yes": "Ja, ausschalten",
        "confirm_no": "Anlassen",
        "today": "heute",
        "tomorrow": "morgen",
        "on": "am {day}",
        "set": "Du wirst {day} um {time} geweckt.",
        "set_named": "{name} weckt dich {day} um {time}.",
        "skipped": "Ich lasse das Wecken {day} um {time} aus.",
        "skipped_named": "Ich lasse {name} {day} um {time} aus.",
        "skipped_day": "Ich lasse das Wecken {day} aus.",
        "skipped_day_named": "Ich lasse {name} {day} aus.",
        "nothing_to_skip": "Es steht kein Wecken an, das ich auslassen kann.",
        "next": "Das nächste Wecken ist {day} um {time}.",
        "next_named": "{name} geht {day} um {time}.",
        "no_next": "Es ist kein Wecken geplant.",
        "no_next_named": "Für {name} ist kein Wecken geplant.",
        "which": "Welcher Lichtwecker? {names}.",
        "unknown": "Ich kenne keinen Lichtwecker namens {name}.",
        "none_set_up": "Es ist kein Lichtwecker eingerichtet.",
        "no_time": "Um wie viel Uhr?",
        "bad_day": "Ich verstehe nicht, welchen Tag du meinst.",
        "passed": "Dieser Zeitpunkt ist schon vorbei.",
    },
}

WEEKDAY_NAMES: dict[str, tuple[str, ...]] = {
    "en": ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"),
    "nl": ("maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"),
    "de": ("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"),
}


def language_of(value: str | None) -> str:
    """One of the three languages for a language tag such as nl or en-GB."""
    base = (value or "").replace("_", "-").split("-")[0].lower()
    return base if base in LANGUAGES else "en"


def text(language: str, key: str, **values: str) -> str:
    """A text in a language, filled in, starting with a capital."""
    found = TEXTS[language_of(language)][key].format(**values)
    return found[:1].upper() + found[1:]


def day_name(language: str, day: date, today: date) -> str:
    """A date as a word: today, tomorrow, a weekday in the coming week, or the date."""
    language = language_of(language)
    offset = (day - today).days
    if offset == 0:
        return TEXTS[language]["today"]
    if offset == 1:
        return TEXTS[language]["tomorrow"]
    if 1 < offset < 7:
        return WEEKDAY_NAMES[language][day.weekday()]
    return day.isoformat()


def on_day(language: str, day: date, today: date) -> str:
    """A date as it follows a verb: tomorrow, or on Monday."""
    language = language_of(language)
    name = day_name(language, day, today)
    if 0 <= (day - today).days <= 1:
        return name
    return TEXTS[language]["on"].format(day=name)


def clock(moment: datetime) -> str:
    """A time of day as HH:MM, in the time zone of the moment."""
    return moment.strftime("%H:%M")
