"use client";

import { Download } from "lucide-react";

type VideoResultProps = {
  jobId: string;
  thumbnailUrl?: string | null;
  videoUrl: string;
};

export function VideoResult({ jobId, thumbnailUrl, videoUrl }: VideoResultProps) {
  return (
    <section className="mt-6 border-t border-black/10 pt-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#17201c]">Video ready</h2>
          <p className="mt-1 text-xs text-[#5b675f]">Job {jobId.slice(0, 8)}</p>
        </div>
        <a
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#17201c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#24332b] focus:outline-none focus:ring-2 focus:ring-[#17201c] focus:ring-offset-2"
          href={videoUrl}
          download
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download
        </a>
      </div>

      <div className="mt-4 flex justify-center">
        <video
          className="aspect-[9/16] max-h-[560px] w-full max-w-[315px] rounded-lg border border-black/10 bg-black shadow-soft"
          controls
          playsInline
          poster={thumbnailUrl ?? undefined}
          src={videoUrl}
        />
      </div>
    </section>
  );
}
