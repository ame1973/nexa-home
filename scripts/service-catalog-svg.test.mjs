import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeServiceSvg } from "./service-catalog-svg.mjs";

test("sanitizes service logos to static, local-resource-only artwork", () => {
  const cleaned = sanitizeServiceSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" onload="steal()"><defs><path id="mark" d="M0 0h4v4z"/></defs><script>alert(1)</script><use xlink:href="#mark"/><image href="https://example.invalid/pixel"/><path fill="url(https://example.invalid/payload)" d="M1 1h2v2z"/></svg>`,
  );
  assert.match(cleaned, /<use href="#mark"\/>/);
  assert.doesNotMatch(cleaned, /script|steal|example\.invalid|<image|onload|xlink:/i);
  assert.match(cleaned, /<path d="M1 1h2v2z"\/>/);
});

test("rejects declarations, malformed structure and non-local root references", () => {
  assert.throws(() => sanitizeServiceSvg(`<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg"/>`));
  assert.throws(() => sanitizeServiceSvg(`<svg xmlns="http://www.w3.org/2000/svg"><path></svg>`));
  const cleaned = sanitizeServiceSvg(`<svg xmlns="http://www.w3.org/2000/svg"><use href="https://example.invalid/logo.svg#mark"/></svg>`);
  assert.doesNotMatch(cleaned, /example\.invalid|href=/);
});
