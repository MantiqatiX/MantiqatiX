import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../supabase/functions/demo-public-catalog/index.ts", import.meta.url),
  "utf8",
);
const contactHelper = await readFile(
  new URL("../supabase/functions/demo-public-catalog/contact-visibility.mjs", import.meta.url),
  "utf8",
);

assert.match(source, /import \{ getExplicitPublicContact \} from ["']\.\/contact-visibility\.mjs["']/);
assert.match(source, /const publicContact = getExplicitPublicContact\(/);
assert.match(source, /phone:\s*publicContact\.phoneDisplay\s*\|\|\s*publicContact\.whatsappNumber/);
assert.match(source, /phone:\s*publicContact\.phoneDisplay/);
assert.match(source, /address:\s*publicContact\.address/);
assert.match(contactHelper, /profile\.public_contact_enabled !== true/);
assert.match(contactHelper, /profile\.public_contact_consent_audit_verified !== true/);
assert.doesNotMatch(source, /phone:\s*String\(business\.settings\?\.phone\s*\|\|\s*branch\.phone/);
assert.doesNotMatch(source, /phone:\s*String\(branch\.phone/);
assert.doesNotMatch(source, /address:\s*String\(branch\.address/);
assert.doesNotMatch(source, /https:\/\/islamnagy2022-eng\.github\.io/);

console.log("DEMO_PUBLIC_CATALOG_CONTACT_CONSENT=PASS; contact output is sourced only from independently audited consent helper");
