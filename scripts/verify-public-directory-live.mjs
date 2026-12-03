import fs from 'node:fs';

const endpoint = 'https://moyhiluyhjsujhwlyeuu.supabase.co/functions/v1/public-catalog-directory';
const origin = 'https://mantiqatix.github.io';
const failClosed = process.env.PUBLIC_DIRECTORY_FAIL_CLOSED === 'true';
const outputPath = process.env.GITHUB_OUTPUT;

function writeOutputs(enabled) {
  if (!outputPath) return;
  fs.appendFileSync(outputPath, 'cors_verified=' + String(enabled) + '\nlaunch_enabled=' + String(enabled) + '\n');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function header(response, name) {
  return String(response.headers.get(name) || '').trim();
}

async function run() {
  const timeout = AbortSignal.timeout(20000);
  const preflight = await fetch(endpoint, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'apikey,content-type',
    },
    signal: timeout,
  });

  assert(preflight.status === 200, 'PUBLIC_DIRECTORY_PREFLIGHT_STATUS_' + preflight.status);
  assert(header(preflight, 'access-control-allow-origin') === origin, 'PUBLIC_DIRECTORY_PREFLIGHT_ORIGIN_MISMATCH');
  const methods = header(preflight, 'access-control-allow-methods').toUpperCase();
  assert(methods.includes('GET') && methods.includes('OPTIONS'), 'PUBLIC_DIRECTORY_PREFLIGHT_METHODS_INVALID');
  const allowedHeaders = header(preflight, 'access-control-allow-headers').toLowerCase();
  assert(allowedHeaders.includes('apikey') && allowedHeaders.includes('content-type'), 'PUBLIC_DIRECTORY_PREFLIGHT_HEADERS_INVALID');

  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Origin: origin, Accept: 'application/json' },
    cache: 'no-store',
    signal: timeout,
  });

  assert(response.status === 200, 'PUBLIC_DIRECTORY_GET_STATUS_' + response.status);
  assert(header(response, 'access-control-allow-origin') === origin, 'PUBLIC_DIRECTORY_GET_ORIGIN_MISMATCH');
  const payload = await response.json();
  assert(payload && payload.accessMode === 'PUBLIC_DIRECTORY_READ_ONLY', 'PUBLIC_DIRECTORY_ACCESS_MODE_INVALID');
  assert(Array.isArray(payload.businesses), 'PUBLIC_DIRECTORY_BUSINESSES_INVALID');
  assert(payload.businesses.length > 0, 'PUBLIC_DIRECTORY_NO_APPROVED_BUSINESSES');

  let itemCount = 0;
  let priceCount = 0;
  let contactCount = 0;

  for (const business of payload.businesses) {
    assert(String(business.status || '').toUpperCase() === 'ACTIVE', 'PUBLIC_DIRECTORY_INACTIVE_BUSINESS');
    assert(
      business.isOfficialShowcase === true ||
      (business.publicEnabled === true && business.catalogPublished === true),
      'PUBLIC_DIRECTORY_UNPUBLISHED_BUSINESS',
    );

    const profile = business.profile && typeof business.profile === 'object' ? business.profile : {};
    const contactConsent = profile.public_contact_enabled === true &&
      profile.public_contact_consent_audit_verified === true;
    const contactValues = [
      profile.phoneDisplay,
      profile.whatsappNumber,
      profile.whatsappUrl,
      profile.address,
      profile.google_maps_url,
    ];
    const branchRows = Array.isArray(business.branches) ? business.branches : [];
    if (!contactConsent) {
      assert(contactValues.every((value) => !value), 'PUBLIC_DIRECTORY_UNCONSENTED_CONTACT_FIELD');
      assert(!Array.isArray(profile.additionalContactPhones) || profile.additionalContactPhones.length === 0, 'PUBLIC_DIRECTORY_UNCONSENTED_EXTRA_CONTACT');
      for (const branch of branchRows) {
        assert(!branch.address && !branch.phoneDisplay && !branch.whatsappUrl && !branch.googleMapsUrl,
          'PUBLIC_DIRECTORY_UNCONSENTED_BRANCH_CONTACT');
        assert(branch.latitude == null && branch.longitude == null,
          'PUBLIC_DIRECTORY_UNCONSENTED_BRANCH_COORDINATES');
      }
    } else if (contactValues.some(Boolean)) {
      contactCount += 1;
    }

    const items = Array.isArray(business.items) ? business.items : [];
    const publicPriceItemIds = new Set();
    for (const item of items) {
      assert(String(item.status || '').toUpperCase() === 'ACTIVE', 'PUBLIC_DIRECTORY_INACTIVE_ITEM');
      const visibility = item.metadata && item.metadata.catalog_public ? item.metadata.catalog_public : {};
      assert(visibility.is_available === true, 'PUBLIC_DIRECTORY_UNAVAILABLE_ITEM');
      if (visibility.show_price === true) publicPriceItemIds.add(String(item.id));
    }
    const prices = Array.isArray(business.prices) ? business.prices : [];
    for (const price of prices) {
      assert(publicPriceItemIds.has(String(price.catalog_item_id)), 'PUBLIC_DIRECTORY_PRIVATE_PRICE');
    }
    itemCount += items.length;
    priceCount += prices.length;
  }

  const branchBusiness = payload.businesses.find((business) =>
    typeof business.slug === 'string' && business.slug.length > 0 &&
    Array.isArray(business.branches) && business.branches.length > 0
  );
  assert(branchBusiness, 'PUBLIC_DIRECTORY_NO_ACTIVE_BRANCH_FOR_DETAIL_SMOKE');
  const requestedBranch = branchBusiness.branches[0];
  assert(typeof requestedBranch.id === 'string' && requestedBranch.id.length > 0,
    'PUBLIC_DIRECTORY_BRANCH_ID_INVALID');

  const branchUrl = new URL(endpoint);
  branchUrl.searchParams.set('slugs', branchBusiness.slug);
  branchUrl.searchParams.set('branch_id', requestedBranch.id);
  const branchResponse = await fetch(branchUrl, {
    method: 'GET',
    headers: { Origin: origin, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  assert(branchResponse.status === 200, 'PUBLIC_DIRECTORY_BRANCH_GET_STATUS_' + branchResponse.status);
  assert(header(branchResponse, 'access-control-allow-origin') === origin,
    'PUBLIC_DIRECTORY_BRANCH_GET_ORIGIN_MISMATCH');
  const branchPayload = await branchResponse.json();
  assert(branchPayload && branchPayload.accessMode === 'PUBLIC_DIRECTORY_READ_ONLY',
    'PUBLIC_DIRECTORY_BRANCH_ACCESS_MODE_INVALID');
  assert(Array.isArray(branchPayload.businesses) && branchPayload.businesses.length === 1,
    'PUBLIC_DIRECTORY_BRANCH_SCOPE_NOT_EXACT');
  const selectedBusiness = branchPayload.businesses[0];
  assert(String(selectedBusiness.id) === String(branchBusiness.id),
    'PUBLIC_DIRECTORY_BRANCH_WRONG_BUSINESS');
  assert(String(selectedBusiness.selectedBranchId) === String(requestedBranch.id),
    'PUBLIC_DIRECTORY_BRANCH_SELECTION_MISMATCH');
  assert(
    Array.isArray(selectedBusiness.branches) &&
    selectedBusiness.branches.some((branch) => String(branch.id) === String(requestedBranch.id)),
    'PUBLIC_DIRECTORY_SELECTED_BRANCH_NOT_RETURNED',
  );

  const otherBusiness = payload.businesses.find((business) =>
    String(business.id) !== String(branchBusiness.id) &&
    Array.isArray(business.branches) &&
    business.branches.some((branch) => branch && branch.id)
  );
  const foreignBranchId = otherBusiness
    ? otherBusiness.branches[0].id
    : 'foreign-branch-id-not-in-this-business';
  const foreignBranchUrl = new URL(endpoint);
  foreignBranchUrl.searchParams.set('slugs', branchBusiness.slug);
  foreignBranchUrl.searchParams.set('branch_id', String(foreignBranchId));
  const foreignBranchResponse = await fetch(foreignBranchUrl, {
    method: 'GET',
    headers: { Origin: origin, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  assert(foreignBranchResponse.status === 200,
    'PUBLIC_DIRECTORY_FOREIGN_BRANCH_GET_STATUS_' + foreignBranchResponse.status);
  assert(header(foreignBranchResponse, 'access-control-allow-origin') === origin,
    'PUBLIC_DIRECTORY_FOREIGN_BRANCH_GET_ORIGIN_MISMATCH');
  const foreignBranchPayload = await foreignBranchResponse.json();
  assert(foreignBranchPayload && Array.isArray(foreignBranchPayload.businesses) &&
    foreignBranchPayload.businesses.length === 0,
  'PUBLIC_DIRECTORY_CROSS_BUSINESS_BRANCH_NOT_REJECTED');

  writeOutputs(true);
  process.stdout.write(
    'PUBLIC_DIRECTORY_BRANCH_DETAIL_SMOKE=PASS; branch_detail=PASS; foreign_branch=REJECTED; ' +
    'PUBLIC_DIRECTORY_LIVE_SMOKE=PASS; OPTIONS=200; GET=200; canonical CORS exact; businesses=' +
    payload.businesses.length + '; public_items=' + itemCount + '; explicitly_public_prices=' +
    priceCount + '; consented_contact_profiles=' + contactCount + '\n',
  );
}

try {
  await run();
} catch (error) {
  writeOutputs(false);
  const message = error instanceof Error ? error.message : 'PUBLIC_DIRECTORY_LIVE_SMOKE_FAILED';
  process.stderr.write(message + '\n');
  if (!failClosed) process.exitCode = 1;
  else process.stdout.write('PUBLIC_DIRECTORY_LIVE_SMOKE=FAIL_CLOSED; homepage will deploy with live data disabled.\n');
}
