export const DOCUMENT_SCOPES = {
  INDIVIDUAL: 'individual',
  FACTORY: 'factory',
  CYCLE: 'cycle'
};

export function buildDocumentManagementUrl(context = {}) {
  const allowedKeys = ['scope', 'inspectionId', 'cycleId', 'factoryId'];
  const params = new URLSearchParams();
  allowedKeys.forEach((key) => {
    if (context[key] !== undefined && context[key] !== null && String(context[key]) !== '') {
      params.set(key, String(context[key]));
    }
  });
  const query = params.toString();
  return `/app/vehicle-inspection/documents${query ? `?${query}` : ''}`;
}

export function getDocumentTemplateCode(scope) {
  return scope === DOCUMENT_SCOPES.INDIVIDUAL ? 'F-MA-003 Rev.05' : 'F-MA-008';
}

export function getSignatureSlots(scope) {
  if (scope === DOCUMENT_SCOPES.INDIVIDUAL) {
    return [
      { id: 'inspector', label: 'ผู้ตรวจ' },
      { id: 'acknowledger', label: 'ผู้รับทราบ/อนุมัติ' }
    ];
  }
  return [
    { id: 'inspector', label: 'ผู้ตรวจสอบ · Maintenance' },
    { id: 'acknowledger', label: 'ผู้รับทราบ · OP' },
    { id: 'approver', label: 'ผู้อนุมัติ · หัวหน้าแผนก Maintenance' }
  ];
}
