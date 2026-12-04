import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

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
  const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    reportDiagnostics: true,
  });
  const errors = (result.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    failed = true;
    for (const error of errors) {
      console.error(file + ": " + ts.flattenDiagnosticMessageText(error.messageText, "\n"));
    }
  } else {
    console.log("PASS " + file + " (TypeScript syntax)");
  }
}
if (failed) process.exitCode = 1;
