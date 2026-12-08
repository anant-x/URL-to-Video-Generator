"use client";

import { LoadingState } from "@/components/LoadingState";
import { VideoResult } from "@/components/VideoResult";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { FormEvent, useState } from "react";

type GenerateVideoResponse = {
  jobId?: string;
  status?: "complete" | "error";
  thumbnailUrl?: string | null;
  videoUrl?: string;
  error?: string;
};

type ResultState = {
  jobId: string;
  thumbnailUrl?: string | null;
  videoUrl: string;
};

async function parseGenerateResponse(response: Response) {
  const data = (await response.json().catch(() => ({}))) as GenerateVideoResponse;

  if (!response.ok) {
    throw new Error(data.error ?? "Video generation failed. Please try again.");
  }

  if (!data.jobId || !data.videoUrl) {
    throw new Error("Video generation finished without a playable video URL.");
  }

  return {
    jobId: data.jobId,
    thumbnailUrl: data.thumbnailUrl,
    videoUrl: data.videoUrl
  };
}

export function VideoGeneratorForm() {
  const [url, setUrl] = useState("");
  const [lastSubmittedUrl, setLastSubmittedUrl] = useState("");
  const [result, setResult] = useState<ResultState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function generateVideo(targetUrl: string) {
    setIsLoading(true);
    setError(null);
    setResult(null);
    setLastSubmittedUrl(targetUrl);

    try {
      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ url: targetUrl })
      });

      setResult(await parseGenerateResponse(response));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Video generation failed. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUrl = url.trim();

    if (!trimmedUrl.toLowerCase().startsWith("https://")) {
      setError("Paste a valid HTTPS URL first.");
      return;
    }

    void generateVideo(trimmedUrl);
  }

  function handleRetry() {
    const retryUrl = lastSubmittedUrl || url.trim();

    if (retryUrl) {
      void generateVideo(retryUrl);
    }
  }

  return (
    <article className="w-full rounded-lg border border-black/10 bg-white p-6 shadow-soft sm:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-[#9a5b13]">
          Video Generator MVP
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-normal text-[#17201c] sm:text-4xl">
          URL to Video Generator
        </h1>
      </div>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <div>
          <label
            className="block text-sm font-medium text-[#344139]"
            htmlFor="website-url"
          >
            Paste an approved HTTPS product or website URL
          </label>
          <input
            className="mt-2 min-h-12 w-full rounded-lg border border-[#cbd5ce] bg-white px-4 text-base text-[#17201c] outline-none transition placeholder:text-[#879189] focus:border-[#1f8a56] focus:ring-4 focus:ring-[#ccebdc]"
            disabled={isLoading}
            id="website-url"
            inputMode="url"
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            type="url"
            value={url}
          />
        </div>

        <button
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1f7a4b] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17633c] focus:outline-none focus:ring-2 focus:ring-[#1f7a4b] focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#91ad9e]"
          disabled={isLoading}
          type="submit"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isLoading ? "Generating..." : "Generate Video"}
        </button>
      </form>

      {isLoading ? <LoadingState /> : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-[#edc8b8] bg-[#fff6f1] px-4 py-3 text-sm text-[#7d2d12]">
          <div className="flex items-start justify-between gap-3">
            <p>{error}</p>
            <button
              aria-label="Dismiss error"
              className="rounded-md p-1 text-[#7d2d12] transition hover:bg-[#f8dfd3]"
              onClick={() => setError(null)}
              type="button"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#d89b80] px-3 py-2 text-xs font-semibold text-[#7d2d12] transition hover:bg-[#fbe7dd]"
            disabled={isLoading || !(lastSubmittedUrl || url.trim())}
            onClick={handleRetry}
            type="button"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : null}

      {result ? (
        <VideoResult
          jobId={result.jobId}
          thumbnailUrl={result.thumbnailUrl}
          videoUrl={result.videoUrl}
        />
      ) : null}
    </article>
  );
}
