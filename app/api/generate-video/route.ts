import { generateVideoWithHyperframes, GenerationError } from "@/lib/hyperframes";
import { scrapeMetadata } from "@/lib/scrape";
import { parseSourceUrl, SourceUrlError } from "@/lib/source-policy";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
    const source = parseSourceUrl(body?.url);
    const url = source.toString();
    const jobId = crypto.randomUUID();
    const metadata = await scrapeMetadata(source);
    const result = await generateVideoWithHyperframes({ jobId, metadata, url });

    return NextResponse.json({
      jobId,
      status: "complete",
      thumbnailUrl: result.thumbnailUrl ?? null,
      videoUrl: result.videoUrl
    });
  } catch (error) {
    const apiError = normalizeApiError(error);

    return NextResponse.json(
      {
        error: apiError.message,
        status: "error"
      },
      { status: apiError.statusCode }
    );
  }
}

function normalizeApiError(error: unknown) {
  if (error instanceof SourceUrlError) {
    return new RouteError(error.message, 400);
  }

  if (error instanceof GenerationError) {
    return new RouteError(error.message, error.statusCode);
  }

  return new RouteError("Video generation failed. Please try again.", 500);
}

class RouteError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "RouteError";
  }
}
