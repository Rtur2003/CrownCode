# Security Policy

## Supported Version

The site runs the latest commit of the default branch, and only that version gets security fixes.
There are no maintained older releases.

## Reporting a Vulnerability

Please do not open a public issue for a vulnerability. Use one of these instead:

- **Email:** <security@hasan-arthur-altuntas.xyz>
- **GitHub:** [report it privately](https://github.com/Rtur2003/CrownCode/security/advisories/new) (needs a GitHub account)
- **Being exploited right now:** <urgent-security@hasan-arthur-altuntas.xyz>

Write in English or Turkish. These details help:

- what is affected: a page, an API endpoint or a file
- the steps to reproduce it, with a request or a screenshot if you have one
- what an attacker could do with it

Please test only with your own account and data, and do not disturb the service for others.

## What Happens Next

One person maintains CrownCode, so there is no guaranteed response time. Reports are read and
answered as soon as possible, the most serious first.

Please give us the chance to fix the problem before you publish it. We agree on a date with you and
name you in the advisory if you want that. There is no bug bounty.

## What Is in Place

- **Headers:** pages are sent with a Content Security Policy, HSTS, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, a referrer policy and a permissions policy.
- **Uploads:** audio files for analysis are limited to 30 MB and to a list of file types.
- **Rate limits:** the FL-MCP licence API limits requests per address, key and account.
- **Dependencies:** every pull request to the default branch runs a Trivy scan and `npm audit`, which
  fails on high or critical problems in what we ship. Dependabot looks for updates weekly.
- **Secrets:** GitHub secret scanning and push protection are on for this repository.

If you see that one of these does not hold, that is worth a report too.

## For Contributors

- Never commit keys or tokens; use environment variables.
- Validate input on the server, not only in the browser.
- Use parameterised database queries.
- Add a test when you fix a security problem.

Last updated: January 2027
