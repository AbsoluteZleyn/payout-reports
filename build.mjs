import { build } from "esbuild";
import { cpSync } from "node:fs";
await build({
  entryPoints: ["app.tsx"],
  bundle: true,
  minify: true,
  outfile: "dist/app.js",
  target: "es2022",
  legalComments: "eof",
});
for (const f of ["media", "index.html", "OFL.txt", "auto.css"])
  cpSync(f, "dist/" + f, { recursive: true });
cpSync(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "dist/pdf.worker.min.mjs",
);
