/**
 * Scope the Round 4 Zodex layout stylesheets under .zx-shell.
 * Source CSS stays outside the repo; only the scoped result is committed.
 */
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cssDir = process.argv[2] || "/tmp/r4/zodex-dom-clean/css";
const htmlDir = process.argv[3] || "/tmp/r4/zodex-dom-clean";
const out = path.join(root, "src/components/shipping/zodex-layout.scoped.css");

const order = [
  "global__plugins__bootstrap__css__bootstrap-rtl.css",
  "global__plugins__bootstrap__css__bootstrap-5-grid.rtl.min.css",
  "global__plugins__bootstrap__css__bootstrap-5-utilities.min.css",
  "global__fonts__google__fonts.css",
  "global__css__components-rtl.css",
  "global__css__plugins-rtl.css",
  "admin__layout__css__layout-rtl.css",
  "admin__layout__css__themes__darkblue-rtl.css",
  "admin__layout__css__custom-rtl.css",
  "global__css__style.css",
  "admin__layout__css__navigation-shell.css",
  "admin__layout__css__accordion-system.css",
  "global__plugins__datatables__plugins__bootstrap__dataTables.bootstrap-rtl.css",
  "global__css__datatables.min.css",
  "global__css__main.css",
  "global__css__edit-rtl.css",
  "global__css__help-text.css",
  "admin-area__templates__js__select2__select2.min.css",
  "ajax__libs__select2__4.0.13__css__select2.min.css",
  "admin__layout__css__select2-unified.css",
  "global__css__simpleSelect.css",
  "global__plugins__multipleselect__multiple-select.css",
  "global__plugins__bootstrap-switch__css__bootstrap-switch-rtl.min.css",
];

function scopeOne(selector) {
  let sel = selector.trim();
  if (!sel) return sel;
  sel = sel.replace(/^:root\b/, ".zx-shell");
  sel = sel.replace(/^html(\[[^\]]*\])?/, ".zx-shell$1");
  sel = sel.replace(/^body\b/, ".zx-shell");
  if (sel.startsWith(".zx-shell")) return sel;
  if (sel.startsWith(".navigation-shell-rtl")) return `.zx-shell${sel}`;
  if (sel.startsWith(".navigation-shell")) return `.zx-shell${sel}`;
  return `.zx-shell ${sel}`;
}

function scopeSelector(selector) {
  return selector.split(",").map(scopeOne).join(", ");
}

function scopeCss(css) {
  const ast = postcss.parse(css);
  ast.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/i.test(rule.parent.name)) return;
    rule.selector = scopeSelector(rule.selector);
  });
  return ast.toString();
}

const chunks = [];
for (const file of order) {
  const full = path.join(cssDir, file);
  if (!fs.existsSync(full)) continue;
  chunks.push(`/* ${file} */\n${scopeCss(fs.readFileSync(full, "utf8"))}`);
}

const styles = [];
for (const name of fs.readdirSync(htmlDir).filter((f) => f.endsWith(".html"))) {
  const html = fs.readFileSync(path.join(htmlDir, name), "utf8");
  for (const match of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) styles.push(match[1]);
}
chunks.push(`/* snapshot inline styles */\n${scopeCss(styles.join("\n"))}`);

let css = chunks.join("\n");
css = css
  .replace(/#f22b07/gi, "#662D8C")
  .replace(/#6a0101/gi, "#4b2168")
  .replace(/#800000/gi, "#662D8C");

const banner = `/* Scoped shipping layout generated from Round 4 computed geometry. Brand colours are COC. */\n.zx-shell{--color-theme:#000000;--color-sidebar:#662D8C;--color-navbar:#4b2168;--color-font:#ffffff;}\n`;
fs.writeFileSync(out, banner + css);
console.log("wrote", out, fs.statSync(out).size);
