import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    })
);

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GROQ_API_KEY",
  "PEXELS_API_KEY",
  "HEYGEN_API_KEY",
  "CREATOMATE_API_KEY",
  "CREATOMATE_WEBHOOK_SECRET",
  "ELEVENLABS_API_KEY"
];

let failed = false;

for (const name of required) {
  const ok = Boolean(env[name]?.trim());
  console.log(`${ok ? "ok" : "missing"} ${name}`);
  failed ||= !ok;
}

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  process.exit(failed ? 1 : 0);
}

const tableResponse = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/video_jobs?select=id&limit=1`, {
  headers: {
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    apikey: env.SUPABASE_SERVICE_ROLE_KEY
  }
});

if (tableResponse.ok) {
  console.log("ok video_jobs table");
} else {
  failed = true;
  const body = await tableResponse.json().catch(() => ({}));
  console.log(`missing video_jobs table: ${body.message || tableResponse.statusText}`);
}

if (env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  const authResponse = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/signup`, {
    body: JSON.stringify({ data: {}, gotrue_meta_security: {}, is_anonymous: true }),
    headers: {
      apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      "Content-Type": "application/json"
    },
    method: "POST"
  });
  const authBody = await authResponse.json().catch(() => ({}));

  if (authResponse.ok && authBody.access_token) {
    console.log("ok anonymous auth");
  } else {
    console.log(`disabled anonymous auth: ${authBody.msg || authBody.message || authResponse.statusText}`);
  }
}

process.exit(failed ? 1 : 0);
