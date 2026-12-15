export type VideoJobStatus = "pending" | "fetching_assets" | "rendering" | "done" | "failed";

export type VideoScene = {
  duration: number;
  query_or_script: string;
  source: "pexels" | "heygen";
  text: string;
};

export type SceneAsset = {
  duration: number;
  error?: string;
  heygen_video_id?: string;
  index: number;
  provider_url?: string;
  query_or_script: string;
  source: "pexels" | "heygen";
  status: "resolved" | "pending_heygen" | "failed";
  text: string;
  url?: string;
  voiceover_url?: string;
};

export type VideoJob = {
  id: string;
  user_id: string;
  status: VideoJobStatus;
  scenes: VideoScene[];
  scene_assets: SceneAsset[];
  creatomate_render_id: string | null;
  final_url: string | null;
  error: string | null;
  created_at: string;
};
