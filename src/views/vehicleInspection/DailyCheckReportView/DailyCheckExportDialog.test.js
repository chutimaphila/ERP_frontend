/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { fetchDailyCheck, fetchDailyChecks } from 'src/services/dailyCheckService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { savePdf } from '../inspectionPdf';
import DailyCheckExportDialog from './DailyCheckExportDialog';

jest.mock('src/services/dailyCheckService', () => ({
  ...jest.requireActual('src/services/dailyCheckService'),
  fetchDailyChecks: jest.fn(),
  fetchDailyCheck: jest.fn()
}));
jest.mock('src/utils/xlsxExport', () => ({ workbookBlob: jest.fn(), downloadWorkbook: jest.fn() }));
jest.mock('../inspectionPdf', () => ({
  drawF003: jest.fn(() => [{ toDataURL: () => 'jpeg' }]),
  loadImage: jest.fn(() => Promise.resolve(null)),
  savePdf: jest.fn(() => Promise.resolve())
}));

const check = (id) => ({
  id, busNo: `S${id}`, plate: `T-${id}`, driver: { name: 'Driver', employeeCode: 'E1' }, passed: true, failedItems: []
});
let root;
const onClose = jest.fn();
const open = (props) => act(async () => {
  ReactDOM.render(
    <DailyCheckExportDialog
      kind="excel"
      companies={['ALPHA', 'BETA']}
      company=""
      date="2026-12-20"
      today="2026-12-26"
      errorText={() => 'failed'}
      onClose={onClose}
      {...props}
    />, root
  );
});
const setDate = (index, value) => act(async () => {
  const input = document.querySelectorAll('input[placeholder="วว/ดด/ปปปป"]')[index];
  input.value = value.split('-').reverse().join('/');
  Simulate.change(input);
});
const submit = () => document.querySelectorAll('.MuiDialogActions-root button')[1];
const press = async () => {
  await act(async () => { submit().dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
};

beforeEach(() => {
  jest.clearAllMocks();
  workbookBlob.mockImplementation(() => Promise.resolve('blob'));
  root = document.createElement('div');
  document.body.appendChild(root);
});
afterEach(() => { ReactDOM.unmountComponentAtNode(root); root.remove(); });

it('exports every company over the period to Excel', async () => {
  fetchDailyChecks.mockImplementation(({ company }) => Promise.resolve(company === 'ALPHA' ? [check(1)] : []));
  await open();
  await setDate(1, '2026-12-22');
  await press();
  expect(fetchDailyChecks).toHaveBeenCalledTimes(6);
  expect(workbookBlob.mock.calls[0][0].slice(1).map((row) => row.slice(0, 5))).toEqual([
    [1, '20 ธันวาคม 2026', 'ALPHA', 'S1', 'T-1'],
    [2, '21 ธันวาคม 2026', 'ALPHA', 'S1', 'T-1'],
    [3, '22 ธันวาคม 2026', 'ALPHA', 'S1', 'T-1']
  ]);
  expect(downloadWorkbook).toHaveBeenCalledWith('blob', 'รายงานตรวจรถประจำวัน_ทุกบริษัท_2026-12-20_ถึง_2026-12-22.xlsx');
  expect(onClose).toHaveBeenCalled();
});

it('puts every check of one company in one PDF', async () => {
  fetchDailyChecks.mockImplementation(() => Promise.resolve([check(1), check(2)]));
  fetchDailyCheck.mockImplementation((id) => Promise.resolve({ ...check(id), items: [] }));
  await open({ kind: 'pdf', company: 'BETA' });
  await press();
  expect(savePdf).toHaveBeenCalledWith(['jpeg', 'jpeg'], 'F-MA-003_ตรวจรถประจำวัน_BETA_2026-12-20.pdf');
});

it('writes no file when a day fails, and refuses a bad period', async () => {
  fetchDailyChecks.mockImplementation(() => Promise.reject(new Error('down')));
  await open();
  await press();
  expect(document.body.textContent).toContain('failed');
  expect(downloadWorkbook).not.toHaveBeenCalled();
  await setDate(0, '2026-11-01');
  expect(document.body.textContent).toContain('ไม่เกิน 31 วัน');
  expect(submit().disabled).toBe(true);
  await setDate(0, '2026-12-21');
  expect(document.body.textContent).toContain('วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด');
});
