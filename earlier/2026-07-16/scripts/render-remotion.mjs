import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";

const outputLocation = process.argv[2];

if (!outputLocation) {
  throw new Error("Usage: node scripts/render-remotion.mjs <output.mp4>");
}

let stdin = "";

for await (const chunk of process.stdin) {
  stdin += chunk;
}

const inputProps = JSON.parse(stdin);
const entryPoint = path.join(process.cwd(), "remotion", "index.ts");
const serveUrl = await bundle({
  entryPoint,
  webpackOverride: (config) => config
});
const composition = await selectComposition({
  id: "ProductPromo",
  inputProps,
  serveUrl
});

await renderMedia({
  codec: "h264",
  composition,
  concurrency: 1,
  inputProps,
  outputLocation,
  serveUrl
});
