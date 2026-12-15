import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { updateJob, verifyCreatomateWebhook } from "@/lib/video-pipeline/jobs";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type CreatomateWebhookPayload = {
  error?: string | { message?: string };
  id?: string;
  metadata?: string;
  output_url?: string;
  render_id?: string;
  status?: string;
  url?: string;
};

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  try {
    if (!verifyCreatomateWebhook(request, rawBody)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as CreatomateWebhookPayload | CreatomateWebhookPayload[];
    const render = Array.isArray(payload) ? payload[0] : payload;
    const renderId = render.render_id || render.id;
    const jobId = request.nextUrl.searchParams.get("jobId") || render.metadata || null;

    if (!renderId && !jobId) {
      return NextResponse.json({ error: "Webhook did not include a render id or job metadata." }, { status: 400 });
    }

    const job = await findJobForRender({ jobId, renderId });
    const status = String(render.status || "").toLowerCase();
    const finalUrl = render.url || render.output_url || null;

    if (["succeeded", "success", "complete", "completed", "done"].includes(status) && finalUrl) {
      await updateJob(job.id, {
        error: null,
        final_url: finalUrl,
        status: "done"
      });
      return NextResponse.json({ ok: true, status: "done" });
    }

    if (["failed", "failure", "error"].includes(status)) {
      await updateJob(job.id, {
        error: extractWebhookError(render),
        status: "failed"
      });
      return NextResponse.json({ ok: true, status: "failed" });
    }

    return NextResponse.json({ ok: true, status: job.status });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Creatomate webhook failed." },
      { status: 500 }
    );
  }
}

async function findJobForRender(input: { jobId: string | null; renderId?: string }) {
  const supabase = createSupabaseAdminClient();
  let query = supabase.from("video_jobs").select("*").limit(1);

  if (input.jobId) {
    query = query.eq("id", input.jobId);
  } else if (input.renderId) {
    query = query.eq("creatomate_render_id", input.renderId);
  } else {
    throw new Error("Creatomate webhook is missing a render id.");
  }

  const { data, error } = await query.single();

  if (error || !data) {
    throw new Error("Video job not found for Creatomate webhook.");
  }

  return data;
}

function extractWebhookError(render: CreatomateWebhookPayload) {
  if (typeof render.error === "string") {
    return render.error;
  }

  return render.error?.message || "Creatomate render failed.";
}
