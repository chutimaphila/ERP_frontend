// Texts and paths that differ between the driver and the company employee registry.
// Both share the list, detail, document and export code.
const REGISTRIES = {
  driver: {
    id: 'driver',
    title: 'ข้อมูลพนักงานขับรถ',
    eyebrow: 'MASTER DATA / DRIVER INFORMATION',
    description: 'ค้นหา ดูรายละเอียด และส่งออกข้อมูลพนักงานขับรถ',
    basePath: '/app/master-data/drivers',
    nameHeader: 'รหัส / ชื่อพขร.',
    listLabel: 'รายการพนักงานขับรถ',
    emptyText: 'ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่เลือก',
    loadingText: 'กำลังดึงข้อมูลพนักงานขับรถจากฐานข้อมูล...',
    loadError: 'เกิดข้อผิดพลาดในการเชื่อมต่อ API ข้อมูลพนักงานขับรถ',
    exportTitle: 'ส่งออกรายงานพนักงานขับรถ',
    createLabel: 'ลงทะเบียนพขร.ใหม่'
  },
  employee: {
    id: 'employee',
    title: 'ข้อมูลพนักงานบริษัท',
    eyebrow: 'MASTER DATA / EMPLOYEE INFORMATION',
    description: 'ค้นหา ดูรายละเอียด และส่งออกข้อมูลพนักงานบริษัท',
    basePath: '/app/master-data/employees',
    nameHeader: 'รหัส / ชื่อพนง.',
    listLabel: 'รายการพนักงานบริษัท',
    emptyText: 'ไม่พบข้อมูลพนักงานบริษัทตามเงื่อนไขที่เลือก',
    loadingText: 'กำลังดึงข้อมูลพนักงานบริษัทจากฐานข้อมูล...',
    loadError: 'เกิดข้อผิดพลาดในการเชื่อมต่อ API ข้อมูลพนักงานบริษัท',
    exportTitle: 'ส่งออกรายงานพนักงานบริษัท',
    createLabel: 'ลงทะเบียนพนักงานใหม่'
  }
};

export default REGISTRIES;
