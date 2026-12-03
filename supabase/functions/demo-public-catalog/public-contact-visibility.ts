type Row = Record<string, unknown>;

const asRecord = (value: unknown): Row =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Row
    : {};

const safeText = (value: unknown, maxLength: number): string =>
  typeof value === "string"
    ? value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLength)
    : "";

export interface ExplicitDemoPublicContact {
  phoneDisplay: string;
  address: string;
}

/**
 * Contact data is private by default. DEMO publication requires the same two
 * owner-consent gates as the main public directory: an explicit opt-in and
 * the server-set audit verification flag written only after a durable audit row.
 */
export function getExplicitDemoPublicContact(
  businessSettingsValue: unknown,
  branchValue: unknown,
): ExplicitDemoPublicContact {
  const settings = asRecord(businessSettingsValue);
  const profile = asRecord(settings.catalog_profile);

  if (
    profile.public_contact_enabled !== true ||
    profile.public_contact_consent_audit_verified !== true
  ) {
    return { phoneDisplay: "", address: "" };
  }

  const branch = asRecord(branchValue);
  return {
    phoneDisplay: safeText(
      branch.phone ||
      profile.phone_display ||
      profile.phone ||
      profile.whatsapp_phone ||
      profile.whatsapp_number ||
      settings.phone,
      40,
    ),
    address: safeText(branch.address || profile.address || settings.address, 500),
  };
}
