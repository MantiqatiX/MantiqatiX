export type EmployeeLegalRecord = Record<string, unknown>;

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
  return Array.isArray(value) && value.some((item) => {
    const audience = text(item).toUpperCase();
    return audience === "ALL" || audience === "EMPLOYEE";
  });
}

function sectorAllowsDocument(document: EmployeeLegalRecord, businessSectors: string[]): boolean {
  const sectors = Array.isArray(document.sector_codes)
    ? document.sector_codes.map((item) => text(item).toUpperCase()).filter(Boolean)
    : [];
  return sectors.length === 0 || businessSectors.some((sector) => sectors.includes(sector.toUpperCase()));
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
  businessSectors: string[];
  now?: string;
}): Array<{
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
    action_key: string;
    required: true;
    enabled: true;
    accepted: boolean;
    document: EmployeeLegalRecord;
    version: EmployeeLegalRecord;
  }> = [];
  const seen = new Set<string>();

  for (const rawRequirement of requirements) {
    const requirement = record(rawRequirement);
    if (!requirement || requirement.enabled !== true || requirement.required !== true) continue;
    const actionKey = text(requirement.action_key).toUpperCase();
    const documentType = text(requirement.document_type).toUpperCase();
    if (actionKey !== "EMPLOYEE_ACTIVATION" || documentType !== "EMPLOYEE_AGREEMENT") continue;

    const matchingDocuments = documents.flatMap((rawDocument) => {
      const document = record(rawDocument);
      if (!document || text(document.document_type).toUpperCase() !== documentType ||
          text(document.status).toUpperCase() !== "PUBLISHED" ||
          !audienceAllowsEmployee(document.target_audience) ||
          !sectorAllowsDocument(document, input.businessSectors)) return [];
      return [document];
    });

    for (const document of matchingDocuments) {
      const documentId = text(document.id);
      if (!documentId) continue;
      const currentVersion = versions
        .flatMap((rawVersion) => {
          const version = record(rawVersion);
          if (!version || text(version.document_id) !== documentId ||
              text(version.status).toUpperCase() !== "PUBLISHED" ||
              !versionIsEffective(version, nowMs)) return [];
          return [version];
        })
        .sort((a, b) => Number(b.version_number) - Number(a.version_number))[0];
      if (!currentVersion) continue;

      const versionId = text(currentVersion.id);
      const contentHash = text(currentVersion.content_hash).toLowerCase();
      const key = documentId + ":" + versionId;
      if (!versionId || !/^[a-f0-9]{64}$/.test(contentHash) || seen.has(key)) continue;
      seen.add(key);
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
        action_key: actionKey,
        required: true,
        enabled: true,
        accepted,
        document,
        version: currentVersion,
      });
    }
  }
  return result;
}
