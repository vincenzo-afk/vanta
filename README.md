# Vanta

> A fast, clean AI chat app that runs entirely on **free** AI models, with streaming answers, memory, web search, file understanding, and image generation.

[![CI](https://github.com/vincenzo-afk/vanta/actions/workflows/ci.yml/badge.svg)](https://github.com/vincenzo-afk/vanta/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

[Report a bug](https://github.com/vincenzo-afk/vanta/issues/new?template=bug_report.md) · [Request a feature](https://github.com/vincenzo-afk/vanta/issues/new?template=feature_request.md)

## Features

- **Free models only.** The model list is built live from OpenRouter's $0 models and the Gemini Flash free tier. Paid models never appear.
- **Auto model.** Picks the strongest available free model for each message (including vision-capable ones for images) and automatically falls back to the next one when a free model is rate-limited or busy.
- **Streaming answers** with a stop button, regenerate, edit-and-resend, copy, and Markdown rendering (tables, syntax-highlighted code with copy buttons, links).
- **Memory.**
  - Vanta remembers lasting facts you share ("remember that I'm vegetarian", "my name is Sam"), and the model can save facts it learns during a chat. Say "forget that …" to remove one.
  - Memories are used in every chat and can be viewed, added, or deleted in **Settings → Memory**.
  - Optionally, Vanta recalls relevant parts of your earlier chats.
- **Think mode** shows the model's reasoning on reasoning-capable models.
- **Web search** (free DuckDuckGo search with page extraction), with clickable sources.
- **Files.** Attach images, PDFs, and text documents by button, drag and drop, or paste.
- **Image generation** with FLUX.1 schnell on the Hugging Face free tier.
- **Chat history** in the sidebar: search (Ctrl+K), pin, rename, delete, and export. Everything is stored locally in your browser.
- **Personalization**: your name, details about you, custom instructions, and a response style.
- **Voice mode** at `/voice` (Gemini Live).

## Getting started

Requires Node.js 22+.

```bash
git clone https://github.com/vincenzo-afk/vanta.git
cd vanta
npm ci
cp .env.example .env.local   # then add at least one key below
npm run dev
```

Open http://localhost:3000.

### Configuration

All keys are free to obtain. You need at least one of the first two to chat.

| Variable | Enables | Get a free key |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | All of OpenRouter's free (`:free`) chat models | https://openrouter.ai/keys |
| `GOOGLE_AI_API_KEY` | Gemini Flash models on the free tier (vision + PDFs) | https://aistudio.google.com/apikey |
| `HF_TOKEN` | Image generation | https://huggingface.co/settings/tokens |
| `NEXT_PUBLIC_GOOGLE_AI_KEY` | Voice mode (browser-side; restrict by origin) | https://aistudio.google.com/apikey |

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/models` | Free models available with the configured keys (cached for 10 minutes). |
| `POST` | `/api/chat` | Streams a reply as newline-delimited JSON events: `meta`, `reasoning`, `delta`, `fallback`, `error`, `done`. |
| `POST` | `/api/search` | Free web search with page extraction. Body: `{ "query": "…" }`. |
| `POST` | `/api/image` | Generates an image. Body: `{ "prompt": "…" }`. |

## Project structure

```text
src/
├── app/
│   ├── page.tsx              # Chat page
│   ├── voice/page.tsx        # Voice mode
│   └── api/                  # chat, models, search, image
├── components/chat/          # Sidebar, messages, composer, model picker, settings, gallery
├── hooks/use-chat.ts         # Streaming, stop, regenerate, edit, memory, search, images
└── lib/
    ├── free-models.ts        # Free-model catalog and Auto ranking
    ├── memory.ts             # Memory extraction
    ├── useChatHistoryStore.ts
    └── vector-search.ts      # Local semantic recall of files and past chats
```

## Development

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Privacy and security

Chats, memories, and settings are stored only in your browser's localStorage. Messages are sent to the free model provider that answers them. Never commit `.env.local`. See [SECURITY.md](SECURITY.md) to report a vulnerability.

## License

[Apache License 2.0](LICENSE)
