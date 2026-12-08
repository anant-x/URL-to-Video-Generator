# URL to Video Generator

A Next.js MVP that turns a product or website URL into a 30-second vertical promotional video.

## How It Works

```text
Product or website URL
        ↓
Bounded title and description extraction
        ↓
Groq promo plan and voice-over script
        ↓
HyperFrames remote render
        or
Remotion + ElevenLabs/local TTS fallback
        ↓
Playable 9:16 MP4 result
```

## Features

- Accepts HTTPS product or website URLs from explicitly approved origins
- Extracts the page title and description without handing external images to the renderer
- Generates a hook, three value propositions, CTA, and voice-over with Groq
- Renders through HyperFrames when an MCP token is configured
- Falls back to a local Remotion renderer when HyperFrames is not configured
- Uses ElevenLabs for speech, with a macOS `say` fallback for local development
- Falls back from Remotion to FFmpeg scene rendering when needed
- Returns a playable generated video and optional thumbnail in the web UI

## Tech Stack

| Layer | Technology |
| --- | --- |
| Web application | Next.js 14 App Router, React 18, TypeScript |
| Styling | Tailwind CSS |
| Script generation | Groq Responses API |
| Remote rendering | HyperFrames MCP |
| Local rendering | Remotion 4 and FFmpeg fallback |
| Voice-over | ElevenLabs or macOS `say` |

## Requirements

- Node.js 20 or later
- pnpm
- A Groq API key
- One rendering path:
  - HyperFrames MCP token for remote rendering, or
  - local Remotion dependencies and a supported browser/runtime
- ElevenLabs key for portable local voice-over generation
- FFmpeg and Python/Pillow for the deepest local fallback path

## Quick Start

Use a product page you control or have permission to process. Configure `GROQ_API_KEY` and choose the remote or local rendering path before trying a generation; see [Rendering modes](#rendering-modes).

```bash
git clone https://github.com/anant-x/URL-to-Video-Generator.git
cd URL-to-Video-Generator
pnpm install
cp .env.example .env.local
pnpm dev
```

In `.env.local`, set `ALLOWED_SOURCE_ORIGINS` to the exact public HTTPS origins you control or trust, such as `https://www.example.com`. The hostname must match exactly; use the final canonical URL if the page redirects. Open [http://localhost:3000](http://localhost:3000).

For a stable production-style local server that builds first and looks for an available port starting at `3100`:

```bash
pnpm dev:stable
```

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `ALLOWED_SOURCE_ORIGINS` | Yes | Comma-separated list of trusted public HTTPS origins; blank denies all sources |
| `GROQ_API_KEY` | Yes | Promo plan and script generation |
| `GROQ_MODEL` | No | Groq model override; defaults to `openai/gpt-oss-120b` |
| `HYPERFRAMES_MCP_TOKEN` | Remote rendering | OAuth token for HyperFrames MCP |
| `ELEVENLABS_API_KEY` | Local voice-over | ElevenLabs text-to-speech key |
| `ELEVENLABS_MODEL_ID` | No | ElevenLabs model override |
| `ELEVENLABS_VOICE_ID` | No | ElevenLabs voice selection |
| `MACOS_TTS_VOICE` | No | Voice used by the macOS local fallback |
| `FFMPEG_PATH` | No | Explicit local FFmpeg binary path |
| `PYTHON_PATH` | No | Explicit Python/Pillow runtime path |
| `APP_HOST` | No | Stable-server host; defaults to `127.0.0.1` |
| `APP_PORT` | No | Preferred stable-server port; defaults to `3100` |
| `NEXT_DIST_DIR` | No | Alternate Next.js build directory |

The local fallback is macOS-oriented because it can use `/usr/bin/say` and system font paths. For a hosted deployment, configure HyperFrames and a supported voice-over path.

## API

### `POST /api/generate-video`

Request:

```json
{
  "url": "https://example.com/product"
}
```

Successful response:

```json
{
  "jobId": "uuid",
  "status": "complete",
  "thumbnailUrl": null,
  "videoUrl": "/generated/example.mp4"
}
```

The request can take several minutes; the route is configured with a 300-second maximum duration.

## Rendering Modes

### HyperFrames mode

When `HYPERFRAMES_MCP_TOKEN` is present, Groq calls the HyperFrames MCP server and extracts the returned video and thumbnail URLs.

### Local mode

Without a HyperFrames token, the application:

1. Generates a structured promo plan with Groq.
2. Creates voice-over audio with ElevenLabs or local macOS speech.
3. Attempts a Remotion render.
4. Falls back to Python/Pillow scenes plus FFmpeg if Remotion fails.
5. Writes the MP4 under `public/generated/`.

## Project Structure

```text
.
├── app/
│   ├── api/generate-video/route.ts  # Generation endpoint
│   └── page.tsx                     # Web interface
├── components/                      # Form, loading, and result UI
├── lib/
│   ├── scrape.ts                    # Metadata extraction
│   └── hyperframes.ts               # Generation and fallback orchestration
├── remotion/                         # Product-promo composition
├── scripts/
│   ├── dev-server.mjs               # Stable local server
│   └── render-remotion.mjs          # MP4 renderer
└── .env.example                     # Configuration template
```

## Validation

```bash
# Node 22.18+ for the unit tests
node --test tests/*.test.mjs
pnpm exec tsc --noEmit
NEXT_DIST_DIR=.next-build pnpm build
```

## Production and Security Notes

- Never commit `.env.local`, API keys, or HyperFrames OAuth tokens.
- Protect the generation endpoint with authentication and rate limits before public deployment.
- Only add origins whose DNS and hosting you trust; the metadata fetch does not follow redirects. Block access from the application runtime to private network destinations as defense in depth.
- Do not submit private, signed, or sensitive links. Source URLs and bounded page text are sent to the configured generation provider. Do not treat model instructions as a network security control.
- Files under `public/generated/` need external object storage for multi-instance or durable hosting.
- Review generated claims, imagery rights, and voice-over content before publishing marketing videos.

## License

No open-source license has been selected yet. Until a license file is added, the repository remains all rights reserved by its owner.
