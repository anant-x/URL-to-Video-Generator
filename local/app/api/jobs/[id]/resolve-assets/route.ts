import { getAuthenticatedRouteUser } from "@/lib/supabase/auth";
import { resolveAssetsForJob } from "@/lib/video-pipeline/jobs";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedRouteUser(request);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const job = await resolveAssetsForJob(params.id, user.id);

    return NextResponse.json({
      jobId: job.id,
      status: job.status
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not resolve scene assets." },
      { status: 500 }
    );
  }
}
