"""What hassfest and the HACS validation look at, as far as it can be checked here.

CI runs the real ones; these catch the usual slips before a push: a manifest key out of
order, a text that exists in one language only, a service without a name, and the
dashes this project does not use.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest
import yaml

from custom_components.life_dashboard_wake.const import (
    CARD_FILENAME,
    DOMAIN,
    EVENT_FINISHED,
    EVENT_SKIPPED,
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STEP,
    EVENT_STOPPED,
    EVENTS,
    STATUSES,
    VERSION,
    WEEKDAYS,
)

ROOT = Path(__file__).parent.parent
INTEGRATION = ROOT / "custom_components" / DOMAIN
LANGUAGES = ("en", "nl", "de")
SERVICES = (
    "start",
    "stop",
    "snooze",
    "set_exception",
    "clear_exception",
    "set_vacation",
    "clear_vacation",
    "get_schedule",
    "skip_next",
    "unskip_next",
    "get_settings",
    "configure",
)


def _json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _keys(value: Any, prefix: str = "") -> set[str]:
    """Every path to a text in a translation file."""
    if not isinstance(value, dict):
        return {prefix}
    found: set[str] = set()
    for key, inner in value.items():
        found |= _keys(inner, f"{prefix}.{key}" if prefix else key)
    return found


def _texts(value: Any) -> list[str]:
    if isinstance(value, dict):
        return [text for inner in value.values() for text in _texts(inner)]
    return [value]


def test_manifest() -> None:
    manifest = _json(INTEGRATION / "manifest.json")
    assert manifest["domain"] == DOMAIN
    assert manifest["name"] == "Life Dashboard Wake"
    assert manifest["config_flow"] is True
    assert manifest["codeowners"] == ["@owen282000"]
    assert manifest["integration_type"] == "service"
    assert manifest["iot_class"] == "calculated"
    assert manifest["documentation"].startswith("https://github.com/owen282000/")
    assert manifest["issue_tracker"].endswith("/issues")
    assert manifest["version"] == VERSION == "0.4.0"
    # The card is served over http and loaded by the frontend when there is one.
    assert manifest["dependencies"] == ["http"]
    assert manifest["after_dependencies"] == ["frontend"]
    # hassfest wants domain and name first and the rest in alphabetical order.
    keys = list(manifest)
    assert keys[:2] == ["domain", "name"]
    assert keys[2:] == sorted(keys[2:])


def test_hacs() -> None:
    hacs = _json(ROOT / "hacs.json")
    assert hacs["name"] == "Life Dashboard Wake"
    assert hacs["zip_release"] is True
    assert hacs["filename"] == f"{DOMAIN}.zip"
    assert re.fullmatch(r"\d{4}\.\d+\.\d+", hacs["homeassistant"])


def test_strings_and_english_are_the_same() -> None:
    assert _json(INTEGRATION / "strings.json") == _json(INTEGRATION / "translations" / "en.json")


@pytest.mark.parametrize("language", LANGUAGES)
def test_every_language_has_every_text(language: str) -> None:
    strings = _json(INTEGRATION / "strings.json")
    translation = _json(INTEGRATION / "translations" / f"{language}.json")
    assert _keys(translation) == _keys(strings)
    for text in _texts(translation):
        assert isinstance(text, str) and text
        # hassfest refuses HTML, a URL and a space at either end of a translation.
        assert "<" not in text and ">" not in text
        assert "://" not in text
        assert text == text.strip()
    # And no description for a field that is not in the form, sections included.
    for flow in ("config", "options"):
        for step in translation[flow]["step"].values():
            for part in (step, *step.get("sections", {}).values()):
                assert set(part.get("data_description", {})) <= set(part.get("data", {}))


def test_only_the_three_languages_are_there() -> None:
    assert sorted(path.stem for path in (INTEGRATION / "translations").glob("*.json")) == sorted(
        LANGUAGES
    )


def test_every_service_is_described() -> None:
    services = yaml.safe_load((INTEGRATION / "services.yaml").read_text(encoding="utf-8"))
    strings = _json(INTEGRATION / "strings.json")["services"]
    icons = _json(INTEGRATION / "icons.json")["services"]
    assert set(services) == set(SERVICES)
    assert set(strings) == set(SERVICES)
    assert set(icons) == set(SERVICES)
    for name, service in services.items():
        assert strings[name]["name"]
        assert strings[name]["description"]
        assert set(strings[name]["fields"]) == set(service["fields"])
        for field in strings[name]["fields"].values():
            assert field["name"] and field["description"]
        # hassfest refuses a device filter on a target; the entity filter covers both.
        assert service["target"] == {"entity": {"integration": DOMAIN}}
        assert (
            service["fields"]["config_entry"]["selector"]["config_entry"]["integration"] == DOMAIN
        )


def test_every_entity_has_a_name_and_an_icon() -> None:
    strings = _json(INTEGRATION / "strings.json")["entity"]
    icons = _json(INTEGRATION / "icons.json")["entity"]
    assert set(strings["sensor"]) == {"next", "today", "status"}
    assert set(strings["switch"]) == {*WEEKDAYS, "skip_next"}
    assert set(strings["time"]) == set(WEEKDAYS)
    assert set(strings["sensor"]["status"]["state"]) == set(STATUSES)
    assert set(icons["sensor"]["status"]["state"]) == set(STATUSES)
    for platform, entities in strings.items():
        for key, entity in entities.items():
            assert entity["name"]
            assert key in icons[platform]
    # The master switch takes the name of the wake-up light itself.
    assert "enabled" in icons["switch"]
    # hassfest refuses a state icon that repeats the default.
    for entities in icons.values():
        for entity in entities.values():
            assert entity["default"] not in entity.get("state", {}).values()


def test_every_error_of_the_flows_has_a_text() -> None:
    strings = _json(INTEGRATION / "strings.json")
    assert set(strings["config"]["error"]) == {"name_required", "lights_required", "name_exists"}
    assert set(strings["options"]["error"]) == {"lights_required", "invalid_steps"}
    assert set(strings["options"]["step"]) == {"init", "presence_mode", "steps", "curve"}
    assert set(strings["config"]["step"]) == {
        "user",
        "presence_mode",
        "shared_lights",
        "reconfigure",
    }
    source = "".join(path.read_text(encoding="utf-8") for path in INTEGRATION.glob("*.py"))
    raised = (
        set(re.findall(r'_error\(\s*"(\w+)"', source))
        | set(re.findall(r'translation_key="(\w+)"', source))
        # What configure refuses the way Configure does, raised under the same key.
        | set(re.findall(r'SettingsError\(\w+, "(\w+)"\)', source))
    )
    assert raised | {"choose_a_wake", "wake_not_loaded"} == set(strings["exceptions"])
    # Home Assistant reads the text of an exception from its message, and shows the bare key
    # without one.
    for exception in strings["exceptions"].values():
        assert set(exception) == {"message"}


def test_the_events_are_named_after_the_domain() -> None:
    assert set(EVENTS) == {
        "life_dashboard_wake_started",
        "life_dashboard_wake_step",
        "life_dashboard_wake_finished",
        "life_dashboard_wake_stopped",
        "life_dashboard_wake_snoozed",
        "life_dashboard_wake_skipped",
    }


def test_the_docs_name_every_service_and_event() -> None:
    # The README stays short; the services and events are documented in docs/.
    docs = (ROOT / "README.md").read_text(encoding="utf-8") + "".join(
        page.read_text(encoding="utf-8") for page in sorted((ROOT / "docs").glob("*.md"))
    )
    for service in SERVICES:
        assert f"{DOMAIN}.{service}" in docs, service
    for event in (
        EVENT_STARTED,
        EVENT_STEP,
        EVENT_FINISHED,
        EVENT_STOPPED,
        EVENT_SNOOZED,
        EVENT_SKIPPED,
    ):
        assert event in docs, event


@pytest.mark.parametrize(
    ("language", "words"),
    [("en", ("ramp", "Ramp")), ("nl", ("trede", "Trede")), ("de", ("Stufe", "Verlauf"))],
)
def test_the_steps_are_called_steps(language: str, words: tuple[str, ...]) -> None:
    translation = _json(INTEGRATION / "translations" / f"{language}.json")
    for section in ("config", "options", "selector", "services", "exceptions", "issues"):
        for text in _texts(translation[section]):
            assert not any(word in text for word in words), text


def test_kelvin_is_explained_with_an_example() -> None:
    for language in LANGUAGES:
        translation = _json(INTEGRATION / "translations" / f"{language}.json")
        assert "2200 K" in translation["options"]["step"]["steps"]["description"]
        assert "4000 K" in translation["options"]["step"]["curve"]["description"]


def test_the_changelog_has_the_version_of_the_manifest() -> None:
    version = _json(INTEGRATION / "manifest.json")["version"]
    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    assert "## [Unreleased]" in changelog or f"## [{version}]" in changelog


def _tracked_text_files() -> list[Path]:
    skip = {".venv", ".git", "__pycache__", ".pytest_cache", ".ruff_cache", "www"}
    suffixes = {".py", ".json", ".yaml", ".yml", ".md", ".toml", ".txt", ".js"}
    return [
        path
        for path in ROOT.rglob("*")
        if path.is_file()
        and path.suffix in suffixes
        and not skip.intersection(path.relative_to(ROOT).parts)
    ]


def test_no_long_dashes_anywhere() -> None:
    dashes = (chr(0x2013), chr(0x2014))
    offenders = [
        str(path.relative_to(ROOT))
        for path in _tracked_text_files()
        if any(dash in path.read_text(encoding="utf-8") for dash in dashes)
    ]
    assert not offenders


def test_the_card_is_not_part_of_this_side_of_the_repository() -> None:
    # The card is built on its own branch; an empty stand-in must not ship from here.
    card = INTEGRATION / "www" / CARD_FILENAME
    assert not card.exists() or card.stat().st_size > 0
