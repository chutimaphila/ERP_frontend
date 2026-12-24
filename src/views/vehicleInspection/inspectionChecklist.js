// passRemark: a passed item may still carry an optional note (e.g. tyre wear, a loose seat belt)
export const INSPECTION_CHECKLIST_GROUPS = [
  {
    id: 'engine-transmission',
    title: 'เครื่องยนต์และระบบส่งกำลัง',
    items: [
      { id: 1, label: 'ระยะการเปลี่ยนถ่ายน้ำมันเครื่อง เกียร์ เฟืองท้าย' },
      { id: 2, label: 'ของเหลวต่าง ๆ' },
      { id: 3, label: 'ระบบแอร์' },
      { id: 4, label: 'สายพานหม้อน้ำ สั้น ยาว' },
      { id: 5, label: 'สายพานเครื่อง' },
      { id: 6, label: 'สายพานคอมแอร์' },
      { id: 7, label: 'สายพานไดร์ 12V, 24V' },
      { id: 8, label: 'สภาพตัวถัง' },
      { id: 9, label: 'สภาพเครื่องยนต์โดยรวม' },
      { id: 10, label: 'ระบบส่งกำลัง' }
    ]
  },
  {
    id: 'electrical-tires',
    title: 'ระบบไฟและสภาพยาง',
    items: [
      { id: 11, label: 'ไฟเตือนหน้าปัด' },
      { id: 12, label: 'ระบบไฟส่องสว่าง ไฟถอย ไฟเบรก ไฟเลี้ยว ไฟส่องป้าย' },
      { id: 13, label: 'แตร' },
      {
        id: 14, label: 'สภาพยาง', criteria: 'อายุการใช้งานไม่เกิน 2 ปี', passRemark: true
      },
      { id: 15, label: 'แรงดันลม', criteria: 'Bus 120–130 PSI / Van 40–50 PSI' }
    ]
  },
  {
    id: 'safety-cabin',
    title: 'ระบบความปลอดภัยและห้องโดยสาร',
    items: [
      { id: 16, label: 'ทางออกฉุกเฉิน' },
      { id: 17, label: 'ประตูขึ้นลง' },
      { id: 18, label: 'แบตเตอรี่', criteria: 'อายุการใช้งานไม่เกิน 2 ปี' },
      { id: 19, label: 'ระบบเบรก' },
      { id: 20, label: 'ยางปัดน้ำฝน' },
      { id: 21, label: 'ที่นั่งผู้โดยสารมั่นคงแข็งแรง', passRemark: true },
      { id: 22, label: 'เข็มขัดนิรภัย', passRemark: true },
      { id: 23, label: 'กระจกรอบรถ มองข้าง', passRemark: true }
    ]
  },
  {
    id: 'emergency-equipment',
    title: 'อุปกรณ์ฉุกเฉิน',
    items: [
      { id: 24, label: 'กรวย 2 (Bus) / สามเหลี่ยม 2 (Van)' },
      { id: 25, label: 'ค้อนทุบกระจก', criteria: 'Bus 6 / Van 2' },
      { id: 26, label: 'ไฟทับทิม / แถบสะท้อนแสง', criteria: 'Bus 8 จุด' },
      { id: 27, label: 'ไฟกระพริบ' },
      { id: 28, label: 'หมอนหนุนล้อ' },
      { id: 29, label: 'ถังดับเพลิง', criteria: 'Bus 2 (10 lbs) / Van 2 (5 lbs)' }
    ]
  },
  {
    id: 'tracking-age',
    title: 'อุปกรณ์ติดตามและอายุรถ',
    items: [
      { id: 30, label: 'GPS เครื่องรูด' },
      { id: 31, label: 'กล้องหน้ารถ และกล้องส่องคนขับ' },
      {
        id: 32, label: 'อายุรถไม่เกิน', criteria: 'Van 10 ปี / Bus 20 ปี', passRemark: true
      }
    ]
  }
];

export const INSPECTION_CHECKLIST_ITEMS = INSPECTION_CHECKLIST_GROUPS.reduce(
  (items, group) => items.concat(group.items.map((item) => ({ ...item, groupId: group.id }))),
  []
);

export function createEmptyChecklistResults() {
  return INSPECTION_CHECKLIST_ITEMS.reduce((results, item) => ({
    ...results,
    [item.id]: {
      result: null,
      problemType: '',
      description: '',
      attachments: []
    }
  }), {});
}
