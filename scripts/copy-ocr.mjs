// Copies the OCR engine into /public so it is served from our own domain
// (no third-party CDN: screenshots and requests never leave the site).
import { cpSync, mkdirSync, existsSync, readdirSync } from "node:fs";
const out = "public/ocr";
mkdirSync(out, { recursive: true });
const core = "node_modules/tesseract.js-core";
if (existsSync(core)) {
  for (const f of readdirSync(core)) if (f.endsWith(".wasm.js")) cpSync(`${core}/${f}`, `${out}/${f}`);
  cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
  cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", `${out}/eng.traineddata.gz`);
}
