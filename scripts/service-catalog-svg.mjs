import assert from "node:assert/strict";

const attributes = new Set([
  "viewBox", "preserveAspectRatio", "d", "points", "transform", "fill", "stroke",
  "fill-rule", "clip-rule", "stroke-linecap", "stroke-linejoin", "stroke-width",
  "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "fill-opacity",
  "stroke-opacity", "opacity", "x", "y", "x1", "x2", "y1", "y2", "width",
  "height", "cx", "cy", "r", "rx", "ry", "id", "offset", "stop-color",
  "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod", "clip-path",
  "mask", "href", "xlink:href",
]);
const elements = new Set([
  "svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon",
  "defs", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "use",
  "symbol", "title", "desc",
]);
const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:px|%)?$/i;
const pathChars = /^[A-Za-z0-9.,+\-\s]+$/;
const paint = /^(?:none|currentColor|transparent|#[0-9a-f]{3,8}|[a-z]+|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s]+\)|url\(#[A-Za-z_][\w.-]*\))$/i;

function escape(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function safeAttribute(name, value) {
  if (!attributes.has(name) || value.length > 16_384 || /[\u0000-\u001f]/.test(value)) return false;
  if (name === "viewBox") return /^[+\-0-9.eE,\s]+$/.test(value);
  if (name === "d" || name === "points") return pathChars.test(value);
  if (name === "fill" || name === "stroke" || name === "stop-color") return paint.test(value);
  if (["clip-path", "mask"].includes(name)) return /^url\(#[A-Za-z_][\w.-]*\)$/.test(value);
  if (["href", "xlink:href"].includes(name)) return /^#[A-Za-z_][\w.-]*$/.test(value);
  if (name === "id") return /^[A-Za-z_][\w.-]*$/.test(value);
  if (["fill-rule", "clip-rule"].includes(name)) return value === "nonzero" || value === "evenodd";
  if (name === "stroke-linecap") return ["butt", "round", "square"].includes(value);
  if (name === "stroke-linejoin") return ["miter", "round", "bevel"].includes(value);
  if (name === "gradientUnits") return ["objectBoundingBox", "userSpaceOnUse"].includes(value);
  if (name === "spreadMethod") return ["pad", "reflect", "repeat"].includes(value);
  if (name === "preserveAspectRatio") return /^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max))(?:\s+(?:meet|slice))?$/.test(value);
  if (name === "transform" || name === "gradientTransform")
    return /^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\s*\([0-9eE+.,\s-]+\)\s*)+$/.test(value);
  return numeric.test(value);
}

// Rebuild a small, static SVG vocabulary; strip unsupported/active nodes and attributes.
export function sanitizeServiceSvg(source, label = "logo") {
  assert.ok(Buffer.byteLength(source) <= 256 * 1024, `${label}: SVG exceeds 256 KiB`);
  assert.ok(!/<!doctype|<!entity/i.test(source), `${label}: XML declarations are not allowed`);
  const tokens = source.replace(/<!--[\s\S]*?-->/g, "").match(/<[^>]*>|[^<]+/g) ?? [];
  const stack = [];
  const output = [];
  let skipDepth = 0;
  let roots = 0;
  let nodes = 0;
  for (const token of tokens) {
    if (token.startsWith("<?")) continue;
    if (token.startsWith("<!")) throw new Error(`${label}: declarations are not allowed`);
    if (!token.startsWith("<")) {
      if (skipDepth === 0 && token.trim()) {
        if (!["title", "desc"].includes(stack.at(-1))) throw new Error(`${label}: unexpected text node`);
        output.push(token.replaceAll("&", "&amp;").replaceAll("<", "&lt;"));
      }
      continue;
    }
    const closing = /^<\//.test(token);
    const selfClosing = /\/>$/.test(token);
    const tagMatch = token.match(/^<\/?([A-Za-z][\w.-]*)/);
    if (!tagMatch) throw new Error(`${label}: invalid XML tag`);
    const tag = tagMatch[1];
    if (closing) {
      if (stack.pop() !== tag) throw new Error(`${label}: mismatched SVG tag`);
      if (skipDepth > 0) {
        skipDepth--;
        continue;
      }
      output.push(`</${tag}>`);
      continue;
    }
    nodes++;
    assert.ok(nodes <= 20_000 && stack.length < 64, `${label}: SVG structure limit exceeded`);
    if (skipDepth > 0 || !elements.has(tag)) {
      if (!selfClosing) {
        stack.push(tag);
        skipDepth++;
      }
      continue;
    }
    if (stack.length === 0) {
      roots++;
      assert.equal(tag, "svg", `${label}: expected an SVG root`);
    }
    const attrsText = token.slice(tagMatch[0].length, token.length - (selfClosing ? 2 : 1));
    const attrs = [];
    const seen = new Set();
    const regex = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let cursor = 0;
    for (const match of attrsText.matchAll(regex)) {
      if (attrsText.slice(cursor, match.index).trim()) throw new Error(`${label}: malformed SVG attribute`);
      cursor = match.index + match[0].length;
      const name = match[1] === "xlink:href" ? "href" : match[1];
      const value = (match[2] ?? match[3] ?? "").replace(/&(?:amp|quot|apos|lt|gt);/g, (entity) => ({"&amp;":"&", "&quot;":"\"", "&apos;":"'", "&lt;":"<", "&gt;":">"}[entity]));
      if (name === "xmlns") {
        assert.equal(tag, "svg");
        assert.equal(value, "http://www.w3.org/2000/svg");
        continue;
      }
      if (seen.has(name)) throw new Error(`${label}: duplicate SVG attribute`);
      seen.add(name);
      if (safeAttribute(name, value)) attrs.push(`${name}="${escape(value)}"`);
    }
    if (attrsText.slice(cursor).trim()) throw new Error(`${label}: malformed SVG attribute`);
    if (tag === "svg") attrs.unshift('xmlns="http://www.w3.org/2000/svg"');
    output.push(`<${tag}${attrs.length ? ` ${attrs.join(" ")}` : ""}${selfClosing ? "/>" : ">"}`);
    if (!selfClosing) stack.push(tag);
  }
  assert.equal(roots, 1, `${label}: SVG root missing`);
  assert.equal(stack.length, 0, `${label}: unclosed SVG tag`);
  return output.join("");
}
