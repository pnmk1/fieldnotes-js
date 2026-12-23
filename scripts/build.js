import { build } from "esbuild";
import { cp, mkdir } from "node:fs/promises";

await mkdir("dist/server", { recursive: true });
await cp("public", "dist/client", { recursive: true });
await build({
  entryPoints: ["src/client/main.jsx"], outfile: "dist/client/app.js", bundle: true, minify: true,
  define: { "process.env.NODE_ENV": '"production"' }
});
await build({
  entryPoints: ["src/server.js"], outfile: "dist/server/index.js", bundle: true,
  format: "esm", platform: "browser", loader: { ".mustache": "text" }
});
