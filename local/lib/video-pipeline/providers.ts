import { randomUUID } from "node:crypto";
import { requireEnv } from "./env";
import { VideoScene } from "./types";

type GroqScene = Partial<VideoScene>;

type PexelsVideoFile = {
  file_type?: string;
  height?: number;
  link?: string;
  quality?: string;
  width?: number;
};

type PexelsVideo = {
  duration?: number;
  image?: string;
  url?: string;
  user?: {
    name?: string;
    url?: string;
  };
  video_files?: PexelsVideoFile[];
};

type HeyGenAssetDefaults = {
  avatarId: string;
  voiceId?: string;
};

type HeyGenAvatar = {
  default_voice_id?: string;
  id?: string;
  status?: string;
};

export async function generateScenesWithGroq(input: { prompt: string; productUrl?: string }) {
  const prompt = [
    "Create a short-form vertical video scene list for an async render pipeline.",
    "Return strict JSON only with this shape:",
    '{"scenes":[{"text":"caption or spoken scene text","duration":5,"source":"pexels","query_or_script":"search query or avatar script"}]}',
    "Rules:",
    "- Create 4 to 6 scenes.",
    "- Use source='pexels' for b-roll/product context scenes.",
    "- Use source='heygen' for creator/avatar talking-head scenes only when a spoken script is useful.",
    "- query_or_script must be a Pexels search query for pexels scenes and a concise spoken script for heygen scenes.",
    "- duration must be between 3 and 10 seconds.",
    `Prompt: ${input.prompt}`,
    input.productUrl ? `Product URL: ${input.productUrl}` : ""
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("GROQ_API_KEY")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      messages: [
        {
          content:
            "You are a direct-response short-form video creative director. Return valid JSON and no prose.",
          role: "system"
        },
        { content: prompt, role: "user" }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7
    })
  });

  const data = await readProviderJson(response, "Groq");
  const content = data.choices?.[0]?.message?.content;
  const parsed = parseJsonObject(content);
  const scenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];

  return normalizeScenes(scenes, input.prompt);
}

export async function resolvePexelsClip(scene: VideoScene) {
  const params = new URLSearchParams({
    orientation: "portrait",
    page: "1",
    per_page: "5",
    query: scene.query_or_script || scene.text
  });
  const response = await fetch(`https://api.pexels.com/v1/videos/search?${params.toString()}`, {
    headers: {
      Authorization: requireEnv("PEXELS_API_KEY")
    }
  });
  const data = await readProviderJson(response, "Pexels");
  const video = (Array.isArray(data.videos) ? data.videos : []).find((candidate: PexelsVideo) =>
    Boolean(selectPexelsFile(candidate))
  ) as PexelsVideo | undefined;

  if (!video) {
    throw new Error(`No Pexels clip found for "${scene.query_or_script}".`);
  }

  const file = selectPexelsFile(video);

  if (!file?.link) {
    throw new Error(`No playable Pexels MP4 found for "${scene.query_or_script}".`);
  }

  return {
    provider_url: video.url,
    url: file.link
  };
}

export async function createHeyGenAvatarVideo(scene: VideoScene) {
  const defaults = await getHeyGenDefaults();
  const response = await fetch("https://api.heygen.com/v3/videos", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
      "x-api-key": requireEnv("HEYGEN_API_KEY")
    },
    body: JSON.stringify({
      aspect_ratio: "9:16",
      avatar_id: defaults.avatarId,
      caption: {
        file_format: "srt",
        style: "default"
      },
      output_format: "mp4",
      resolution: "720p",
      script: scene.query_or_script || scene.text,
      title: scene.text.slice(0, 80) || "Generated avatar scene",
      type: "avatar",
      voice_id: defaults.voiceId
    })
  });

  const data = await readProviderJson(response, "HeyGen");
  const videoId = data.data?.video_id || data.data?.id || data.video_id || data.id;

  if (!videoId) {
    throw new Error("HeyGen did not return a video id.");
  }

  return String(videoId);
}

export async function getHeyGenVideoStatus(videoId: string) {
  const response = await fetch(`https://api.heygen.com/v3/videos/${encodeURIComponent(videoId)}`, {
    headers: {
      "x-api-key": requireEnv("HEYGEN_API_KEY")
    }
  });
  const data = await readProviderJson(response, "HeyGen");
  const video = data.data || data;
  const status = String(video.status || video.video_status || "").toLowerCase();
  const url = video.video_url || video.url || video.output_url || video.download_url || null;
  const error = video.error || video.error_message || video.message || null;

  return {
    error: error ? String(error) : null,
    isDone: Boolean(url) && ["completed", "complete", "done", "success", "succeeded"].includes(status),
    isFailed: ["failed", "failure", "error"].includes(status),
    status,
    url: url ? String(url) : null
  };
}

async function getHeyGenDefaults(): Promise<HeyGenAssetDefaults> {
  const explicitAvatarId = process.env.HEYGEN_AVATAR_ID?.trim();
  const explicitVoiceId = process.env.HEYGEN_VOICE_ID?.trim();

  if (explicitAvatarId) {
    return {
      avatarId: explicitAvatarId,
      voiceId: explicitVoiceId
    };
  }

  const [avatarsResponse, voicesResponse] = await Promise.all([
    fetch("https://api.heygen.com/v3/avatars/looks?avatar_type=studio_avatar&ownership=public&limit=20", {
      headers: { "x-api-key": requireEnv("HEYGEN_API_KEY") }
    }),
    fetch("https://api.heygen.com/v3/voices?type=public&language=English&limit=30", {
      headers: { "x-api-key": requireEnv("HEYGEN_API_KEY") }
    })
  ]);
  const [avatars, voices] = await Promise.all([
    readProviderJson(avatarsResponse, "HeyGen avatars"),
    readProviderJson(voicesResponse, "HeyGen voices")
  ]);
  const selectedAvatar =
    avatars.data?.find((avatar: HeyGenAvatar) => avatar.id && avatar.status === "completed") ||
    avatars.data?.find((avatar: HeyGenAvatar) => avatar.id);
  const avatarId = selectedAvatar?.id;
  const voiceId = selectedAvatar?.default_voice_id || voices.data?.find((voice: { voice_id?: string }) => voice.voice_id)?.voice_id;

  if (!avatarId) {
    throw new Error("No HeyGen avatar is available for this API key.");
  }

  return {
    avatarId,
    voiceId
  };
}

function normalizeScenes(scenes: GroqScene[], fallbackPrompt: string): VideoScene[] {
  const normalized = scenes
    .slice(0, 6)
    .map((scene, index) => {
      const source = scene.source === "heygen" ? "heygen" : "pexels";
      const text = String(scene.text || scene.query_or_script || `Scene ${index + 1}`).slice(0, 220);

      return {
        duration: clampDuration(scene.duration),
        query_or_script: String(scene.query_or_script || text || fallbackPrompt).slice(0, 400),
        source,
        text
      };
    })
    .filter((scene) => scene.text && scene.query_or_script);

  if (normalized.length) {
    return normalized;
  }

  return [
    {
      duration: 5,
      query_or_script: fallbackPrompt,
      source: "pexels",
      text: "Here is the problem your audience feels right now."
    },
    {
      duration: 5,
      query_or_script: "A creator explains the product benefit in one clear sentence.",
      source: "heygen",
      text: "A clearer way to solve it is finally here."
    },
    {
      duration: 5,
      query_or_script: `${fallbackPrompt} product demo`,
      source: "pexels",
      text: "Show the result, not just the feature."
    }
  ];
}

function clampDuration(value: unknown) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return 5;
  }

  return Math.min(10, Math.max(3, Math.round(parsed)));
}

function selectPexelsFile(video: PexelsVideo) {
  const files = Array.isArray(video.video_files) ? video.video_files : [];
  const mp4Files = files.filter((file) => file.file_type === "video/mp4" && file.link);
  const portraitFiles = mp4Files.filter((file) => Number(file.height || 0) >= Number(file.width || 0));
  const candidates = portraitFiles.length ? portraitFiles : mp4Files;

  return candidates
    .slice()
    .sort((a, b) => Number(b.width || 0) * Number(b.height || 0) - Number(a.width || 0) * Number(a.height || 0))[0];
}

async function readProviderJson(response: Response, provider: string) {
  const text = await response.text();
  const data = parseJsonObject(text);

  if (!response.ok) {
    const message = data.error?.message || data.message || `${provider} request failed.`;
    throw new Error(String(message));
  }

  return data;
}

function parseJsonObject(value: unknown): Record<string, any> {
  if (typeof value !== "string") {
    return value && typeof value === "object" ? (value as Record<string, any>) : {};
  }

  try {
    return JSON.parse(value) as Record<string, any>;
  } catch {
    const match = value.match(/\{[\s\S]*\}/);

    if (!match) {
      return {};
    }

    return JSON.parse(match[0]) as Record<string, any>;
  }
}
