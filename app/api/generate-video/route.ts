import { generateVideoWithHyperframes, GenerationError } from "@/lib/hyperframes";
import { scrapeMetadata } from "@/lib/scrape";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 300;

type JobRecord = {
  createdAt: string;
  status: "complete";
  thumbnailUrl?: string;
  url: string;
  videoUrl: string;
};

const generatedJobs = new Map<string, JobRecord>();

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
    const url = normalizeHttpUrl(body?.url);
    const jobId = crypto.randomUUID();
    const metadata = await scrapeMetadata(url);
    const result = await generateVideoWithHyperframes({ jobId, metadata, url });

    generatedJobs.set(jobId, {
      createdAt: new Date().toISOString(),
      status: "complete",
      thumbnailUrl: result.thumbnailUrl,
      url,
      videoUrl: result.videoUrl
    });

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

function normalizeHttpUrl(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RouteError("Paste a valid http or https URL first.", 400);
  }

  try {
    const parsed = new URL(value.trim());

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new RouteError("Only http and https URLs are supported.", 400);
    }

    return parsed.toString();
  } catch (error) {
    if (error instanceof RouteError) {
      throw error;
    }

    throw new RouteError("Paste a valid http or https URL first.", 400);
  }
}

function normalizeApiError(error: unknown) {
  if (error instanceof RouteError) {
    return error;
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
