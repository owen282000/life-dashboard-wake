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
    EVENT_SNOOZED,
    EVENT_STARTED,
    EVENT_STOPPED,
    STATUSES,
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
    assert re.fullmatch(r"\d+\.\d+\.\d+", manifest["version"])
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
    # And a description for a field that is not in the form.
    for flow in ("config", "options"):
        for step in translation[flow]["step"].values():
            assert set(step.get("data_description", {})) <= set(step["data"])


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
    assert set(strings["switch"]) == set(WEEKDAYS)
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
    assert set(strings["options"]["step"]) == {"init", "steps", "curve"}
    source = (INTEGRATION / "__init__.py").read_text(encoding="utf-8")
    assert set(re.findall(r'_error\(\s*"(\w+)"', source)) | {
        "choose_a_wake",
        "wake_not_loaded",
    } == set(strings["exceptions"])


def test_the_events_are_named_after_the_domain() -> None:
    assert {EVENT_STARTED, EVENT_FINISHED, EVENT_STOPPED, EVENT_SNOOZED} == {
        "life_dashboard_wake_started",
        "life_dashboard_wake_finished",
        "life_dashboard_wake_stopped",
        "life_dashboard_wake_snoozed",
    }


def test_the_readme_names_every_service_and_event() -> None:
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    for service in SERVICES:
        assert f"{DOMAIN}.{service}" in readme
    for event in (EVENT_STARTED, EVENT_FINISHED, EVENT_STOPPED, EVENT_SNOOZED):
        assert event in readme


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
