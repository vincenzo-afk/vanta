# Contributing to Vanta

Thank you for helping improve Vanta. Contributions should be focused, reproducible, and consistent with the existing Next.js and TypeScript structure.

## Development setup

```bash
git clone https://github.com/vincenzo-afk/vanta.git
cd vanta
npm ci
cp .env.example .env.local
npm run dev
```

Add only the provider credentials required for the feature you are testing. Never commit `.env.local`, API keys, tokens, or personal data.

## Workflow

Create a feature branch from `main`, make a focused change, and open a pull request. Use a branch name that describes the change, such as `feat/model-routing`, `fix/voice-settings`, or `docs/readme`.

Before opening a pull request, run the repository checks:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The project does not currently contain an automated test suite, so include manual verification steps for behavior changes. Update the README or other documentation when commands, configuration, routes, or user-facing behavior change.

## Pull requests

Describe the motivation, implementation, testing performed, documentation impact, breaking changes, and security impact. Use the repository pull-request template and include screenshots or recordings when they clarify a UI change.

## Code style

Follow the existing TypeScript, React, Next.js App Router, and Tailwind CSS conventions. Prefer explicit types at API boundaries, validate untrusted request data, and keep provider credentials on the server whenever the integration allows it.

## Commit messages

Use concise, imperative commit messages. Conventional Commit prefixes such as `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, and `security:` are recommended.

## Code of Conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report unacceptable behavior privately to the maintainer.
