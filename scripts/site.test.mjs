import assert from "node:assert/strict";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import test from "node:test";
import { JSDOM } from "jsdom";

const root = realpathSync("site");
const prefix = "/nexa-home/";
const origin = "https://site.invalid";
const locales = [
  ["index.html", "en"],
  ["zh-Hant.html", "zh-Hant"],
  ["zh-Hans.html", "zh-Hans"],
  ["ja.html", "ja"],
];

function verifyPage(file, locale, source) {
  const base = new URL(`${prefix}${file}`, origin);
  // Scripts and external resources are not enabled in this static check.
  const dom = new JSDOM(source, { url: base.href });
  const document = dom.window.document;
  try {
    assert.equal(document.documentElement.lang, locale);
    assert.equal(document.querySelectorAll("main h1").length, 1);
    assert.ok(document.querySelector("#features"));
    assert.ok(document.querySelector("#quick-start"));
    assert.ok(document.querySelector("#resources"));
    assert.ok(document.querySelectorAll(".capability-grid article").length > 0);
    assert.ok(
      document.querySelectorAll(".faq-list details > summary").length > 0,
    );
    assert.equal(
      document.querySelectorAll(
        "script, iframe, object, embed, video, audio, source, base, img[srcset]",
      ).length,
      0,
      `${file}: active or unvalidated resources are not allowed`,
    );
    assert.equal(document.querySelectorAll(".language-menu a").length, 4);
    assert.equal(
      document.querySelectorAll('.language-menu a[aria-current="page"]').length,
      1,
    );
    for (const image of document.querySelectorAll("img"))
      assert.ok(image.hasAttribute("alt"), `${file}: image needs alt text`);

    for (const element of document.querySelectorAll(
      "a[href], img[src], link[href], use[href]",
    )) {
      const attribute = element.hasAttribute("src") ? "src" : "href";
      const value = element.getAttribute(attribute);
      const target = new URL(value, base);
      if (target.origin !== origin) {
        assert.equal(element.localName, "a", `${file}: external resource`);
        assert.equal(target.protocol, "https:", `${file}: non-HTTPS link`);
        continue;
      }
      assert.ok(
        target.pathname.startsWith(prefix),
        `${file}: path leaves site`,
      );
      const relative = decodeURIComponent(target.pathname.slice(prefix.length));
      const path = resolve(root, relative);
      assert.ok(path.startsWith(root + sep), `${file}: path leaves site`);
      const resolved = realpathSync(path);
      assert.ok(
        resolved.startsWith(root + sep),
        `${file}: symlink leaves site`,
      );
      assert.ok(
        statSync(resolved).isFile(),
        `${file}: missing file ${relative}`,
      );
      if (!target.hash) continue;
      const id = decodeURIComponent(target.hash.slice(1));
      if (relative === file) {
        assert.ok(document.getElementById(id), `${file}: missing anchor ${id}`);
      } else if (relative.endsWith(".svg")) {
        const svg = new JSDOM(readFileSync(path, "utf8"), {
          contentType: "image/svg+xml",
        });
        try {
          assert.ok(
            svg.window.document.getElementById(id),
            `${file}: missing SVG symbol ${id}`,
          );
        } finally {
          svg.window.close();
        }
      }
    }
  } finally {
    dom.window.close();
  }
}

for (const [file, locale] of locales) {
  test(`static site ${locale} has valid local resources and navigation`, () => {
    verifyPage(file, locale, readFileSync(resolve(root, file), "utf8"));
  });
}

test("static checks reject broken or external resources and active content", () => {
  const source = readFileSync(resolve(root, "index.html"), "utf8");
  for (const [original, broken] of [
    ['href="#features"', 'href="#missing-section"'],
    ["images/home-en.png", "images/missing.png"],
    ["images/home-en.png", "https://example.invalid/tracking.png"],
    ["icons.svg#search", "icons.svg#missing"],
    [
      "</body>",
      '<script src="https://example.invalid/script.js"></script></body>',
    ],
  ]) {
    const changed = source.replace(original, broken);
    assert.notEqual(changed, source);
    assert.throws(() => verifyPage("index.html", "en", changed));
  }
});

test("website CSS does not import external resources", () => {
  const css = readFileSync(resolve(root, "style.css"), "utf8");
  assert.doesNotMatch(css, /@import\b|url\(\s*['"]?(?:https?:|\/\/)/i);
});
