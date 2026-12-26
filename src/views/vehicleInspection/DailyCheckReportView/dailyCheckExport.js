import { fetchDailyCheck, fetchDailyChecks } from 'src/services/dailyCheckService';
import { shiftDate } from 'src/views/departmentModules/TripManagementView/dayGrid';
import { dailyCheckEntry } from '../f003Entry';
import { drawF003, loadImage, savePdf } from '../inspectionPdf';

export const MAX_EXPORT_DAYS = 31;
export const MAX_PDF_CHECKS = 200;
export const VEHICLE_TYPES = { bus: 'รถบัส', van: 'รถตู้', minibus: 'มินิบัส' };

export const failedItemText = (item) => (
  `${item.no ? `${item.no}. ` : ''}${item.name || '—'}${item.note ? `: ${item.note}` : ''}`
);

/** Every day from..to; stops one past MAX_EXPORT_DAYS, enough to see the period is too long. */
export function dayList(from, to) {
  const days = [];
  let day = from;
  while (from && day <= to && days.length <= MAX_EXPORT_DAYS) {
    days.push(day);
    day = shiftDate(day, 1);
  }
  return days;
}

// shortcut: one request per company and day (then per check for the PDF), 4 at a time; add a
// date range to the Backend and KPN DRIVER when exports of every company take too long
async function inBatches(items, task, onProgress, isCancelled) {
  const results = [];
  for (let index = 0; index < items.length && !isCancelled(); index += 4) {
    // eslint-disable-next-line no-await-in-loop
    results.push(...await Promise.all(items.slice(index, index + 4).map(task)));
    onProgress(results.length, items.length);
  }
  return results;
}

/** Checks of the companies and days as { company, date, check }, by day; one failure stops all. */
export async function loadChecks(companies, days, onProgress, isCancelled) {
  const jobs = [].concat(...days.map((date) => companies.map((company) => ({ company, date }))));
  const lists = await inBatches(jobs, async (job) => (
    (await fetchDailyChecks(job)).map((check) => ({ ...job, check }))
  ), onProgress, isCancelled);
  return [].concat(...lists);
}

/** The same checks with every item, as F-MA-003 entries. */
export const loadDetails = (found, onProgress, isCancelled) => inBatches(
  found,
  async ({ company, date, check }) => {
    const detail = await fetchDailyCheck(check.id);
    return dailyCheckEntry({ ...detail, date: detail.date || date }, company);
  },
  onProgress,
  isCancelled
);

/** One PDF of every entry. Each page becomes a JPEG at once, so its canvas can be freed. */
export async function saveDailyPdf(entries, fileName, onProgress, isCancelled) {
  const logo = await loadImage('static/K-PATT-logo.svg');
  if (document.fonts) await document.fonts.ready;
  const pages = [];
  for (let index = 0; index < entries.length && !isCancelled(); index += 1) {
    drawF003(entries[index], () => document.createElement('canvas'), logo).forEach((canvas) => {
      pages.push(canvas.toDataURL('image/jpeg', 0.85));
      canvas.width = 0; // eslint-disable-line no-param-reassign
    });
    onProgress(index + 1, entries.length);
    // lets the browser draw the progress and take the cancel click
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (!isCancelled()) await savePdf(pages, fileName);
}

export const DAILY_EXPORT_COLUMNS = [
  ['date', 'วันที่'], ['company', 'บริษัท'], ['busNo', 'เบอร์รถ'], ['plate', 'ทะเบียน'],
  ['driver', 'พขร.'], ['employeeCode', 'รหัสพนักงาน'], ['time', 'เวลาส่ง'], ['vehicleType', 'ประเภทรถ'],
  ['licenseType', 'ใบขับขี่'], ['odometer', 'เลขไมล์'], ['result', 'ผล'], ['failed', 'ข้อที่ไม่ผ่าน'],
  ['addition', 'เพิ่มเติม']
].map(([key, label]) => ({ key, label }));

export const dailyExportRows = (found, formatDate) => found.map(({ company, date, check }) => ({
  date: formatDate(date),
  company,
  busNo: check.busNo,
  plate: check.plate,
  driver: check.driver.name,
  employeeCode: check.driver.employeeCode,
  time: check.submittedAtThai,
  vehicleType: VEHICLE_TYPES[check.vehicleType] || check.vehicleType,
  licenseType: check.licenseType,
  odometer: check.odometer,
  result: check.passed ? 'ผ่าน' : 'ไม่ผ่าน',
  failed: check.failedItems.map(failedItemText).join(', '),
  addition: check.addition
}));
