const MAX_SIGNATURE_BYTES = 1024 * 1024;
const SIGNATURE_DATA_URI_PATTERN = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;

function getSignatureDataUriSize(dataUri) {
  const match = typeof dataUri === 'string' && dataUri.match(SIGNATURE_DATA_URI_PATTERN);
  if (!match || match[2].length % 4 === 1) return null;
  const padding = (match[2].match(/=*$/) || [''])[0].length;
  return Math.floor((match[2].length * 3) / 4) - padding;
}

/** What is wrong with the name under a signature, '' = nothing. */
export function validateSignatureName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return 'กรุณากรอกชื่อ-นามสกุลใต้ลายเซ็น';
  if (Array.from(name).length > 300) return 'ชื่อ-นามสกุลต้องไม่เกิน 300 ตัวอักษร';
  if (/\p{Cc}/u.test(name)) return 'ชื่อ-นามสกุลมีอักขระที่ไม่รองรับ';
  return '';
}

/** What is wrong with a signature picture, '' = nothing. */
export function validateSignatureDataUri(dataUri) {
  const byteSize = getSignatureDataUriSize(dataUri);
  if (byteSize === null || byteSize === 0) return 'ไฟล์ลายเซ็นต้องเป็น PNG หรือ JPEG ที่ถูกต้อง';
  if (byteSize > MAX_SIGNATURE_BYTES) return 'ไฟล์ลายเซ็นต้องมีขนาดไม่เกิน 1 MiB';
  return '';
}
