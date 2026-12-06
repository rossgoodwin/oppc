// Builds app/assets/ui/vendor.js (xterm.js, CodeMirror), desk.js (the desk
// itself, from desk/), vendor.css and the Cousine font files.
import { build } from "esbuild";
import { cpSync, mkdirSync, readdirSync } from "node:fs";
const out = "../app/assets/ui";
await build({
  entryPoints: ["vendor.js"], bundle: true, minify: true, format: "iife",
  target: ["chrome69"], outfile: `${out}/vendor.js`, legalComments: "eof",
});
await build({
  entryPoints: ["desk/desk.js"], bundle: true, minify: false, format: "iife",
  target: ["chrome69"], outfile: `${out}/desk.js`,
});
cpSync("node_modules/@xterm/xterm/css/xterm.css", `${out}/vendor.css`);
mkdirSync(`${out}/fonts`, { recursive: true });
for (const f of readdirSync("node_modules/@fontsource/cousine/files")) {
  if (/^cousine-(latin|latin-ext|cyrillic|greek|vietnamese)-(400|700)-normal\.woff2$/.test(f))
    cpSync(`node_modules/@fontsource/cousine/files/${f}`, `${out}/fonts/${f}`);
}
console.log("ui vendor bundle built");
