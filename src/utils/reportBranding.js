export { default as reportWatermark } from './reportWatermark.json';
export const reportNotice = 'เอกสารนี้เป็นข้อมูลภายในของบริษัท ห้ามเผยแพร่หรือใช้งานนอกเหนือจากที่ได้รับอนุญาต';
export function reportHeading() {
  const timestamp = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Bangkok' }).replace(',', '');
  return `ข้อมูลจากระบบ ERP บริษัท  ·  ดาวน์โหลดเมื่อ ${timestamp} (เวลาไทย)`;
}
