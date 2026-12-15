# URL to Video Generator

Next.js MVP that turns a product or website URL into a short vertical promo video.

## What It Does

- Scrapes title, description, and hero image metadata from a URL.
- Uses Groq to generate a promo plan and script.
- Uses ElevenLabs for realistic voiceover.
- Uses Remotion to render a 30-second 9:16 MP4.
- Keeps a stable local server on port `3100` to avoid conflicts with other apps.

## Local Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev:stable
```

Open:

```text
http://127.0.0.1:3100
```

## Required Environment Variables

See `.env.example` for the full list.

- `GROQ_API_KEY`
- `ELEVENLABS_API_KEY`
- Optional: `HYPERFRAMES_MCP_TOKEN`

## Validation

```bash
NEXT_DIST_DIR=.next-build pnpm build
```
