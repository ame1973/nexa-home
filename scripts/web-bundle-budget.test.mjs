import assert from "node:assert/strict";
import test from "node:test";
import {
  checkInitialJavaScriptBudget,
  initialJavaScriptSizes,
  webBundleBudget,
} from "./web-bundle-budget.mjs";

const chunk = (fileName, code, imports = [], isEntry = false) => ({
  type: "chunk",
  fileName,
  code,
  imports,
  isEntry,
});

test("counts shared static chunks once and excludes lazy chunks", () => {
  const bundle = {
    "entry.js": {
      ...chunk("entry.js", "entry", ["shared.js", "other.js"], true),
      dynamicImports: ["lazy.js"],
    },
    "shared.js": chunk("shared.js", "shared"),
    "other.js": chunk("other.js", "🚀", ["shared.js"]),
    "lazy.js": chunk("lazy.js", "large lazy code".repeat(100)),
  };
  assert.deepEqual(initialJavaScriptSizes(bundle), [
    { entry: "entry.js", bytes: Buffer.byteLength("entryshared🚀") },
  ]);
  assert.doesNotThrow(() => checkInitialJavaScriptBudget(bundle, 15));
  assert.throws(
    () => checkInitialJavaScriptBudget(bundle, 14),
    /budget is 14 bytes/,
  );
});

test("fails closed if the entry or a static dependency is missing", () => {
  assert.throws(() => initialJavaScriptSizes({}), /No JavaScript entry/);
  assert.throws(
    () =>
      initialJavaScriptSizes({
        "entry.js": chunk("entry.js", "x", ["missing.js"], true),
      }),
    /Missing initial JavaScript chunk/,
  );
});

test("runs the budget check after other build plugins", () => {
  const plugin = webBundleBudget();
  assert.equal(plugin.apply, "build");
  assert.equal(plugin.generateBundle.order, "post");
  assert.throws(
    () => plugin.generateBundle.handler({}, {}),
    /No JavaScript entry/,
  );
});
