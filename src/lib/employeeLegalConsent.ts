type UnknownRecord = Record<string, unknown>;

export interface EmployeeLegalPendingDocument {
  actionKey: string;
  documentId: string;
  documentType: string;
  title: string;
  versionId: string;
  versionNumber: number;
  content: string;
  contentHash: string;
}

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Normalize the authenticated legal-center Edge Function response.
 * Only server-returned, required, enabled, unaccepted employee documents
 * are eligible for display. The caller never supplies user/document identity
 * to an authorization decision.
 */
export function normalizeEmployeeLegalPending(value: unknown): EmployeeLegalPendingDocument[] {
  const payload = asRecord(value);
  if (!payload || payload.success !== true || !Array.isArray(payload.pending)) {
    throw new Error('LEGAL_CENTER_INVALID_RESPONSE');
  }
  if (Array.isArray(payload.blockedRequirements) && payload.blockedRequirements.length > 0) {
    throw new Error('LEGAL_DOCUMENT_NOT_PUBLISHED');
  }

  const seen = new Map<string, string>();
  const result: EmployeeLegalPendingDocument[] = [];
  for (const item of payload.pending) {
    const row = asRecord(item);
    if (!row || row.accepted === true || row.required !== true || row.enabled !== true) continue;
    const document = asRecord(row.document);
    const version = asRecord(row.version);
    if (!document || !version) continue;

    const actionKey = readText(row.action_key).toUpperCase();
    const documentId = readText(document.id);
    const documentType = readText(document.document_type).toUpperCase();
    const title = readText(document.title);
    const versionId = readText(version.id);
    const versionNumber = Number(version.version_number);
    const content = typeof version.content === 'string' ? version.content : '';
    const contentHash = readText(version.content_hash);
    const key = documentId + ':' + versionId;
    const signature = [actionKey, documentType, title, String(versionNumber), content, contentHash.toLowerCase()].join('\\u0000');

    if (!actionKey || !documentId || !documentType || !title || !versionId ||
        !Number.isInteger(versionNumber) || versionNumber < 1 ||
        !content.trim() || !/^[a-f0-9]{64}$/i.test(contentHash)) {
      throw new Error('LEGAL_CENTER_INVALID_DOCUMENT');
    }

    const previousSignature = seen.get(key);
    if (previousSignature !== undefined) {
      if (previousSignature !== signature) throw new Error('LEGAL_CENTER_INVALID_DOCUMENT');
      continue;
    }
    seen.set(key, signature);
    result.push({
      actionKey, documentId, documentType, title,
      versionId, versionNumber, content, contentHash,
    });
  }
  return result;
}
