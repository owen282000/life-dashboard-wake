"""Assist: a wake-up for one day, skipping the next one, and asking when it is."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
import yaml
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import intent, llm
from homeassistant.setup import async_setup_component
from voluptuous_openapi import convert

from custom_components.life_dashboard_wake.assist import (
    INTENT_NEXT,
    INTENT_SET_ALARM,
    INTENT_SKIP_NEXT,
    INTENTS,
)
from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import SetupWake, local

ROOT = Path(__file__).parent.parent
# Thursday evening; the next wake-up is Friday at 07:00.
EVENING = local("2026-12-03 18:00:00")
NEXT = "sensor.wake_next"


async def ask(
    hass: HomeAssistant, intent_type: str, language: str = "en", **slots: Any
) -> intent.IntentResponse:
    response = await intent.async_handle(
        hass,
        "test",
        intent_type,
        {key: {"value": value} for key, value in slots.items()},
        language=language,
    )
    await hass.async_block_till_done()
    return response


def speech(response: intent.IntentResponse) -> str:
    return response.speech["plain"]["speech"]


def exceptions(hass: HomeAssistant) -> list[dict[str, Any]]:
    found = hass.states.get(NEXT)
    assert found is not None
    return list(found.attributes["exceptions"])


@pytest.mark.parametrize(
    ("slots", "language", "said", "day", "at"),
    [
        (
            {"day": "tomorrow", "hours": 6, "minutes": 45},
            "en",
            "You wake up tomorrow at 06:45.",
            "2026-12-04",
            "06:45",
        ),
        (
            {"day": "tomorrow", "hours": 6.0, "minutes": 45.0},
            "nl",
            "Je wordt morgen om 06:45 gewekt.",
            "2026-12-04",
            "06:45",
        ),
        (
            {"day": "tomorrow", "time": "6:45"},
            "de",
            "Du wirst morgen um 06:45 geweckt.",
            "2026-12-04",
            "06:45",
        ),
        # Without a day: the first time that clock time comes.
        ({"time": "06.45"}, "en", "You wake up tomorrow at 06:45.", "2026-12-04", "06:45"),
        ({"time": "19:30"}, "en", "You wake up today at 19:30.", "2026-12-03", "19:30"),
        ({"hours": 7}, "en", "You wake up tomorrow at 07:00.", "2026-12-04", "07:00"),
        (
            {"day": "saturday", "time": "9u30"},
            "nl",
            "Je wordt op zaterdag om 09:30 gewekt.",
            "2026-12-05",
            "09:30",
        ),
        (
            {"day": "Monday", "time": "6:45:00"},
            "de",
            "Du wirst am Montag um 06:45 geweckt.",
            "2026-12-07",
            "06:45",
        ),
        # Thursday when Thursday's time has passed: next week.
        (
            {"day": "thursday", "time": "06:00"},
            "en",
            "You wake up on 2026-12-10 at 06:00.",
            "2026-12-10",
            "06:00",
        ),
        (
            {"day": "thursday", "time": "21:00"},
            "en",
            "You wake up today at 21:00.",
            "2026-12-03",
            "21:00",
        ),
        (
            {"day": "2026-12-24", "time": "08:00"},
            "en",
            "You wake up on 2026-12-24 at 08:00.",
            "2026-12-24",
            "08:00",
        ),
    ],
)
async def test_wake_me_at_a_time(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    slots: dict[str, Any],
    language: str,
    said: str,
    day: str,
    at: str,
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    response = await ask(hass, INTENT_SET_ALARM, language, **slots)
    assert response.response_type is intent.IntentResponseType.ACTION_DONE
    assert speech(response) == said
    assert exceptions(hass)[0]["date"] == day
    assert exceptions(hass)[0]["time"] == at


async def test_a_one_off_wake_up_on_a_day_that_is_off(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-04 18:00:00"))
    await setup_wake()
    await ask(hass, INTENT_SET_ALARM, day="tomorrow", time="09:00")
    found = hass.states.get(NEXT)
    assert found is not None
    assert found.state == "2026-12-05T08:00:00+00:00"
    assert found.attributes["source"] == "once"


@pytest.mark.parametrize(
    ("slots", "said"),
    [
        ({"day": "today", "time": "17:00"}, "That moment has passed."),
        ({"day": "2026-12-01", "time": "07:00"}, "That moment has passed."),
        ({"day": "someday", "time": "07:00"}, "I don't understand which day you mean."),
        ({"day": "tomorrow", "time": "half past six"}, "At what time?"),
        ({"day": "tomorrow", "time": "25:00"}, "At what time?"),
        ({"day": "tomorrow"}, "At what time?"),
    ],
)
async def test_what_cannot_be_done_is_said(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, slots: dict[str, Any], said: str
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    response = await ask(hass, INTENT_SET_ALARM, **slots)
    assert response.response_type is intent.IntentResponseType.ERROR
    assert response.error_code is intent.IntentResponseErrorCode.FAILED_TO_HANDLE
    assert speech(response) == said
    assert exceptions(hass) == []


async def test_slots_out_of_range_are_refused(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    with pytest.raises(intent.InvalidSlotInfo):
        await ask(hass, INTENT_SET_ALARM, hours=24)


async def test_skip_the_next_one(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    response = await ask(hass, INTENT_SKIP_NEXT)
    assert speech(response) == "I'll skip the wake-up tomorrow at 07:00."
    assert hass.states.get("switch.wake_skip_next").state == "on"
    # Asked again, the same one.
    assert (
        speech(await ask(hass, INTENT_SKIP_NEXT, "nl")) == "Ik sla de wekker morgen om 07:00 over."
    )

    # Skipped, and a vacation over it since: no time to name.
    await hass.services.async_call(
        DOMAIN, "set_vacation", {"start": "2026-12-04", "end": "2026-12-04"}, blocking=True
    )
    assert speech(await ask(hass, INTENT_SKIP_NEXT, "de")) == "Ich lasse das Wecken morgen aus."


async def test_nothing_to_skip(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True
    )
    response = await ask(hass, INTENT_SKIP_NEXT)
    assert response.response_type is intent.IntentResponseType.ERROR
    assert speech(response) == "There is no wake-up coming to skip."


async def test_when_is_the_next_one(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    assert speech(await ask(hass, INTENT_NEXT)) == "The next wake-up is tomorrow at 07:00."
    assert speech(await ask(hass, INTENT_NEXT, "de")) == "Das nächste Wecken ist morgen um 07:00."
    await ask(hass, INTENT_SKIP_NEXT)
    assert (
        speech(await ask(hass, INTENT_NEXT, "nl")) == "De volgende wekker gaat op maandag om 07:00."
    )
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.wake"}, blocking=True
    )
    assert speech(await ask(hass, INTENT_NEXT)) == "No wake-up is planned."


async def test_with_two_the_name_says_which(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake(title="Bedroom")
    await setup_wake(title="Kids room", lights={"light.kids": {}})

    response = await ask(hass, INTENT_NEXT)
    assert response.response_type is intent.IntentResponseType.ERROR
    assert speech(response) == "Which wake-up light? Bedroom, Kids room."
    assert speech(await ask(hass, INTENT_NEXT, name="bedroom")) == "Bedroom goes tomorrow at 07:00."
    assert speech(await ask(hass, INTENT_SET_ALARM, "nl", name="kids_room", time="06:30")) == (
        "Kids room wekt je morgen om 06:30."
    )
    assert speech(await ask(hass, INTENT_SKIP_NEXT, name="Kids Room")) == (
        "I'll skip Kids room tomorrow at 06:30."
    )
    assert speech(await ask(hass, INTENT_NEXT, "nl", name="Slaapkamer")) == (
        "Ik ken geen wekker met de naam Slaapkamer."
    )
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.bedroom"}, blocking=True
    )
    assert speech(await ask(hass, INTENT_NEXT, "de", name="Bedroom")) == (
        "Für Bedroom ist kein Wecken geplant."
    )
    await hass.services.async_call(DOMAIN, "skip_next", {"entity_id": "switch.kids_room"})
    await hass.services.async_call(
        DOMAIN,
        "set_vacation",
        {"entity_id": "switch.kids_room", "start": "2026-12-04", "end": "2026-12-04"},
        blocking=True,
    )
    assert speech(await ask(hass, INTENT_SKIP_NEXT, name="kids room")) == (
        "I'll skip Kids room tomorrow."
    )


async def test_one_wake_up_light_needs_no_name(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    await setup_wake()
    # Whatever name is heard, the only one is meant.
    assert speech(await ask(hass, INTENT_NEXT, name="alarm")) == (
        "The next wake-up is tomorrow at 07:00."
    )


async def test_without_a_wake_up_light(hass: HomeAssistant, freezer, setup_wake: SetupWake) -> None:
    freezer.move_to(EVENING)
    entry = await setup_wake()
    await hass.config_entries.async_unload(entry.entry_id)
    response = await ask(hass, INTENT_NEXT, "nl")
    assert speech(response) == "Er is geen wekker ingesteld."


async def test_the_intents_are_tools_for_an_ai_model(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(EVENING)
    assert await async_setup_component(hass, "homeassistant", {})
    await setup_wake()
    context = llm.LLMContext(
        platform="test",
        context=Context(),
        language="en",
        assistant="conversation",
        device_id=None,
    )
    api = await llm.async_get_api(hass, llm.LLM_API_ASSIST, context)
    tools = {tool.name: tool for tool in api.tools}
    assert set(INTENTS) <= set(tools)
    for name in INTENTS:
        assert tools[name].description.startswith(("Sets", "Skips", "Tells"))
        # What a model gets to see has to convert.
        schema = convert(tools[name].parameters, custom_serializer=api.custom_serializer)
        assert "name" in schema["properties"]
    schema = convert(tools[INTENT_SET_ALARM].parameters, custom_serializer=api.custom_serializer)
    assert {"day", "time", "hours", "minutes"} <= set(schema["properties"])

    result = await tools[INTENT_SET_ALARM].async_call(
        hass, llm.ToolInput(INTENT_SET_ALARM, {"day": "tomorrow", "time": "06:45"}), context
    )
    assert result["speech"]["plain"]["speech"] == "You wake up tomorrow at 06:45."
    assert exceptions(hass)[0] == {"date": "2026-12-04", "time": "06:45", "effective": "06:45"}


SENTENCES = ("en", "nl", "de")


@pytest.mark.parametrize("language", SENTENCES)
def test_the_example_sentences_use_the_intents_and_their_slots(language: str) -> None:
    path = ROOT / "docs" / "assist" / language / "life_dashboard_wake.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert data["language"] == language
    assert set(data["intents"]) == set(INTENTS)
    days = {value["out"] for value in data["lists"]["day"]["values"]}
    assert days == {
        "today",
        "tomorrow",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
    }
    assert data["lists"]["hours"]["range"] == {"from": 0, "to": 23}
    assert data["lists"]["minutes"]["range"] == {"from": 0, "to": 59}
    assert data["lists"]["wake_name"] == {"wildcard": True}
    text = path.read_text(encoding="utf-8")
    assert "{wake_name:name}" in text
    assert "{day}" in text and "{hours}" in text and "{minutes}" in text
