import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";

const files = [
  "supabase/functions/erp-purchase-order-create/index.ts",
  "supabase/functions/erp-purchase-order-status/index.ts",
  "supabase/functions/erp-purchase-order-item/index.ts",
  "supabase/functions/erp-purchase-receive/index.ts",
  "supabase/functions/erp-purchase-orders/index.ts",
  "supabase/functions/erp-purchase-order-detail/index.ts",
  "supabase/functions/erp-purchase-order-lookups/index.ts",
];

let failed = false;
for (const file of files) {
  try {
    const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    await transform(source, { loader: "ts", target: "es2022", format: "esm" });
    console.log("PASS " + file + " (TypeScript syntax)");
  } catch (error) {
    failed = true;
    console.error(file + ": " + (error instanceof Error ? error.message : "SYNTAX_CHECK_FAILED"));
  }
}
if (failed) process.exitCode = 1;
