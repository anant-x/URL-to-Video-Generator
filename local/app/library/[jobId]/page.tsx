import { createSupabaseServerClient } from "@/lib/supabase/server";
import { VideoJob } from "@/lib/video-pipeline/types";
import Link from "next/link";
import { JobRealtimeClient } from "./JobRealtimeClient";

export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: { jobId: string } }) {
  const state = await loadJob(params.jobId);

  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto w-full max-w-6xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/library">
            Library
          </Link>
          <Link className="text-sm font-semibold text-[#1f7a4b] hover:text-[#17633c]" href="/generate">
            New video
          </Link>
        </div>

        {state.error ? (
          <div className="rounded-2xl border border-[#edc8b8] bg-[#fff6f1] p-5 text-sm text-[#7d2d12]">
            {state.error}
          </div>
        ) : null}

        {state.job ? <JobRealtimeClient initialJob={state.job} /> : null}
      </section>
    </main>
  );
}

async function loadJob(jobId: string): Promise<{ error: string; job: VideoJob | null }> {
  try {
    const supabase = createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      return { error: "Sign in with Supabase Auth to view this video job.", job: null };
    }

    const { data, error } = await supabase.from("video_jobs").select("*").eq("id", jobId).single();

    if (error || !data) {
      return { error: "Video job not found.", job: null };
    }

    return { error: "", job: data as VideoJob };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not load job.",
      job: null
    };
  }
}
