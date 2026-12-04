export type EmployeeLegalRecord = Record<string, unknown>;

export interface EmployeeLegalBusinessContext {
  businessId: string;
  sectorCode: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function record(value: unknown): EmployeeLegalRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as EmployeeLegalRecord
    : null;
}

export function matchEmployeeInvitation(
  rows: unknown,
  userId: string,
  confirmedEmail: string,
): EmployeeLegalRecord[] {
  if (!Array.isArray(rows) || !userId || !confirmedEmail) return [];
  const email = confirmedEmail.trim().toLowerCase();
  return rows.flatMap((item) => {
    const row = record(item);
    if (!row) return [];
    const rowEmail = text(row.email).toLowerCase();
    const status = text(row.status).toUpperCase();
    const linkedUserId = text(row.user_id);
    if (rowEmail !== email || !["INVITED", "ACTIVE"].includes(status)) return [];
    if (linkedUserId && linkedUserId !== userId) return [];
    return [row];
  });
}

function audienceAllowsEmployee(value: unknown): boolean {
  const values = typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  return values.some((item) => {
    const audience = text(item).toUpperCase();
    return audience === "ALL" || audience === "EMPLOYEE";
  });
}

function sectorAllowsDocument(document: EmployeeLegalRecord, sectorCode: string): boolean {
  const sectors = Array.isArray(document.sector_codes)
    ? document.sector_codes.map((item) => text(item).toUpperCase()).filter(Boolean)
    : [];
  return sectors.length === 0 || (Boolean(sectorCode) && sectors.includes(sectorCode.toUpperCase()));
}

function versionIsEffective(version: EmployeeLegalRecord, nowMs: number): boolean {
  const effective = text(version.effective_at) || text(version.published_at);
  if (!effective) return true;
  const timestamp = Date.parse(effective);
  return Number.isFinite(timestamp) && timestamp <= nowMs;
}

export function selectCurrentEmployeeLegalDocuments(input: {
  requirements: unknown;
  documents: unknown;
  versions: unknown;
  consents: unknown;
  userId: string;
  businessContexts: EmployeeLegalBusinessContext[];
  now?: string;
}): Array<{
  businessId: string;
  action_key: string;
  required: true;
  enabled: true;
  accepted: boolean;
  document: EmployeeLegalRecord;
  version: EmployeeLegalRecord;
}> {
  const requirements = Array.isArray(input.requirements) ? input.requirements : [];
  const documents = Array.isArray(input.documents) ? input.documents : [];
  const versions = Array.isArray(input.versions) ? input.versions : [];
  const consents = Array.isArray(input.consents) ? input.consents : [];
  const nowMs = Date.parse(input.now ?? new Date().toISOString());
  const result: Array<{
    businessId: string;
    action_key: string;
    required: true;
    enabled: true;
    accepted: boolean;
    document: EmployeeLegalRecord;
    version: EmployeeLegalRecord;
  }> = [];

  for (const context of input.businessContexts) {
    const businessId = text(context.businessId);
    if (!businessId) continue;
    const sectorCode = text(context.sectorCode).toUpperCase();

    for (const rawRequirement of requirements) {
      const requirement = record(rawRequirement);
      if (!requirement || requirement.enabled !== true || requirement.required !== true) continue;
      const actionKey = text(requirement.action_key).toUpperCase();
      const documentType = text(requirement.document_type).toUpperCase();
      if (actionKey !== "EMPLOYEE_ACTIVATION" || documentType !== "EMPLOYEE_AGREEMENT") continue;
      // Match legal_effective_version(..., requirement.target_audience, business_id).
      // A misconfigured audience must fail closed instead of silently widening access.
      if (!audienceAllowsEmployee(requirement.target_audience)) continue;

      const candidates = documents.flatMap((rawDocument) => {
        const document = record(rawDocument);
        if (!document || text(document.document_type).toUpperCase() !== documentType ||
            text(document.status).toUpperCase() !== "PUBLISHED" ||
            !audienceAllowsEmployee(document.target_audience) ||
            !sectorAllowsDocument(document, sectorCode)) return [];

        return versions.flatMap((rawVersion) => {
          const version = record(rawVersion);
          const versionNumber = Number(version?.version_number);
          if (!version || text(version.document_id) !== text(document.id) ||
              text(version.status).toUpperCase() !== "PUBLISHED" ||
              !Number.isInteger(versionNumber) || versionNumber < 1 ||
              !versionIsEffective(version, nowMs)) return [];
          return [{ document, version }];
        });
      }).sort((a, b) => Number(b.version.version_number) - Number(a.version.version_number));

      // The database function selects one effective version across all eligible
      // documents for this business, not one version per matching document.
      const current = candidates[0];
      if (!current) continue;

      const documentId = text(current.document.id);
      const versionId = text(current.version.id);
      const contentHash = text(current.version.content_hash).toLowerCase();
      // Never fall back to an older version when the selected current version
      // has a missing or malformed integrity hash.
      if (!documentId || !versionId || !/^[a-f0-9]{64}$/.test(contentHash)) continue;

      const accepted = consents.some((rawConsent) => {
        const consent = record(rawConsent);
        return Boolean(consent &&
          text(consent.user_id) === input.userId &&
          text(consent.document_id) === documentId &&
          text(consent.document_version_id) === versionId &&
          text(consent.consent_status).toUpperCase() === "ACCEPTED" &&
          text(consent.content_hash).toLowerCase() === contentHash);
      });
      result.push({
        businessId,
        action_key: actionKey,
        required: true,
        enabled: true,
        accepted,
        document: current.document,
        version: current.version,
      });
    }
  }
  return result;
}
