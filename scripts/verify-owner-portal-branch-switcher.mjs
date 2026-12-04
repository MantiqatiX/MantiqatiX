import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const portal = await readFile(new URL("../src/components/public/PublicOwnerPortal.tsx", import.meta.url), "utf8");
const edge = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const branchScope = await readFile(new URL("../supabase/functions/catalog-admin/_shared/branch-scope.mjs", import.meta.url), "utf8");

const loaderStart = client.indexOf("export async function loadOwnerCatalogWorkspaceForBranch");
assert.notEqual(loaderStart, -1, "owner branch switching must use a dedicated workspace loader");
const loaderEnd = client.indexOf("export async function saveOwnerBusinessProfile", loaderStart);
assert.notEqual(loaderEnd, -1, "branch loader must have a bounded function body");
const loader = client.slice(loaderStart, loaderEnd);

assert.match(loader, /workspace\.isBranchScoped/, "branch-only accounts must not be able to request another branch");
assert.match(loader, /workspace\.branches\.find\(\(branch\) => branch\.id === branchId\)/, "requested branches must be selected from the server-provided allowed branch list");
assert.match(loader, /branch_id:\s*null/, "branch switching must preserve the business-wide membership context");
assert.match(loader, /workspace\.isPlatformAdmin/, "registered platform scope must be retained when reloading a branch");
assert.match(loader, /branchId,\s*\n\s*\);/, "branch ID must be sent as the explicit server read scope");

assert.match(edge, /catalogMembershipMatchesBranch\(m, branchId\)/, "server membership lookup must delegate to the shared branch-scope guard");
assert.match(branchScope, /\["MANAGER", "BRANCH_MANAGER"\]\.includes\(role\)/, "manager roles must be explicitly identified by the shared branch-scope guard");
assert.match(branchScope, /if \(\["MANAGER", "BRANCH_MANAGER"\]\.includes\(role\) && !membershipBranchId\) return false;/, "branch managers without an assigned branch must be denied");
assert.match(branchScope, /return !membershipBranchId \|\| membershipBranchId === String\(requestedBranchId \|\| ""\);/, "assigned branch memberships must match only the requested branch");

const edgeReadStart = edge.indexOf('if (action === "CATALOG_READ")');
const edgeReadEnd = edge.indexOf('if (action === "BUSINESS_PROFILE_UPSERT")', edgeReadStart);
assert.ok(edgeReadStart >= 0 && edgeReadEnd > edgeReadStart, "server must implement the protected catalog read action");
const edgeRead = edge.slice(edgeReadStart, edgeReadEnd);
assert.match(edgeRead, /branchOnlyMemberships/, "server must derive branch restrictions from database memberships");
assert.match(edgeRead, /allowed\.has\(String\(b\.id\)\)/, "server must filter the branch list to authorized branch memberships");
assert.match(edgeRead, /!branches\.some\(\(b: any\) => String\(b\.id\) === chosenBranch\)\)\s*\{\s*return out\(origin, \{ error: "BRANCH_SCOPE_FORBIDDEN" \}/, "server must reject unauthorized requested branches");

assert.match(portal, /!selectedWorkspace\.isBranchScoped && selectedWorkspace\.branches\.length > 1/, "branch selector must be hidden for branch-scoped users");
assert.match(portal, /handleBranchChange\(event\.target\.value\)/, "branch changes must reload a fresh catalogue from the server");
assert.match(portal, /workspace\.id === previousWorkspaceId \? nextWorkspace : workspace/, "branch switching must preserve other workspaces");
assert.match(portal, /isSwitchingBranch/, "branch reload must expose a pending state to prevent overlapping selection changes");

console.log("OWNER_PORTAL_BRANCH_SWITCHER=PASS; business-wide switch only; server membership scope retained; unauthorized branch denied; other workspaces preserved");
