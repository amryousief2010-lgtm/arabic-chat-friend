/**
 * Build a shipping-scoped Bootstrap 3.4.1 RTL stylesheet from the MIT Bootstrap CSS.
 * The commercial Zodex theme files are not copied.
 */
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const source = process.argv[2] || "/tmp/r5pack/package/dist/css/bootstrap.css";
const out = path.join(root, "src/components/shipping/bootstrap3-rtl.scoped.css");

const css = fs.readFileSync(source, "utf8").replace(/@font-face\s*\{[\s\S]*?\}\s*/g, "");

function flipValue(value) {
  return value
    .replace(/\bleft\b/g, "___LEFT___")
    .replace(/\bright\b/g, "left")
    .replace(/___LEFT___/g, "right");
}

function flipProp(prop) {
  return prop
    .replace(/left/g, "___L___")
    .replace(/right/g, "left")
    .replace(/___L___/g, "right");
}

function flipShorthand(prop, value) {
  if (!/^(margin|padding|border-width|border-style|border-color|border-radius)$/.test(prop)) return value;
  const parts = value.trim().split(/\s+/);
  if (parts.length === 4) return `${parts[0]} ${parts[3]} ${parts[2]} ${parts[1]}`;
  if (parts.length === 2 && /^(margin|padding)$/.test(prop)) return value;
  return value;
}

const rtl = postcss.parse(css);
rtl.walkDecls((decl) => {
  const nextProp = flipProp(decl.prop);
  let nextValue = decl.value;
  if (/left|right/.test(nextValue) && !/url\(/.test(nextValue)) nextValue = flipValue(nextValue);
  if (decl.prop === "direction" && nextValue === "ltr") nextValue = "rtl";
  decl.prop = nextProp;
  decl.value = flipShorthand(nextProp, nextValue);
});

function scopeSelector(selector) {
  return selector
    .split(",")
    .map((part) => {
      const sel = part.trim();
      if (!sel) return sel;
      if (sel === "html" || sel === "body" || sel === ":root") return ".zx-shell";
      if (sel.startsWith("html ") || sel.startsWith("body ")) return `.zx-shell ${sel.slice(sel.indexOf(" ") + 1)}`;
      if (sel === "*") return ".zx-shell, .zx-shell *";
      return `.zx-shell ${sel}`;
    })
    .join(", ");
}

rtl.walkRules((rule) => {
  if (rule.parent && rule.parent.type === "atrule" && /keyframes$/i.test(rule.parent.name)) return;
  rule.selector = scopeSelector(rule.selector);
});

const banner = `/* Bootstrap 3.4.1 RTL, scoped to .zx-shell. MIT License, Twitter, Inc. Generated from bootstrap@3.4.1. */\n`;
fs.writeFileSync(out, banner + rtl.toString());
console.log("wrote", out, fs.statSync(out).size);
