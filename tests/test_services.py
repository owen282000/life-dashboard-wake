"""Which wake-up light a service call is meant for."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr

from custom_components.life_dashboard_wake.const import DOMAIN

from .conftest import SetupWake, local

SERVICES = (
    "start",
    "stop",
    "snooze",
    "set_exception",
    "clear_exception",
    "set_vacation",
    "clear_vacation",
)


def status(hass: HomeAssistant, name: str) -> str:
    found = hass.states.get(f"sensor.{name}_status")
    assert found is not None
    return found.state


async def call(hass: HomeAssistant, service: str, **data: Any) -> None:
    await hass.services.async_call(DOMAIN, service, data, blocking=True)
    await hass.async_block_till_done()


async def test_all_services_are_registered(hass: HomeAssistant, freezer, setup_wake) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    assert set(hass.services.async_services_for_domain(DOMAIN)) == set(SERVICES)


async def test_one_wake_up_light_needs_no_target(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    await call(hass, "start")
    assert status(hass, "wake") == "ramping"


async def test_two_wake_up_lights_need_a_choice(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    bedroom = await setup_wake(title="Bedroom")
    kids = await setup_wake(title="Kids", lights={"light.kids": {}})
    assert hass.states.get("switch.bedroom") is not None
    assert hass.states.get("time.kids_monday") is not None

    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start")
    assert raised.value.translation_key == "choose_a_wake"

    # By config entry.
    await call(hass, "start", config_entry=kids.entry_id)
    assert status(hass, "kids") == "ramping"
    assert status(hass, "bedroom") == "scheduled"
    await call(hass, "stop", config_entry=kids.entry_id)

    # By one of its entities.
    await call(hass, "start", entity_id="sensor.bedroom_status")
    assert status(hass, "bedroom") == "ramping"
    assert status(hass, "kids") == "scheduled"
    await call(hass, "stop", entity_id="switch.bedroom")
    assert status(hass, "bedroom") == "scheduled"

    # By its device.
    device = dr.async_get(hass).async_get_device(identifiers={(DOMAIN, kids.entry_id)})
    assert device is not None
    await call(hass, "set_exception", device_id=device.id, date="2026-12-04", skip=True)
    assert hass.states.get("sensor.kids_next").attributes["exceptions"] == [
        {"date": "2026-12-04", "skip": True}
    ]
    assert hass.states.get("sensor.bedroom_next").attributes["exceptions"] == []

    # Both at once.
    await call(hass, "start", entity_id=["switch.bedroom", "switch.kids"])
    assert status(hass, "bedroom") == "ramping"
    assert status(hass, "kids") == "ramping"
    assert bedroom.entry_id != kids.entry_id


async def test_a_target_that_is_no_wake_up_light_is_refused(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    await setup_wake()
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start", config_entry="nothing")
    assert raised.value.translation_key == "wake_not_loaded"
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "start", entity_id="light.night_lamp_left")
    assert raised.value.translation_key == "wake_not_loaded"
    assert status(hass, "wake") == "scheduled"


async def test_a_wake_up_light_that_is_unloaded_is_refused(
    hass: HomeAssistant, freezer, setup_wake: SetupWake
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    with pytest.raises(ServiceValidationError) as raised:
        await call(hass, "stop")
    assert raised.value.translation_key == "wake_not_loaded"


async def test_removing_a_wake_up_light_removes_what_it_stored(
    hass: HomeAssistant, freezer, setup_wake: SetupWake, storage: dict[str, Any]
) -> None:
    freezer.move_to(local("2026-12-03 18:00:00"))
    entry = await setup_wake()
    assert await hass.config_entries.async_unload(entry.entry_id)
    key = f"{DOMAIN}.{entry.entry_id}"
    assert storage[key]["data"]["schedule"]["days"]["0"] == {"time": "07:00:00", "enabled": True}
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert key not in storage
