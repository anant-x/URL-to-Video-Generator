import { synthesizeElevenLabsSpeech } from "@/lib/video-pipeline/elevenlabs";
import { getJob } from "@/lib/video-pipeline/jobs";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string; sceneIndex: string } }
) {
  try {
    const secret = process.env.CREATOMATE_WEBHOOK_SECRET?.trim();

    if (!secret || request.nextUrl.searchParams.get("secret") !== secret) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const sceneIndex = Number(params.sceneIndex);

    if (!Number.isInteger(sceneIndex) || sceneIndex < 0) {
      return NextResponse.json({ error: "Invalid scene index." }, { status: 400 });
    }

    const job = await getJob(params.id);
    const scene = job.scenes[sceneIndex];

    if (!scene) {
      return NextResponse.json({ error: "Scene not found." }, { status: 404 });
    }

    const audio = await synthesizeElevenLabsSpeech(scene.query_or_script || scene.text);

    return new Response(audio, {
      headers: {
        "Cache-Control": "private, max-age=3600",
        "Content-Type": "audio/mpeg"
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Voiceover generation failed." },
      { status: 500 }
    );
  }
}
