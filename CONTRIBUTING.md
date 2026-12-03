# Contributing

Thanks for your interest in improving Life Dashboard Wake.

## Getting started

```sh
python3.13 -m venv .venv
.venv/bin/pip install -r requirements_test.txt
.venv/bin/python -m pytest
```

The tests run against the Home Assistant version that
`pytest-homeassistant-custom-component` pins; nothing needs a running Home Assistant.

## Development guidelines

- **Run the tests and ruff** before opening a PR:

  ```sh
  .venv/bin/python -m pytest
  .venv/bin/ruff check custom_components tests
  .venv/bin/ruff format --check custom_components tests
  ```

  CI also runs hassfest and the HACS validation, so a manifest key out of order or HTML in
  `strings.json` fails there. `tests/test_meta.py` catches most of that before a push.
- **Anything about time gets a test with a fixed clock.** The tests run in
  Europe/Amsterdam with the `freezer` fixture; `move_to` in `tests/conftest.py` moves the
  clock and lets the timers that are due fire. A wake time, midnight and both changes of
  the clocks each have a test to copy.
- **Keep pure logic free of Home Assistant imports.** `schedule.py` and `ramp.py` are
  plain Python with plain tests; the planner and the run are in `alarm.py`, the rest is
  glue. Follow that split.
- **User-facing text lives in `strings.json`**, mirrored in `translations/en.json`; the
  two files stay identical, and `translations/nl.json` and `translations/de.json` carry
  the same keys. More translations are welcome as `translations/<locale>.json`.
- **Entity ids and the names of services, events and attributes are what automations
  build on.** Add to them freely; changing one needs a good reason and a line in the
  changelog.
- **The card** lives in `custom_components/life_dashboard_wake/www/` as a single file the
  integration serves and loads by itself.
- **Commit messages** follow the style in the history: `feat:`, `fix:`, `docs:`, `ci:`,
  `build:`, `test:`, `refactor:`, with a subject that says what changed for a user.

## Releasing

Versions are strict semver (`X.Y.Z`) and live in three places that must agree: the
`version` in `manifest.json`, the section in `CHANGELOG.md`, and the git tag, which is the
version without a prefix. A GitHub release on the tag is what HACS offers to users.

HACS installs `life_dashboard_wake.zip` from the release (`zip_release` in `hacs.json`).
The `Release zip` workflow builds and attaches it when a release is published, and fails
when the manifest version does not match the tag.

## Opening a pull request

1. Create a feature branch
2. Make your changes, with tests where it makes sense
3. Make sure the tests and ruff pass
4. Open a PR describing what changed and why

Small, focused PRs are much easier to review than big ones. When in doubt, open an issue
first to discuss the direction.
