## What does this PR do?

<!-- A short description of the change and the motivation behind it. -->

## Checklist

- [ ] Tests pass (`.venv/bin/python -m pytest`) and ruff is clean
      (`ruff check custom_components tests && ruff format --check custom_components tests`)
- [ ] User-facing text lives in `strings.json` and `translations/en.json`, which stay
      identical, and is added to `translations/nl.json` and `translations/de.json`
- [ ] An entry under `## [Unreleased]` in `CHANGELOG.md`, unless this changes nothing a
      user would notice
- [ ] Anything about time has a test with a fixed clock
- [ ] README updated if behavior or configuration changed
