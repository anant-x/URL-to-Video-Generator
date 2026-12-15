import { createSupabaseServerClient } from "@/lib/supabase/server";
import { VideoJob } from "@/lib/video-pipeline/types";
import { Film, Plus, Video } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const state = await loadLibraryState();

  return (
    <main className="min-h-screen px-4 py-10 text-[#17201c] sm:px-6">
      <section className="mx-auto w-full max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#9a5b13]">Library</p>
            <h1 className="mt-1 text-3xl font-semibold">Video jobs</h1>
          </div>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1f7a4b] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#17633c]"
            href="/generate"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New video
          </Link>
        </div>

        {state.error ? <SetupNotice message={state.error} /> : null}

        {!state.error && !state.userId ? <SetupNotice /> : null}

        {!state.error && state.userId ? (
          state.jobs.length ? (
            <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-soft">
              {state.jobs.map((job) => (
                <Link
                  className="grid gap-4 border-b border-black/10 p-4 transition last:border-b-0 hover:bg-[#f7fbf4] sm:grid-cols-[88px_1fr_auto]"
                  href={`/library/${job.id}`}
                  key={job.id}
                >
                  <div className="grid aspect-video h-20 w-full place-items-center rounded-lg bg-[#17201c] text-white sm:aspect-square sm:h-auto">
                    <Video className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold">Job {job.id.slice(0, 8)}</h2>
                      <StatusBadge status={job.status} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-[#5b675f]">
                      {job.scenes?.[0]?.text || "Generated short-form video"}
                    </p>
                    <p className="mt-2 text-xs text-[#6d776f]">{new Date(job.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center text-sm font-semibold text-[#1f7a4b]">
                    {job.final_url ? "Watch video" : "View progress"}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-black/10 bg-white p-8 text-center shadow-soft">
              <Film className="mx-auto h-8 w-8 text-[#1f7a4b]" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold">No video jobs yet</h2>
              <p className="mt-2 text-sm text-[#5b675f]">Start a generation job and it will appear here.</p>
            </div>
          )
        ) : null}
      </section>
    </main>
  );
}

async function loadLibraryState(): Promise<{ error: string; jobs: VideoJob[]; userId: string | null }> {
  try {
    const supabase = createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      return { error: "", jobs: [], userId: null };
    }

    const { data, error } = await supabase
      .from("video_jobs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return { error: "", jobs: (data || []) as VideoJob[], userId: userData.user.id };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Could not load library.",
      jobs: [],
      userId: null
    };
  }
}

function SetupNotice({ message }: { message?: string }) {
  return (
    <div className="rounded-2xl border border-[#edc8b8] bg-[#fff6f1] p-5 text-sm text-[#7d2d12]">
      {message || (
        <>
          Sign in to view your video jobs.{" "}
          <Link className="font-semibold underline underline-offset-2" href="/login?next=/library">
            Continue
          </Link>
        </>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: VideoJob["status"] }) {
  const label = status.replace("_", " ");
  const tone =
    status === "done"
      ? "bg-[#e7f7ed] text-[#166438]"
      : status === "failed"
        ? "bg-[#fff1ec] text-[#9b3416]"
        : "bg-[#eef2ff] text-[#3730a3]";

  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{label}</span>;
}
