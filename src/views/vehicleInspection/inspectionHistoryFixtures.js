import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import { getInspectionMonth, getInspectionYear } from './inspectionRoundService';
import { THAI_MONTH_NAMES } from './vehicleInspectionDateUtils';
import { groupInspectionHistory } from './inspectionHistoryUtils';

function createChecklistResults(failedItemIds = []) {
  return INSPECTION_CHECKLIST_ITEMS.map((item) => ({
    itemId: item.id,
    result: failedItemIds.includes(item.id) ? 'FAIL' : 'PASS',
    description: failedItemIds.includes(item.id) ? 'ตัวอย่างรายการที่ต้องแก้ไข' : ''
  }));
}

function createRecord({
  inspectionId,
  cycleId,
  year,
  roundNumber,
  month,
  factoryId,
  factoryName,
  vehicleCode,
  registrationPlate,
  province,
  vehicleType,
  result,
  failedItemIds = [],
  reinspectionDate = '',
  additions = []
}) {
  const monthName = THAI_MONTH_NAMES[month - 1];
  return {
    inspectionId,
    cycleId,
    cycleTitle: `รอบการตรวจรถครั้งที่ ${roundNumber} เดือน${monthName} ${year}`,
    year,
    roundNumber,
    month,
    monthName,
    factoryId,
    factoryName,
    vehicleCode,
    registrationPlate,
    province,
    vehicleType,
    result,
    inspectionDate: `15/${String(month).padStart(2, '0')}/${year}`,
    driverName: `พนักงานตัวอย่าง ${vehicleCode}`,
    drivingLicenseType: 'รถยนต์ส่วนบุคคล',
    mileage: 125000,
    inspectorName: 'ผู้ตรวจสอบตัวอย่าง',
    reinspectionDate,
    checklistResults: createChecklistResults(failedItemIds),
    additions,
    remarks: result === 'FAILED' ? 'ข้อมูลประกอบเพื่อทดสอบหน้าประวัติเท่านั้น' : '',
    factorySummary: { complete: true },
    isSynthetic: true
  };
}

export function createInspectionHistoryFixtures(
  year = getInspectionYear(),
  month = getInspectionMonth()
) {
  const previousYear = year - 1;
  const currentCycle = `preview-${year}-1`;
  const secondCycle = `preview-${year}-2`;
  const thirdCycle = `preview-${year}-3`;
  const previousCycle = `preview-${previousYear}-4`;
  const records = [
    createRecord({
      inspectionId: 'sample-inspection-001',
      cycleId: currentCycle,
      year,
      roundNumber: 1,
      month,
      factoryId: 'sample-factory-east',
      factoryName: 'โรงงานตัวอย่าง A',
      vehicleCode: 'VH-SAMPLE-01',
      registrationPlate: 'กท 1234',
      province: 'กรุงเทพมหานคร',
      vehicleType: 'VAN',
      result: 'PASSED'
    }),
    createRecord({
      inspectionId: 'sample-inspection-002',
      cycleId: currentCycle,
      year,
      roundNumber: 1,
      month,
      factoryId: 'sample-factory-east',
      factoryName: 'โรงงานตัวอย่าง A',
      vehicleCode: 'VH-SAMPLE-02',
      registrationPlate: 'ขก 5678',
      province: 'ขอนแก่น',
      vehicleType: 'BUS',
      result: 'FAILED',
      failedItemIds: [14, 29],
      reinspectionDate: `22/${String(month).padStart(2, '0')}/${year}`,
      additions: [{ id: 'sample-addition-1', name: 'อุปกรณ์เพิ่มเติม', description: 'ตัวอย่างสำหรับทดสอบเอกสาร' }]
    }),
    createRecord({
      inspectionId: 'sample-inspection-003',
      cycleId: currentCycle,
      year,
      roundNumber: 1,
      month,
      factoryId: 'sample-factory-west',
      factoryName: 'โรงงานตัวอย่าง B',
      vehicleCode: 'VH-SAMPLE-03',
      registrationPlate: 'ชบ 2468',
      province: 'ชลบุรี',
      vehicleType: 'MINIBUS',
      result: 'PASSED'
    }),
    createRecord({
      inspectionId: 'sample-inspection-004',
      cycleId: secondCycle,
      year,
      roundNumber: 2,
      month,
      factoryId: 'sample-factory-east',
      factoryName: 'โรงงานตัวอย่าง A',
      vehicleCode: 'VH-SAMPLE-04',
      registrationPlate: 'นม 1357',
      province: 'นครราชสีมา',
      vehicleType: 'VAN',
      result: 'PASSED'
    }),
    createRecord({
      inspectionId: 'sample-inspection-006',
      cycleId: thirdCycle,
      year,
      roundNumber: 3,
      month,
      factoryId: 'sample-factory-west',
      factoryName: 'โรงงานตัวอย่าง B',
      vehicleCode: 'VH-SAMPLE-06',
      registrationPlate: 'กท 9753',
      province: 'กรุงเทพมหานคร',
      vehicleType: 'MINIBUS',
      result: 'PASSED'
    }),
    createRecord({
      inspectionId: 'sample-inspection-005',
      cycleId: previousCycle,
      year: previousYear,
      roundNumber: 4,
      month,
      factoryId: 'sample-factory-north',
      factoryName: 'โรงงานตัวอย่าง C',
      vehicleCode: 'VH-SAMPLE-05',
      registrationPlate: 'ชม 8642',
      province: 'เชียงใหม่',
      vehicleType: 'BUS',
      result: 'FAILED',
      failedItemIds: [12],
      reinspectionDate: `28/${String(month).padStart(2, '0')}/${previousYear}`
    })
  ];

  const groupedCounts = records.reduce((counts, record) => {
    const key = `${record.cycleId}:${record.factoryId}`;
    const current = counts[key] || { vehicleCount: 0, passedCount: 0, failedCount: 0 };
    return {
      ...counts,
      [key]: {
        vehicleCount: current.vehicleCount + 1,
        passedCount: current.passedCount + (record.result === 'PASSED' ? 1 : 0),
        failedCount: current.failedCount + (record.result === 'FAILED' ? 1 : 0)
      }
    };
  }, {});

  return records.map((record) => ({
    ...record,
    factorySummary: {
      complete: true,
      ...groupedCounts[`${record.cycleId}:${record.factoryId}`]
    }
  }));
}

let cachedFixtures = null;

export function getInspectionHistoryFixtures() {
  if (process.env.NODE_ENV !== 'development') return [];
  if (!cachedFixtures) cachedFixtures = createInspectionHistoryFixtures();
  return cachedFixtures;
}

export function findInspectionHistoryFixture(inspectionId) {
  return getInspectionHistoryFixtures()
    .find((record) => record.inspectionId === inspectionId) || null;
}

export function findInspectionHistoryFactoryFixture(cycleId, factoryId) {
  return getInspectionHistoryFixtures().filter((record) => (
    String(record.cycleId) === String(cycleId) && String(record.factoryId) === String(factoryId)
  ));
}

export function findInspectionHistoryCycleFixture(cycleId) {
  const groups = groupInspectionHistory(getInspectionHistoryFixtures());
  for (let yearIndex = 0; yearIndex < groups.length; yearIndex += 1) {
    const cycle = groups[yearIndex].cycles.find((item) => String(item.id) === String(cycleId));
    if (cycle) return cycle;
  }
  return null;
}
