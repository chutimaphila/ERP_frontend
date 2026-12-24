/** User message for a failed request to /api/user/signature. */
export default function signatureRequestErrorMessage(error) {
  const status = error && error.response && error.response.status;
  if (status === 401) return 'เซสชันหมดอายุหรือยังไม่ได้ยืนยันบัญชี Microsoft';
  if (status === 403) return 'ยืนยันคำขอไม่สำเร็จ กรุณาลองโหลดข้อมูลบัญชีแล้วลองใหม่';
  if (status === 413) return 'ภาพลายเซ็นมีขนาดใหญ่เกินกว่าที่ระบบรองรับ';
  if (status === 415) return 'รองรับเฉพาะภาพ PNG และ JPEG';
  if (status === 422) return 'ชื่อหรือภาพลายเซ็นไม่ผ่านการตรวจสอบ';
  if (status >= 500) return 'บริการลายเซ็นขัดข้อง กรุณาลองอีกครั้ง';
  return 'ไม่สามารถเชื่อมต่อบริการลายเซ็นได้ กรุณาลองอีกครั้ง';
}
