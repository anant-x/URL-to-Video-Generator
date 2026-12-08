import assert from "node:assert/strict";
import test from "node:test";
import { scrapeMetadata } from "../lib/scrape.ts";

const source = new URL("https://example.com/products");

test("parses normal metadata and ignores malformed Unicode entities", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response('<title>Buy &#999999999999; Now</title><meta name="description" data-content="ignore" content="Our product">', {
      headers: { "content-type": "text/html; charset=utf-8" }
    })
  );

  assert.deepEqual(await scrapeMetadata(source), {
    description: "Our product",
    sourceUrl: source.href,
    title: "Buy \uFFFD Now"
  });
});

test("does not follow metadata redirects", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    assert.equal(options.redirect, "manual");
    return new Response(null, { status: 302, headers: { location: "/products/new" } });
  });

  const result = await scrapeMetadata(source);
  assert.equal(result.warning, "Metadata fetch returned HTTP 302.");
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("stops reading the response when the HTML byte limit is reached", async (t) => {
  const sample = new TextEncoder().encode("<title>Our product</title>".padEnd(300_000, " "));
  let sent = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      sent += 1;
      controller.enqueue(sample);
    },
    cancel() {
      cancelled = true;
    }
  });
  t.mock.method(globalThis, "fetch", async () =>
    new Response(body, { headers: { "content-type": "text/html" } })
  );

  assert.equal((await scrapeMetadata(source)).title, "Our product");
  assert.equal(cancelled, true);
  assert.ok(sent <= 3);
});
