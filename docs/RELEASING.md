# Releasing

The steps for the first public release, 0.2.0, and what changes for every release after it.

## Before the repository goes public

- [ ] `main` has the integration and the card of 0.2.0, and the tests, hassfest and HACS pass on it.
- [ ] `manifest.json` says `"version": "0.2.0"`, and `CHANGELOG.md` has a `## [0.2.0]` section with the date.
- [ ] The README screenshots are the ones of 0.2.0 and the README matches the option names in `strings.json`.
- [ ] Nothing in the history that should stay private: `git log -p` over the README, docs and tests for home network addresses, entity ids of the own house and tokens.

## Making it public

- [ ] Settings > General > Danger zone > Change visibility > Public.
- [ ] A description, such as "A wake-up light for Home Assistant: your lights come on slowly at your wake time, with a card for your week", and the website `https://owen282000.com/life-dashboard/`.
- [ ] Topics: `home-assistant`, `hacs`, `homeassistant-custom-component`, `wake-up-light`, `sunrise-alarm`, `life-dashboard`.
- [ ] Issues and Discussions on. The issue forms and SUPPORT.md link to Discussions.
- [ ] Private vulnerability reporting on (Settings > Code security), which SECURITY.md and the issue forms point to.
- [ ] Branch protection on `main` with the checks of `tests.yml` and `validate.yml` required.

## HACS validation

- [ ] Run **Validate** by hand (Actions > Validate > Run workflow) now that the repository is public. The HACS action reads the description, the topics and the issues setting from GitHub, so it only passes after the steps above.
- [ ] If the HACS check fails on brands: Home Assistant shows the icon from `custom_components/life_dashboard_wake/brand/`, but an older HACS action may still look in home-assistant/brands. Then add `custom_integrations/life_dashboard_wake/` with `icon.png` and `icon@2x.png` from the brand folder there in a pull request, or wait for the action to accept the brand folder.

## Tag 0.2.0

- [ ] Create a release on GitHub with the tag `0.2.0` (no `v`), the title `0.2.0` and the `## [0.2.0]` section of the changelog as the notes.
- [ ] The **Release zip** workflow attaches `life_dashboard_wake.zip`. Check it is there and holds the integration's files at its root, `brand/` and `www/` included.
- [ ] Add the repository as a custom repository in your own HACS, install 0.2.0 from it, restart, and check the icon on the integration's page, the card in the card picker and one morning in trial mode.

## The HACS default list

- [ ] Wait until 0.2.0 is out, the checks are green and the repository has been public for a few days.
- [ ] Fork hacs/default, add `owen282000/life-dashboard-wake` to the `integration` file in alphabetical order, and open the pull request with the template filled in. Their bot runs the same checks.
- [ ] Once it is merged: change the HACS badge in the README from Custom to Default, and drop the custom repository steps from the install section.

## The family row in the other repositories

- [ ] Copy `docs/family/wake-dark.png` and `wake-light.png` into `docs/family/` of every Life Dashboard repository that has the row: life-dashboard-ha, the cards, the apps and the stack.
- [ ] Add the Wake tile at the end of the cards group in each README, linking to this repository, and `Wake` at the end of the line between the `life-dashboard:nav` markers.
- [ ] Add the `wake` part from `docs/brand/family-card.html` here to `docs/brand/family-card.html` and `render-family.sh` in life-dashboard-ha, so the next render keeps it.

## Every later release

1. Move `## [Unreleased]` in `CHANGELOG.md` to the new version with the date.
2. Set the same version in `manifest.json`. The release workflow refuses a tag that differs from it.
3. Publish a release with the version as the tag. The workflow attaches the zip.
4. Rendered the icon again? `sh docs/brand/render-brand.sh` from the repository root, and commit the PNGs with the SVG.
