import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../supabase/production-edge-function-manifest.json", import.meta.url), "utf8"));
const paths = new Set();
for (const fn of manifest.functions) {
  if (fn.source_path) paths.add(`${fn.source_path}/index.ts`);
  if (fn.production_snapshot_path) paths.add(`${fn.production_snapshot_path}/index.ts`);
}
for (const path of [...paths].sort()) console.log(path);
