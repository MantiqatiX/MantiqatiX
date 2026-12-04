import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("./index.ts",import.meta.url),"utf8");
assert.match(source,/global:\{headers:\{Authorization:auth\}\}/);
assert.match(source,/userClient\.rpc\("create_settlement_backend"/);
assert.match(source,/admin\.auth\.getUser\(auth\.slice\(7\)\.trim\(\)\)/);
console.log("SETTLEMENT_CREATE_USER_CONTEXT=PASS");
