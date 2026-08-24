# Security Policy

## Supported version

The repository currently publishes version `0.1.0`. Security fixes are applied to the current `main` branch.

## Reporting a vulnerability

Please report suspected vulnerabilities privately to `itsmebk2007@gmail.com` with the subject line `Vanta security report`. Do not open a public issue for an unpatched vulnerability.

Include a description of the issue, affected route or file, reproducible steps, potential impact, and any suggested mitigation. Redact API keys, tokens, personal information, and other secrets from the report.

After submitting a report, avoid public disclosure until the maintainer has had an opportunity to investigate and publish an appropriate fix or advisory. No response-time or support-level guarantee is made by this policy.

## Secret handling

All provider credentials must be supplied through environment variables. `.env.local` is ignored by Git, and `.env.example` contains names only. If a credential is exposed, revoke it with the provider immediately and replace it through the deployment or local secret store.
