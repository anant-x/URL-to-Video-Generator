export type ScrapedMetadata = {
  description: string | null;
  sourceUrl: string;
  title: string | null;
  warning?: string;
};

const FETCH_TIMEOUT_MS = 8_000;
const MAX_HTML_BYTES = 600_000;

export async function scrapeMetadata(source: URL): Promise<ScrapedMetadata> {
  const sourceUrl = source.toString();
  const fallback = {
    description: null,
    sourceUrl,
    title: null
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(sourceUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent":
          "URL-to-Video-Generator/0.1 (+https://vercel.app; metadata preview)"
      },
      redirect: "manual",
      signal: controller.signal
    });

    if (!response.ok) {
      await response.body?.cancel();
      return {
        ...fallback,
        warning: `Metadata fetch returned HTTP ${response.status}.`
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(contentType)) {
      await response.body?.cancel();
      return {
        ...fallback,
        warning: "Metadata fetch did not return HTML."
      };
    }

    const html = await readHtmlPrefix(response.body);
    const title = extractTitle(html);
    const description =
      extractMetaContent(html, ["description", "og:description", "twitter:description"]) ??
      null;

    return {
      description,
      sourceUrl,
      title
    };
  } catch (error) {
    return {
      ...fallback,
      warning:
        error instanceof Error && error.name === "AbortError"
          ? "Metadata fetch timed out."
          : "Metadata fetch failed."
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function readHtmlPrefix(body: ReadableStream<Uint8Array> | null): Promise<string> {
  if (!body) return "";

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let html = "";
  let bytesRead = 0;

  try {
    while (bytesRead < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) return html + decoder.decode();

      const prefix = value.subarray(0, MAX_HTML_BYTES - bytesRead);
      bytesRead += prefix.byteLength;
      html += decoder.decode(prefix, { stream: true });
    }

    await reader.cancel();
    return html + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function extractTitle(html: string) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? normalizeText(stripTags(decodeHtml(match[1]))) : null;
}

function extractMetaContent(html: string, names: string[]) {
  const wantedNames = new Set(names.map((name) => name.toLowerCase()));
  const metaTags = html.matchAll(/<meta\b[^>]*>/gi);

  for (const tagMatch of metaTags) {
    const tag = tagMatch[0];
    const name = getAttribute(tag, "name")?.toLowerCase();
    const property = getAttribute(tag, "property")?.toLowerCase();

    if ((name && wantedNames.has(name)) || (property && wantedNames.has(property))) {
      const content = getAttribute(tag, "content");
      const normalized = content ? normalizeText(decodeHtml(content)) : null;

      if (normalized) {
        return normalized;
      }
    }
  }

  return null;
}

function getAttribute(tag: string, attributeName: string) {
  const attributePattern = new RegExp(
    `(?:^|\\s)${attributeName}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i"
  );
  const match = tag.match(attributePattern);
  return match?.[2] ?? match?.[3] ?? match?.[4] ?? null;
}

function stripTags(value: string) {
  return value.replace(/<[^>]*>/g, " ");
}

function normalizeText(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 0 ? normalized : null;
}

function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code: string) =>
      decodeCodePoint(code, 10)
    )
    .replace(/&#x([a-f0-9]+);/gi, (_match, code: string) =>
      decodeCodePoint(code, 16)
    );
}

function decodeCodePoint(code: string, radix: number): string {
  const value = Number.parseInt(code, radix);
  return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff)
    ? String.fromCodePoint(value)
    : "\uFFFD";
}
