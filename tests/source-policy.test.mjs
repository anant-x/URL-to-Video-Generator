import assert from "node:assert/strict";
import test from "node:test";
import { parseSourceUrl, SourceUrlError } from "../lib/source-policy.ts";

test("permits exact configured HTTPS origins and strips URL fragments", () => {
  const url = parseSourceUrl(
    "https://example.com/products?id=4#details",
    " https://www.example.com, https://example.com "
  );
  assert.equal(url.href, "https://example.com/products?id=4");
});

test("denies URLs outside the exact list and defaults to no approved origins", () => {
  for (const url of ["https://www.example.com", "https://example.org", "http://example.com"]) {
    assert.throws(() => parseSourceUrl(url, "https://example.com"), SourceUrlError);
  }
  assert.throws(() => parseSourceUrl("https://example.com", ""), SourceUrlError);
});

test("rejects a misconfigured allowlist entry with a path", () => {
  assert.throws(
    () => parseSourceUrl("https://example.com", "https://example.com/products"),
    SourceUrlError
  );
});
