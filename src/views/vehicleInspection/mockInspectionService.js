// shortcut: drafts live in memory only (lost on refresh; image Blobs do not serialize).
// Persist them if field use needs it.
const drafts = [];
const submissions = [];
const submissionKeys = new Set();
let nextId = 1;

function cloneValue(value) {
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value;
  if (Array.isArray(value)) return value.map(cloneValue);
  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((copy, key) => ({
      ...copy, [key]: cloneValue(value[key])
    }), {});
  }
  return value;
}

function createId(prefix) {
  const id = `${prefix}-${Date.now().toString(36)}-${nextId.toString(36)}`;
  nextId += 1;
  return id;
}

export function listMockInspectionDrafts(roundId) {
  return drafts
    .filter((draft) => !roundId || draft.round.id === roundId)
    .sort((first, second) => second.lastSavedAt.localeCompare(first.lastSavedAt))
    .map(cloneValue);
}

export function saveMockInspectionDraft(draft, draftId) {
  if (!draft || !draft.round || !draft.vehicle) {
    const error = new Error('A draft requires a selected round and vehicle.');
    error.code = 'INVALID_DRAFT';
    throw error;
  }
  const existingIndex = drafts.findIndex((entry) => (
    (draftId && entry.id === draftId)
    || (!draftId && entry.round.id === draft.round.id
      && entry.vehicle.vehicleId === draft.vehicle.vehicleId)
  ));
  const existing = existingIndex >= 0 ? drafts[existingIndex] : null;
  const saved = {
    ...cloneValue(draft),
    id: existing ? existing.id : createId('draft'),
    status: 'DRAFT',
    lastSavedAt: new Date().toISOString()
  };
  if (existingIndex >= 0) drafts[existingIndex] = saved;
  else drafts.push(saved);
  return cloneValue(saved);
}

export function removeMockInspectionDraft(draftId) {
  const index = drafts.findIndex((draft) => draft.id === draftId);
  if (index < 0) return false;
  drafts.splice(index, 1);
  return true;
}

export function submitMockInspection(result, draftId, submissionKey) {
  if (!result || !submissionKey) {
    const error = new Error('A submission and idempotency key are required.');
    error.code = 'INVALID_SUBMISSION';
    throw error;
  }
  if (submissionKeys.has(submissionKey)) {
    const error = new Error('This mock inspection was already submitted.');
    error.code = 'DUPLICATE_SUBMISSION';
    throw error;
  }
  const saved = {
    ...cloneValue(result),
    id: createId('inspection'),
    status: result.status,
    submittedAt: new Date().toISOString()
  };
  submissions.push(saved);
  submissionKeys.add(submissionKey);
  if (draftId) removeMockInspectionDraft(draftId);
  return cloneValue(saved);
}

export function listMockInspectionSubmissions(roundId) {
  return submissions
    .filter((submission) => !roundId || submission.round.id === roundId)
    .map(cloneValue);
}

export function clearMockInspectionDataForTests() {
  drafts.length = 0;
  submissions.length = 0;
  submissionKeys.clear();
  nextId = 1;
}
