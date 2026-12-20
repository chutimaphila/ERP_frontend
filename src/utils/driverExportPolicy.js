// These keys are present in the approved Driver export configuration or its
// profile-detail projection. Unknown keys are rejected by the export column
// configuration allowlist at the point of generation.
export const SENSITIVE_DRIVER_EXPORT_KEYS = [
  'IDENNO',
  'RFID',
  'BDATE',
  'DRIVER_ADDRESS',
  'IDCARD_EXP',
  'IDCARD_AVAILABLE',
  'BANK_OWNER',
  'BANK_ACCOUNT',
  'BANK_NAME'
];

export function getPermittedDriverExportColumns(columns, canReadSensitive) {
  if (!Array.isArray(columns)) return [];
  return columns.filter((column) => (
    column
    && typeof column.key === 'string'
    && (canReadSensitive === true || !SENSITIVE_DRIVER_EXPORT_KEYS.includes(column.key))
  ));
}

export function sanitizeDriverExportColumnKeys(selectedKeys, columns, canReadSensitive) {
  if (!Array.isArray(selectedKeys)) return [];
  const allowedKeys = new Set(
    getPermittedDriverExportColumns(columns, canReadSensitive).map((column) => column.key)
  );
  return Array.from(new Set(selectedKeys.filter((key) => allowedKeys.has(key))));
}
