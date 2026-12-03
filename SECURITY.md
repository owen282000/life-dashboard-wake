# Security policy

Life Dashboard Wake switches lights in your home at the times you set. It runs entirely
inside Home Assistant: it talks to no server, has no account and stores no secrets. This
page explains how to [report a security problem](#reporting-a-vulnerability) and
[what is in scope](#scope).

## Supported versions

Only the latest release receives security fixes.

| Version | Supported |
| ------- | --------- |
| Latest release | Yes |
| Older versions | No |

## Reporting a vulnerability

Please do not open a public issue for a security vulnerability.

Report it through [GitHub's private vulnerability reporting](https://github.com/owen282000/life-dashboard-wake/security/advisories/new)
for this repository. If you do not have a GitHub account, email owen282000@hotmail.com
instead, with "Security" in the subject.

Useful in a report: the integration version, the Home Assistant version, what an attacker
needs (a position on the network, a user account in Home Assistant), and the steps to
reproduce it.

### What happens next

- You get a reply within 7 days, confirming the report and saying whether it is in scope.
- The target for a fix depends on severity: a release within 14 days for a problem that
  lets someone without an account control lights or read the schedule, within 30 days for
  a moderate problem, and in a regular release for a minor one. If a fix needs longer, you
  hear why and when to expect it.
- The fix is published as a
  [GitHub security advisory](https://github.com/owen282000/life-dashboard-wake/security/advisories)
  once the release is out, with a CVE where one applies.
- You are credited in the advisory and the changelog by the name you choose, unless you
  prefer not to be named.

The project has one maintainer and no bug bounty.

## Scope

Reports about any of these are especially welcome:

- **The card file.** The integration serves one static file,
  `/life_dashboard_wake/life-dashboard-wake-card.js`, without a login, as Home Assistant
  does for every dashboard card. Anything else that can be read through that path, or a
  way to make the integration serve another file, is a vulnerability.
- **The card itself.** A way to make it run a script or show markup that came from an
  entity name, an attribute or a service response.
- **Services and events.** A way to start, stop or change a wake-up light without being
  allowed to call services in Home Assistant, or an event that carries more than the name
  of the wake-up light, the wake time and the reason.
- **Storage and diagnostics.** The schedule in `.storage` or the diagnostics file reaching
  someone who is not an administrator.

Out of scope: problems that need administrator access to Home Assistant or to its
`config/.storage` folder, the lights and the integrations that control them, and Home
Assistant itself, which has its own
[security policy](https://www.home-assistant.io/security/).
