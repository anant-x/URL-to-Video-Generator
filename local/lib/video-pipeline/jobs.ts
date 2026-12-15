import { createHmac, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAppUrl, requireEnv } from "./env";
import {
  createHeyGenAvatarVideo,
  getHeyGenVideoStatus,
  resolvePexelsClip
} from "./providers";
import { SceneAsset, VideoJob, VideoScene } from "./types";

const DEFAULT_BACKGROUND_MUSIC_URL = "https://cdn.creatomate.com/demo/music3.mp3";

type RenderResponse = {
  id?: string;
  render_id?: string;
};

export async function resolveAssetsForJob(jobId: string, userId?: string) {
  const supabase = createSupabaseAdminClient();
  const job = await getJob(jobId);

  if (userId && job.user_id !== userId) {
    throw new Error("Video job not found.");
  }

  if (job.status === "done" || job.status === "rendering") {
    return job;
  }

  const sceneAssets = [...(job.scene_assets || [])];

  await updateJob(job.id, {
    error: null,
    status: "fetching_assets"
  });

  try {
    for (const [index, scene] of job.scenes.entries()) {
      const existing = sceneAssets.find((asset) => asset.index === index);

      if (existing?.status === "resolved" || existing?.status === "pending_heygen") {
        continue;
      }

      if (scene.source === "pexels") {
        const clip = await resolvePexelsClip(scene);
        sceneAssets.push({
          duration: scene.duration,
          index,
          provider_url: clip.provider_url,
          query_or_script: scene.query_or_script,
          source: "pexels",
          status: "resolved",
          text: scene.text,
          url: clip.url,
          voiceover_url: buildElevenLabsVoiceoverUrl(job.id, index)
        });
      } else {
        const heygenVideoId = await createHeyGenAvatarVideo(scene);
        sceneAssets.push({
          duration: scene.duration,
          heygen_video_id: heygenVideoId,
          index,
          query_or_script: scene.query_or_script,
          source: "heygen",
          status: "pending_heygen",
          text: scene.text
        });
      }

      await supabase.from("video_jobs").update({ scene_assets: sceneAssets }).eq("id", job.id);
    }

    await supabase.from("video_jobs").update({ scene_assets: sortAssets(sceneAssets) }).eq("id", job.id);

    if (allScenesResolved(job.scenes, sceneAssets)) {
      return triggerCreatomateRender(job.id);
    }

    return {
      ...job,
      scene_assets: sortAssets(sceneAssets),
      status: "fetching_assets" as const
    };
  } catch (error) {
    await failJob(job.id, error);
    throw error;
  }
}

export async function pollHeyGenJobs() {
  const supabase = createSupabaseAdminClient();
  const { data: pendingJobs, error: pendingError } = await supabase
    .from("video_jobs")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(3);

  if (pendingError) {
    throw new Error(pendingError.message);
  }

  const results = [];

  for (const pendingJob of (pendingJobs || []) as VideoJob[]) {
    try {
      const resolvedJob = await resolveAssetsForJob(pendingJob.id);
      results.push({ jobId: resolvedJob.id, status: resolvedJob.status });
    } catch (error) {
      results.push({
        error: error instanceof Error ? error.message : "Pending job resolution failed.",
        jobId: pendingJob.id,
        status: "failed"
      });
    }
  }

  const { data, error } = await supabase
    .from("video_jobs")
    .select("*")
    .eq("status", "fetching_assets")
    .order("created_at", { ascending: true })
    .limit(20);

  if (error) {
    throw new Error(error.message);
  }

  const jobs = (data || []) as VideoJob[];

  for (const job of jobs) {
    const pendingAssets = (job.scene_assets || []).filter((asset) => asset.status === "pending_heygen" && asset.heygen_video_id);

    if (!pendingAssets.length) {
      if (allScenesResolved(job.scenes, job.scene_assets || [])) {
        await triggerCreatomateRender(job.id);
        results.push({ jobId: job.id, status: "rendering" });
      }
      continue;
    }

    try {
      const updatedAssets = [...job.scene_assets];

      for (const pendingAsset of pendingAssets) {
        const heygenStatus = await getHeyGenVideoStatus(pendingAsset.heygen_video_id!);
        const assetIndex = updatedAssets.findIndex((asset) => asset.index === pendingAsset.index);

        if (heygenStatus.isDone && heygenStatus.url && assetIndex >= 0) {
          updatedAssets[assetIndex] = {
            ...updatedAssets[assetIndex],
            status: "resolved",
            url: heygenStatus.url
          };
        }

        if (heygenStatus.isFailed) {
          throw new Error(heygenStatus.error || `HeyGen scene ${pendingAsset.index + 1} failed.`);
        }
      }

      await updateJob(job.id, {
        error: null,
        scene_assets: sortAssets(updatedAssets)
      });

      if (allScenesResolved(job.scenes, updatedAssets)) {
        await triggerCreatomateRender(job.id);
        results.push({ jobId: job.id, status: "rendering" });
      } else {
        results.push({ jobId: job.id, status: "fetching_assets" });
      }
    } catch (error) {
      await failJob(job.id, error);
      results.push({
        error: error instanceof Error ? error.message : "HeyGen polling failed.",
        jobId: job.id,
        status: "failed"
      });
    }
  }

  return results;
}

export async function triggerCreatomateRender(jobId: string, musicUrl = DEFAULT_BACKGROUND_MUSIC_URL) {
  const job = await getJob(jobId);
  const assets = sortAssets(job.scene_assets || []);

  if (!allScenesResolved(job.scenes, assets)) {
    throw new Error("Cannot render until every scene has a resolved video URL.");
  }

  const source = buildCreatomateSource(job.id, job.scenes, assets, musicUrl);
  const webhookUrl = buildCreatomateWebhookUrl(job.id);
  const response = await fetch("https://api.creatomate.com/v1/renders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("CREATOMATE_API_KEY")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      metadata: job.id,
      output_format: "mp4",
      source,
      webhook_url: webhookUrl
    })
  });
  const data = (await response.json().catch(() => ({}))) as RenderResponse | RenderResponse[];

  if (!response.ok) {
    throw new Error(extractProviderMessage(data, "Creatomate render request failed."));
  }

  const render = Array.isArray(data) ? data[0] : data;
  const renderId = render?.id || render?.render_id;

  if (!renderId) {
    throw new Error("Creatomate did not return a render id.");
  }

  await updateJob(job.id, {
    creatomate_render_id: renderId,
    error: null,
    status: "rendering"
  });

  return {
    ...job,
    creatomate_render_id: renderId,
    status: "rendering" as const
  };
}

export async function getJob(jobId: string) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.from("video_jobs").select("*").eq("id", jobId).single();

  if (error || !data) {
    throw new Error("Video job not found.");
  }

  return normalizeJob(data);
}

export async function updateJob(jobId: string, patch: Partial<VideoJob>) {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("video_jobs").update(patch).eq("id", jobId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function failJob(jobId: string, error: unknown) {
  await updateJob(jobId, {
    error: error instanceof Error ? error.message : "Video job failed.",
    status: "failed"
  });
}

export function normalizeJob(data: Record<string, unknown>): VideoJob {
  return {
    created_at: String(data.created_at),
    creatomate_render_id: data.creatomate_render_id ? String(data.creatomate_render_id) : null,
    error: data.error ? String(data.error) : null,
    final_url: data.final_url ? String(data.final_url) : null,
    id: String(data.id),
    scene_assets: Array.isArray(data.scene_assets) ? (data.scene_assets as SceneAsset[]) : [],
    scenes: Array.isArray(data.scenes) ? (data.scenes as VideoScene[]) : [],
    status: String(data.status) as VideoJob["status"],
    user_id: String(data.user_id)
  };
}

export function verifyCreatomateWebhook(request: Request, rawBody: string) {
  const secret = process.env.CREATOMATE_WEBHOOK_SECRET?.trim();

  if (!secret) {
    throw new Error("CREATOMATE_WEBHOOK_SECRET is not configured.");
  }

  const url = new URL(request.url);
  const querySecret = url.searchParams.get("secret");
  const bearerSecret = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const directSecret =
    request.headers.get("x-creatomate-webhook-secret") ||
    request.headers.get("x-webhook-secret") ||
    request.headers.get("x-creatomate-secret");

  if (safeEqual(querySecret, secret) || safeEqual(bearerSecret, secret) || safeEqual(directSecret, secret)) {
    return true;
  }

  const signature =
    request.headers.get("x-creatomate-signature") ||
    request.headers.get("creatomate-signature") ||
    request.headers.get("x-signature");

  if (!signature) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const normalized = signature.replace(/^sha256=/, "");

  return safeEqual(normalized, expected);
}

function allScenesResolved(scenes: VideoScene[], assets: SceneAsset[]) {
  return scenes.every((_, index) => assets.some((asset) => asset.index === index && asset.status === "resolved" && asset.url));
}

function buildCreatomateSource(jobId: string, scenes: VideoScene[], assets: SceneAsset[], musicUrl: string) {
  let cursor = 0;
  const sceneTimes = new Map<number, number>();
  const videoElements = assets.map((asset) => {
    const scene = scenes[asset.index];
    const duration = Number(asset.duration || scene?.duration || 5);
    const time = cursor;
    const element = {
      duration,
      fit: "cover",
      height: "100%",
      id: `scene-video-${asset.index}`,
      source: asset.url,
      time,
      track: 1,
      type: "video",
      volume: asset.source === "pexels" ? "0%" : "100%",
      width: "100%"
    };

    sceneTimes.set(asset.index, time);
    cursor += duration;
    return element;
  });
  const totalDuration = Math.max(3, cursor);
  const voiceoverElements = assets
    .filter((asset) => asset.source === "pexels")
    .map((asset, offset) => ({
      duration: Number(asset.duration || scenes[asset.index]?.duration || 5),
      source: asset.voiceover_url || buildElevenLabsVoiceoverUrl(jobId, asset.index),
      time: sceneTimes.get(asset.index) || 0,
      track: 3 + offset,
      type: "audio",
      volume: "92%"
    }))
    .filter((element) => Boolean(element.source));
  const captionElements = assets.map((asset) => ({
    background_color: "rgba(0,0,0,0.35)",
    background_x_padding: "18%",
    background_y_padding: "10%",
    duration: Number(asset.duration || scenes[asset.index]?.duration || 5),
    fill_color: "#ffffff",
    font_family: "Montserrat",
    font_size: "6.5 vmin",
    font_weight: "700",
    height: "24%",
    stroke_color: "#000000",
    stroke_width: "0.9 vmin",
    text: asset.text,
    time: sceneTimes.get(asset.index) || 0,
    transcript_effect: asset.source === "heygen" ? "highlight" : undefined,
    transcript_maximum_length: asset.source === "heygen" ? 14 : undefined,
    transcript_source: asset.source === "heygen" ? `scene-video-${asset.index}` : undefined,
    type: "text",
    width: "86%",
    x: "50%",
    x_alignment: "50%",
    y: "82%",
    y_alignment: "50%"
  }));

  return {
    duration: totalDuration,
    elements: [
      ...videoElements,
      {
        duration: totalDuration,
        loop: true,
        source: musicUrl,
        time: 0,
        track: 2,
        type: "audio",
        volume: "24%"
      },
      ...voiceoverElements,
      ...captionElements
    ],
    height: 1920,
    width: 1080
  };
}

function buildElevenLabsVoiceoverUrl(jobId: string, sceneIndex: number) {
  if (!process.env.ELEVENLABS_API_KEY?.trim()) {
    return "";
  }

  const secret = process.env.CREATOMATE_WEBHOOK_SECRET?.trim();

  if (!secret) {
    return "";
  }

  const voiceoverUrl = new URL(`/api/jobs/${jobId}/voiceover/${sceneIndex}`, getAppUrl());
  voiceoverUrl.searchParams.set("secret", secret);
  return voiceoverUrl.toString();
}

function buildCreatomateWebhookUrl(jobId: string) {
  const webhookUrl = new URL("/api/webhooks/creatomate", getAppUrl());
  const secret = process.env.CREATOMATE_WEBHOOK_SECRET?.trim();

  webhookUrl.searchParams.set("jobId", jobId);

  if (secret) {
    webhookUrl.searchParams.set("secret", secret);
  }

  return webhookUrl.toString();
}

function sortAssets(assets: SceneAsset[]) {
  return assets.slice().sort((a, b) => a.index - b.index);
}

function safeEqual(left: string | null | undefined, right: string | null | undefined) {
  if (!left || !right) {
    return false;
  }

  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function extractProviderMessage(value: unknown, fallback: string) {
  if (!value || typeof value !== "object") {
    return fallback;
  }

  const body = Array.isArray(value) ? value[0] : (value as Record<string, unknown>);
  const error = body.error as Record<string, unknown> | string | undefined;

  if (typeof error === "string") {
    return error;
  }

  if (error?.message) {
    return String(error.message);
  }

  if (body.message) {
    return String(body.message);
  }

  return fallback;
}
