import { isIP } from "node:net";

const MAX_SOURCE_URL_CHARS = 2_048;
const PRIVATE_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".onion"];

export class SourceUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceUrlError";
  }
}

function parseHttpsUrl(value: string): URL {
  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new SourceUrlError("Paste a valid HTTPS URL first.");
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");

  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    isIP(hostname) ||
    !hostname.includes(".") ||
    PRIVATE_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw new SourceUrlError("Use an HTTPS URL for an approved public website.");
  }

  return parsed;
}

export function parseSourceUrl(
  value: unknown,
  allowedOriginList = process.env.ALLOWED_SOURCE_ORIGINS ?? ""
): URL {
  if (typeof value !== "string" || value.trim() === "" || value.length > MAX_SOURCE_URL_CHARS) {
    throw new SourceUrlError("Paste a valid HTTPS URL first.");
  }

  const parsed = parseHttpsUrl(value.trim());
  const allowed = new Set<string>();

  for (const candidate of allowedOriginList.split(",")) {
    if (!candidate.trim()) continue;

    const origin = parseHttpsUrl(candidate.trim());
    if (origin.pathname !== "/" || origin.search || origin.hash) {
      throw new SourceUrlError("The server's allowed source origins are invalid.");
    }
    allowed.add(origin.origin);
  }

  if (!allowed.has(parsed.origin)) {
    throw new SourceUrlError("This website is not on the server's approved source list.");
  }

  parsed.hash = "";
  return parsed;
}
