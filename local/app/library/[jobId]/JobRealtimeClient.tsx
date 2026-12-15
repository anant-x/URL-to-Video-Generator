"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { VideoJob } from "@/lib/video-pipeline/types";
import { CheckCircle2, Clock3, Loader2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export function JobRealtimeClient({ initialJob }: { initialJob: VideoJob }) {
  const [job, setJob] = useState(initialJob);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`video-job-${initialJob.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          filter: `id=eq.${initialJob.id}`,
          schema: "public",
          table: "video_jobs"
        },
        (payload) => {
          setJob(payload.new as VideoJob);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initialJob.id]);

  const statusView = useMemo(() => getStatusView(job.status), [job.status]);
  const StatusIcon = statusView.icon;

  return (
    <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a5b13]">Job {job.id.slice(0, 8)}</p>
          <h1 className="mt-2 text-2xl font-semibold text-[#17201c] sm:text-3xl">Video generation</h1>
        </div>
        <div className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ${statusView.className}`}>
          <StatusIcon className={job.status === "rendering" || job.status === "fetching_assets" || job.status === "pending" ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          {job.status.replace("_", " ")}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section>
          {job.final_url ? (
            <video
              className="aspect-[9/16] max-h-[720px] w-full rounded-xl border border-black/10 bg-black shadow-soft"
              controls
              playsInline
              src={job.final_url}
            />
          ) : (
            <div className="grid aspect-[9/16] max-h-[720px] w-full place-items-center rounded-xl border border-dashed border-[#cbd5ce] bg-[#f7f8f4] p-6 text-center">
              <div>
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#1f7a4b]" aria-hidden="true" />
                <h2 className="mt-4 text-lg font-semibold">{statusView.title}</h2>
                <p className="mt-2 text-sm text-[#5b675f]">{statusView.description}</p>
              </div>
            </div>
          )}

          {job.error ? (
            <div className="mt-4 rounded-lg border border-[#edc8b8] bg-[#fff6f1] px-4 py-3 text-sm text-[#7d2d12]">
              {job.error}
            </div>
          ) : null}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-black/10 bg-[#f7f8f4] p-4">
            <h2 className="text-sm font-semibold">Scenes</h2>
            <div className="mt-4 space-y-3">
              {job.scenes.map((scene, index) => {
                const asset = job.scene_assets?.find((item) => item.index === index);

                return (
                  <div className="rounded-lg bg-white p-3 text-sm" key={`${scene.text}-${index}`}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold">Scene {index + 1}</span>
                      <span className="rounded-full bg-[#eef2ff] px-2 py-1 text-[11px] font-semibold uppercase text-[#3730a3]">
                        {asset?.status || scene.source}
                      </span>
                    </div>
                    <p className="mt-2 text-[#5b675f]">{scene.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function getStatusView(status: VideoJob["status"]) {
  if (status === "done") {
    return {
      className: "bg-[#e7f7ed] text-[#166438]",
      description: "The final MP4 URL is ready.",
      icon: CheckCircle2,
      title: "Video ready"
    };
  }

  if (status === "failed") {
    return {
      className: "bg-[#fff1ec] text-[#9b3416]",
      description: "The job failed. Check the error message below.",
      icon: XCircle,
      title: "Generation failed"
    };
  }

  if (status === "rendering") {
    return {
      className: "bg-[#eef2ff] text-[#3730a3]",
      description: "Creatomate is rendering the final MP4 and will update this page by webhook.",
      icon: Loader2,
      title: "Rendering final video"
    };
  }

  if (status === "fetching_assets") {
    return {
      className: "bg-[#fff7ed] text-[#9a3412]",
      description: "Pexels clips are resolving and HeyGen avatar scenes are being polled by cron.",
      icon: Loader2,
      title: "Fetching scene assets"
    };
  }

  return {
    className: "bg-[#f1f5f9] text-[#334155]",
    description: "The job has been created and the asset resolver is starting.",
    icon: Clock3,
    title: "Waiting to start"
  };
}
