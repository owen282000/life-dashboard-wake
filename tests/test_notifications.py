"""The notification on the phone: what it shows, and what its buttons do."""

from __future__ import annotations

import logging
from datetime import UTC, timedelta

import pytest
from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import (
    async_capture_events,
    async_mock_service,
)

from custom_components.life_dashboard_wake.const import (
    CONF_AUTO_OFF,
    CONF_DRY_RUN,
    CONF_NOTIFY,
    CONF_SNOOZE,
    DEFAULT_OPTIONS,
    EVENT_SNOOZED,
    EVENT_STOPPED,
)
from custom_components.life_dashboard_wake.notifications import (
    action_id,
    notify_service,
    parse_action,
)
from custom_components.life_dashboard_wake.phrases import day_name, language_of, on_day, text

from .conftest import MoveTo, Restart, SetupWake, local
from .test_config_flow import _init_input

PHONE = "notify.mobile_app_phone"
TABLET = "notify.mobile_app_tablet"
STATUS = "sensor.wake_status"
BEFORE = local("2026-12-03 18:00:00")
# Friday; the next wake-up after it is Monday.
WAKE = local("2026-12-04 07:00:00")


@pytest.fixture
def phone(hass: HomeAssistant) -> list[ServiceCall]:
    return async_mock_service(hass, "notify", "mobile_app_phone")


def status(hass: HomeAssistant) -> str:
    found = hass.states.get(STATUS)
    assert found is not None
    return found.state


async def tap(
    hass: HomeAssistant, entry_id: str, kind: str, context: Context | None = None
) -> None:
    hass.bus.async_fire(
        "mobile_app_notification_action",
        {"action": action_id(kind, entry_id)},
        context=context,
    )
    await hass.async_block_till_done()


def buttons(call: ServiceCall) -> list[str]:
    return [action["title"] for action in call.data["data"]["actions"]]


def cleared(call: ServiceCall) -> bool:
    return call.data["message"] == "clear_notification"


async def test_the_notification_when_the_lights_start(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    tablet = async_mock_service(hass, "notify", "mobile_app_tablet")
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE, TABLET]})
    assert not phone
    await move_to(WAKE)
    assert len(phone) == len(tablet) == 1
    assert phone[0].data == {
        "title": "Wake",
        "message": "The lights are coming on, wake time 07:00.",
        "data": {
            "tag": f"life_dashboard_wake_{entry.entry_id}",
            "actions": [
                {
                    "action": f"life_dashboard_wake.snooze.{entry.entry_id}",
                    "title": "Snooze 9 min",
                },
                {"action": f"life_dashboard_wake.more.{entry.entry_id}", "title": "More"},
            ],
            "channel": "Wake-up light",
            "importance": "low",
            "priority": "high",
            "ttl": 0,
            "push": {"interruption-level": "time-sensitive", "sound": "none"},
        },
    }
    assert tablet[0].data == phone[0].data


async def test_snooze_clears_it_and_it_comes_back_after(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    snoozed = async_capture_events(hass, EVENT_SNOOZED)
    await move_to(WAKE)
    context = Context(user_id="someone")
    await tap(hass, entry.entry_id, "snooze", context)
    assert status(hass) == "snoozed"
    assert cleared(phone[-1])
    assert phone[-1].data["data"] == {"tag": f"life_dashboard_wake_{entry.entry_id}"}
    assert snoozed[0].data["reason"] == "notification"
    assert snoozed[0].data["until"] == (WAKE + timedelta(minutes=9)).astimezone(UTC).isoformat()
    assert snoozed[0].context.parent_id == context.id
    assert snoozed[0].context.user_id == "someone"

    await move_to(WAKE + timedelta(minutes=9))
    assert status(hass) == "ramping"
    assert buttons(phone[-1]) == ["Snooze 9 min", "More"]


async def test_more_has_a_longer_snooze_stop_and_skip(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    await tap(hass, entry.entry_id, "more")
    assert phone[-1].data["message"] == "Snooze longer, switch off, or skip the next wake-up."
    assert buttons(phone[-1]) == ["Snooze 20 min", "Switch off", "Skip Monday"]
    assert phone[-1].data["data"]["actions"][2]["action"] == (
        f"life_dashboard_wake.skip_next.{entry.entry_id}"
    )

    # Skip: Monday is skipped, and the first notification says so.
    await tap(hass, entry.entry_id, "skip_next")
    assert hass.states.get("switch.wake_skip_next").state == "on"
    assert phone[-1].data["message"] == (
        "The lights are coming on, wake time 07:00. Monday is skipped."
    )
    assert status(hass) == "ramping"
    # Skipped already: no second skip behind More.
    await tap(hass, entry.entry_id, "more")
    assert buttons(phone[-1]) == ["Snooze 20 min", "Switch off"]

    await tap(hass, entry.entry_id, "snooze_long")
    assert status(hass) == "snoozed"
    until = hass.states.get(STATUS).attributes["ends_at"]
    assert until == (WAKE + timedelta(minutes=20)).astimezone(UTC).isoformat()


async def test_switch_off_asks_first(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    stopped = async_capture_events(hass, EVENT_STOPPED)
    await move_to(WAKE)
    await tap(hass, entry.entry_id, "stop")
    assert status(hass) == "ramping"
    assert phone[-1].data["title"] == "Really switch off?"
    assert phone[-1].data["message"] == "The lights go off and this wake-up ends."
    assert phone[-1].data["data"]["actions"] == [
        {
            "action": f"life_dashboard_wake.stop_confirm.{entry.entry_id}",
            "title": "Yes, switch off",
            "destructive": True,
        },
        {"action": f"life_dashboard_wake.keep.{entry.entry_id}", "title": "Keep it on"},
    ]

    # Keep it on: back to the first notification.
    await tap(hass, entry.entry_id, "keep")
    assert buttons(phone[-1]) == ["Snooze 9 min", "More"]
    assert not stopped

    await tap(hass, entry.entry_id, "stop")
    await tap(hass, entry.entry_id, "stop_confirm")
    assert status(hass) == "scheduled"
    assert stopped[0].data["reason"] == "notification"
    assert cleared(phone[-1])


async def test_keep_during_a_snooze_only_clears(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    await tap(hass, entry.entry_id, "snooze")
    # A tap on an older notification while the lights are off.
    await tap(hass, entry.entry_id, "keep")
    assert cleared(phone[-1])
    await tap(hass, entry.entry_id, "skip_next")
    assert cleared(phone[-1])
    assert status(hass) == "snoozed"


async def test_the_end_of_a_wake_up_clears_it(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_NOTIFY: [PHONE], CONF_AUTO_OFF: 5})
    await move_to(WAKE)
    await move_to(WAKE + timedelta(minutes=8))
    await move_to(WAKE + timedelta(minutes=13))
    assert status(hass) == "scheduled"
    assert cleared(phone[-1])


async def test_a_long_usual_snooze_doubles_behind_more(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE], CONF_SNOOZE: 25})
    await move_to(WAKE)
    assert buttons(phone[-1]) == ["Snooze 25 min", "More"]
    await tap(hass, entry.entry_id, "more")
    assert buttons(phone[-1])[0] == "Snooze 50 min"


async def test_other_buttons_are_left_alone(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    count = len(phone)
    await tap(hass, "another_entry", "snooze")
    hass.bus.async_fire("mobile_app_notification_action", {"action": "OPEN_GARAGE"})
    hass.bus.async_fire("mobile_app_notification_action", {"action": 5})
    hass.bus.async_fire("mobile_app_notification_action", {})
    await hass.async_block_till_done()
    assert status(hass) == "ramping"
    assert len(phone) == count
    assert parse_action(action_id("nap", entry.entry_id), entry.entry_id) is None


async def test_a_button_after_the_wake_up_clears_the_notification(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await tap(hass, entry.entry_id, "snooze")
    assert status(hass) == "scheduled"
    assert cleared(phone[-1])


async def test_in_dutch_and_in_trial_mode(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    hass.config.language = "nl"
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE], CONF_DRY_RUN: True})
    await move_to(WAKE)
    assert phone[-1].data["title"] == "Proefstand: Wake"
    assert phone[-1].data["message"] == "De lampen gaan aan, wektijd 07:00."
    assert phone[-1].data["data"]["channel"] == "Lampenwekker"
    assert buttons(phone[-1]) == ["Snooze 9 min", "Meer"]
    await tap(hass, entry.entry_id, "more")
    assert buttons(phone[-1]) == ["Snooze 20 min", "Uitzetten", "Sla maandag over"]
    await tap(hass, entry.entry_id, "stop")
    assert phone[-1].data["title"] == "Echt uitzetten?"
    assert buttons(phone[-1]) == ["Ja, uitzetten", "Laat aan"]


async def test_in_german(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    hass.config.language = "de-CH"
    freezer.move_to(local("2026-12-02 18:00:00"))
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    # Thursday: the next one is tomorrow.
    await move_to(local("2026-12-03 07:00:00"))
    assert buttons(phone[-1]) == ["Schlummern 9 Min.", "Mehr"]
    await tap(hass, entry.entry_id, "more")
    assert buttons(phone[-1]) == ["Schlummern 20 Min.", "Ausschalten", "Morgen auslassen"]


async def test_no_skip_without_a_next_wake_up(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    await hass.services.async_call(
        "life_dashboard_wake",
        "set_vacation",
        {"start": "2026-12-05", "end": "2030-01-01"},
        blocking=True,
    )
    await tap(hass, entry.entry_id, "more")
    assert buttons(phone[-1]) == ["Snooze 20 min", "Switch off"]


async def test_a_notify_service_that_fails_does_not_stop_the_wake_up(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    caplog: pytest.LogCaptureFixture,
) -> None:
    freezer.move_to(BEFORE)
    await setup_wake(options={CONF_NOTIFY: ["mobile_app_gone"]})
    with caplog.at_level(logging.WARNING):
        await move_to(WAKE)
    assert status(hass) == "ramping"
    assert "could not notify notify.mobile_app_gone" in caplog.text


async def test_no_notify_services_no_notification(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    await move_to(WAKE)
    await tap(hass, entry.entry_id, "snooze")
    assert status(hass) == "ramping"
    assert not phone


async def test_it_comes_back_when_a_snooze_ended_during_a_restart(
    hass: HomeAssistant,
    freezer,
    setup_wake: SetupWake,
    move_to: MoveTo,
    restart: Restart,
    phone,
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    await tap(hass, entry.entry_id, "snooze")
    await restart(entry, WAKE + timedelta(minutes=12))
    assert status(hass) == "ramping"
    assert buttons(phone[-1]) == ["Snooze 9 min", "More"]


async def test_configure_the_phones(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, phone
) -> None:
    async_mock_service(hass, "notify", "persistent_notification")
    freezer.move_to(BEFORE)
    entry = await setup_wake()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    selector = next(
        value for key, value in result["data_schema"].schema.items() if str(key) == "notifications"
    ).schema.schema[CONF_NOTIFY]
    # Only the services of the app are offered.
    assert selector.config["options"] == [PHONE]
    assert selector.config["custom_value"] is True

    user_input = _init_input(**{CONF_NOTIFY: [PHONE, " mobile_app_watch ", PHONE, " "]})
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"steps": DEFAULT_OPTIONS["steps"], "step_minutes": 2}
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options == {CONF_NOTIFY: [PHONE, "notify.mobile_app_watch"]}

    # What was chosen stays on the list, also when the app is not there right now.
    result = await hass.config_entries.options.async_init(entry.entry_id)
    selector = next(
        value for key, value in result["data_schema"].schema.items() if str(key) == "notifications"
    ).schema.schema[CONF_NOTIFY]
    assert selector.config["options"] == [PHONE, "notify.mobile_app_watch"]


def test_the_words() -> None:
    assert notify_service("mobile_app_phone") == PHONE
    assert notify_service(PHONE) == PHONE
    assert language_of("en-GB") == "en"
    assert language_of("nl_BE") == "nl"
    assert language_of("fr") == "en"
    assert language_of(None) == "en"
    today = local("2026-12-03 12:00:00").date()
    assert day_name("en", today, today) == "today"
    assert day_name("nl", today + timedelta(days=1), today) == "morgen"
    assert day_name("de", today + timedelta(days=4), today) == "Montag"
    assert day_name("en", today + timedelta(days=21), today) == "2026-12-24"
    assert on_day("nl", today + timedelta(days=4), today) == "op maandag"
    assert on_day("de", today + timedelta(days=1), today) == "morgen"
    assert on_day("en", today + timedelta(days=21), today) == "on 2026-12-24"
    assert text("de", "skip", day="morgen") == "Morgen auslassen"


def test_every_language_has_every_text() -> None:
    from custom_components.life_dashboard_wake.phrases import TEXTS

    assert set(TEXTS["nl"]) == set(TEXTS["en"]) == set(TEXTS["de"])
    for texts in TEXTS.values():
        for value in texts.values():
            assert "!" not in value
            assert value == value.strip()


def test_defaults_have_no_phones() -> None:
    assert DEFAULT_OPTIONS[CONF_NOTIFY] == []


async def test_saving_the_options_during_a_wake_up_clears_it(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, move_to: MoveTo, phone
) -> None:
    freezer.move_to(BEFORE)
    entry = await setup_wake(options={CONF_NOTIFY: [PHONE]})
    await move_to(WAKE)
    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_SNOOZE: 5})
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert status(hass) == "scheduled"
    assert cleared(phone[-1])
