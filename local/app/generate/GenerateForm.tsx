"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type GenerateResponse = {
  error?: string;
  jobId?: string;
};

export function GenerateForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const accessToken = await getAccessToken(() => {
        const nextPath = `${window.location.pathname}${window.location.search}` || "/generate";
        router.push(`/login?next=${encodeURIComponent(nextPath)}`);
      });
      const response = await fetch("/api/generate", {
        body: JSON.stringify({
          productUrl: productUrl.trim() || undefined,
          prompt: prompt.trim() || undefined
        }),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        method: "POST"
      });
      const data = (await response.json().catch(() => ({}))) as GenerateResponse;

      if (!response.ok || !data.jobId) {
        throw new Error(data.error || "Could not start the video job.");
      }

      router.push(`/library/${data.jobId}`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not start the video job.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="rounded-2xl border border-black/10 bg-white p-6 shadow-soft sm:p-8" onSubmit={handleSubmit}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#1f7a4b] text-white">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a5b13]">Async pipeline</p>
          <h1 className="text-2xl font-semibold text-[#17201c] sm:text-3xl">Generate a short video</h1>
        </div>
      </div>

      <div className="mt-8 space-y-5">
        <label className="block">
          <span className="text-sm font-medium text-[#344139]">Prompt</span>
          <textarea
            className="mt-2 min-h-36 w-full resize-y rounded-lg border border-[#cbd5ce] bg-white px-4 py-3 text-base text-[#17201c] outline-none transition placeholder:text-[#879189] focus:border-[#1f8a56] focus:ring-4 focus:ring-[#ccebdc]"
            disabled={isSubmitting}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Create a creator-led TikTok for an AI app that turns product URLs into videos..."
            value={prompt}
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-[#344139]">Product URL</span>
          <input
            className="mt-2 min-h-12 w-full rounded-lg border border-[#cbd5ce] bg-white px-4 text-base text-[#17201c] outline-none transition placeholder:text-[#879189] focus:border-[#1f8a56] focus:ring-4 focus:ring-[#ccebdc]"
            disabled={isSubmitting}
            inputMode="url"
            onChange={(event) => setProductUrl(event.target.value)}
            placeholder="https://example.com"
            type="url"
            value={productUrl}
          />
        </label>
      </div>

      {error ? (
        <div className="mt-5 rounded-lg border border-[#edc8b8] bg-[#fff6f1] px-4 py-3 text-sm text-[#7d2d12]">
          {error}
        </div>
      ) : null}

      <button
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1f7a4b] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17633c] focus:outline-none focus:ring-2 focus:ring-[#1f7a4b] focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#91ad9e]"
        disabled={isSubmitting || (!prompt.trim() && !productUrl.trim())}
        type="submit"
      >
        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        {isSubmitting ? "Starting job..." : "Start async render"}
      </button>

      <p className="mt-4 text-sm text-[#5b675f]">
        The request returns a job id immediately. Pexels, HeyGen, and Creatomate continue in the background.
      </p>
    </form>
  );
}

async function getAccessToken(onMissingSession: () => void) {
  const supabase = createSupabaseBrowserClient();
  const { data: sessionData } = await supabase.auth.getSession();

  if (sessionData.session?.access_token) {
    return sessionData.session.access_token;
  }

  onMissingSession();
  throw new Error("Sign in to generate a video.");
}
