import { getAuthenticatedRouteUser } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAppUrl } from "@/lib/video-pipeline/env";
import { generateScenesWithGroq } from "@/lib/video-pipeline/providers";
import { VideoScene } from "@/lib/video-pipeline/types";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type GenerateRequestBody = {
  productUrl?: unknown;
  prompt?: unknown;
  url?: unknown;
};

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedRouteUser(request);

    if (!user) {
      return NextResponse.json({ error: "You must be signed in to generate a video." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as GenerateRequestBody;
    const prompt = normalizePrompt(body.prompt);
    const productUrl = normalizeOptionalUrl(body.productUrl ?? body.url);
    const scenes = await generateScenesWithGroq({
      productUrl: productUrl || undefined,
      prompt: prompt || productUrl || "Create a short product promo video."
    });
    const jobId = await insertVideoJob(user.id, scenes);

    kickOffAssetResolution(request, jobId, user.accessToken);

    return NextResponse.json(
      {
        jobId,
        status: "pending"
      },
      { status: 202 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not start video generation." },
      { status: 500 }
    );
  }
}

async function insertVideoJob(userId: string, scenes: VideoScene[]) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("video_jobs")
    .insert({
      scenes,
      status: "pending",
      user_id: userId
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not create video job.");
  }

  return String(data.id);
}

function kickOffAssetResolution(request: NextRequest, jobId: string, accessToken?: string) {
  const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin || getAppUrl();
  const url = new URL(`/api/jobs/${jobId}/resolve-assets`, baseUrl);
  const headers: HeadersInit = {
    "Content-Type": "application/json"
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  void fetch(url.toString(), {
    body: JSON.stringify({}),
    headers,
    method: "POST"
  }).catch((error) => {
    console.error("Asset resolution kick-off failed", error);
  });
}

function normalizePrompt(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, 1500);
}

function normalizeOptionalUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  try {
    const parsed = new URL(value.trim());

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid URL protocol.");
    }

    return parsed.toString();
  } catch {
    throw new Error("Product URL must be a valid http or https URL.");
  }
}
