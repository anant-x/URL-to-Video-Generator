import { requireEnv } from "./env";

const ELEVENLABS_SPEECH_URL = "https://api.elevenlabs.io/v1/text-to-speech";

export async function synthesizeElevenLabsSpeech(text: string) {
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "JBFqnCBsd6RMkjVDRZzb";
  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_multilingual_v2";
  const response = await fetch(`${ELEVENLABS_SPEECH_URL}/${voiceId}?output_format=mp3_44100_128`, {
    body: JSON.stringify({
      model_id: modelId,
      text,
      voice_settings: {
        similarity_boost: 0.72,
        stability: 0.45,
        style: 0.35,
        use_speaker_boost: true
      }
    }),
    headers: {
      Accept: "audio/mpeg",
      "Content-Type": "application/json",
      "xi-api-key": requireEnv("ELEVENLABS_API_KEY")
    },
    method: "POST"
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(`ElevenLabs voice generation failed: ${errorText.slice(0, 300) || response.statusText}`);
  }

  return response.arrayBuffer();
}
