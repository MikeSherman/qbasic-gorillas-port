# Security Policy

## Reporting a vulnerability

Please report security problems privately. Do not open a public issue.

Use GitHub private vulnerability reporting: on the repository page, open the **Security** tab
and choose **Report a vulnerability**
([how it works](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)).
If that option is not available, contact the repository owner,
[@MikeSherman](https://github.com/MikeSherman), through GitHub.

Include what you found, the steps to reproduce it, and the commit you tested. This is a
single-maintainer hobby project; expect an acknowledgement within about a week and no
guaranteed fix time.

## Scope

The code is a browser game and a set of local developer tools (Node scripts and Windows
PowerShell scripts that launch QB64 and DOSBox-X). It has no server, accounts or network
services. Relevant reports include a vulnerability in the page or in a script that processes
untrusted input, and secrets or private files committed by mistake.

## Supported versions

The latest release and `main` get fixes. Older 0.x releases do not. This section is updated at each release. What 1.x promises, and what it does not, is in [docs/stability.md](docs/stability.md).

| Version | Supported |
|---|---|
| `main` (unreleased changes after 0.4.1) | yes |
| `0.4.1` (signed tag `0.4.1`, 2026-12-09, needs Node 26 or newer) | yes, it is the latest release |
| `0.4.0` (signed tag `0.4.0`, 2026-12-09) | no, upgrade to 0.4.1 |
| `0.3.0` (signed tag `0.3.0`, 2026-12-09) | no, upgrade to 0.4.1 |
| `0.2.0` (signed tag `0.2.0`, 2026-11-30) | no, upgrade to 0.4.1 |
| `0.1.0` (first release, signed tag `0.1.0`, 2026-11-29) | no, upgrade to 0.4.1 |

Fixes land on `main` first and go into the next release. Older 0.x releases are not
back-ported. Release history is in
[`CHANGELOG.md`](CHANGELOG.md).
