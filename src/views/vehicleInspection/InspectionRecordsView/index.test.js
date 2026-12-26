/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { fetchBookingCustomers } from 'src/services/vehicleService';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import InspectionRecordsView from './index';

jest.mock('src/components/Page', () => ({ children }) => children);
jest.mock('src/services/vehicleService', () => ({ fetchBookingCustomers: jest.fn() }));
jest.mock('src/services/vehicleInspectionRecordService', () => ({ searchInspections: jest.fn() }));
jest.mock('src/utils/xlsxExport', () => ({ workbookBlob: jest.fn(), downloadWorkbook: jest.fn() }));
jest.mock('../inspectionRoundService', () => ({ listInspectionRounds: jest.fn() }));
const mockSign = jest.fn(() => null);
jest.mock('../SignDocumentDialog', () => (props) => mockSign(props));

const entry = (id, roundId, code, status = 'PASSED') => ({
  id,
  roundId,
  parentId: null,
  registrationPlate: `T-${id}`,
  customerCode: code,
  customerShortName: code,
  formType: 'VAN',
  status,
  inspectionDate: '2026-01-01',
  failedItems: [],
  additions: []
});
const ENTRIES = [
  entry(1, 7, 'ALPHA'), entry(2, 8, 'ALPHA'), entry(3, 8, 'BETA', 'PENDING_CORRECTION'), entry(4, 8, null)
];

let root;
const click = async (element) => {
  await act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
};
const clickText = (text) => click(Array.from(document.querySelectorAll('button'))
  .find((button) => button.textContent === text));
const labels = () => Array.from(document.querySelectorAll('[role="radiogroup"] label'));

beforeEach(async () => {
  fetchBookingCustomers.mockImplementation(() => Promise.resolve([{ CODE: 'ALPHA' }, { CODE: 'BETA' }]));
  listInspectionRounds.mockImplementation(() => Promise.resolve([
    {
      id: 7, title: 'Round one', year: 2026, roundNumber: 1, month: 1
    },
    {
      id: 8, title: 'Round two', year: 2026, roundNumber: 2, month: 2
    }
  ]));
  searchInspections.mockImplementation(({ roundId }) => Promise.resolve(
    ENTRIES.filter((item) => item.roundId === roundId)
  ));
  workbookBlob.mockImplementation(() => Promise.resolve('blob'));
  root = document.createElement('div');
  document.body.appendChild(root);
  await act(async () => {
    ReactDOM.render(<MemoryRouter><InspectionRecordsView /></MemoryRouter>, root);
  });
});

afterEach(() => {
  ReactDOM.unmountComponentAtNode(root);
  root.remove();
  jest.clearAllMocks();
});

it('exports the newest round of every company to Excel', async () => {
  await clickText('ส่งออก Excel');
  expect(labels().map((label) => label.textContent)).toEqual([
    'ทุกบริษัท (3 คัน)', 'ALPHA (1 คัน)', 'BETA (1 คัน)', 'อื่นๆ · ยังไม่ระบุบริษัท (1 คัน)'
  ]);
  await clickText('ดาวน์โหลดไฟล์ Excel');
  expect(workbookBlob.mock.calls[0][0].slice(1).map((row) => row[1])).toEqual(['T-2', 'T-3', 'T-4']);
  expect(downloadWorkbook).toHaveBeenCalledWith('blob', 'ประวัติการตรวจเช็ค_2026_ครั้งที่2.xlsx');
});

it('opens the F-MA-008 of the round and company picked', async () => {
  await clickText('ส่งออก PDF F-MA-008');
  const roundSelect = Array.from(document.querySelectorAll('[role="dialog"] [role="button"]'))
    .find((element) => element.textContent === 'Round two');
  await act(async () => { roundSelect.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  await click(Array.from(document.querySelectorAll('li')).find((item) => item.textContent === 'Round one'));
  expect(labels().map((label) => label.textContent)).toEqual(['ทุกบริษัท (1 คัน)', 'ALPHA (1 คัน)']);
  await click(labels()[1].querySelector('input'));
  await clickText('เปิดเอกสาร');
  const { fileName, data } = mockSign.mock.calls.pop()[0];
  expect(fileName).toBe('F-MA-008_2026_ครั้งที่1_ALPHA.pdf');
  expect(data.map((sheet) => [sheet.factory, sheet.rows.map((row) => row.plate)])).toEqual([['ALPHA', ['T-1']]]);
});

it('shows only companies with vehicles in the result picked', async () => {
  const names = () => Array.from(root.querySelectorAll('h2')).map((item) => item.textContent);
  expect(names()).toEqual(['ALPHA', 'BETA', 'อื่นๆ']);
  await clickText('1รอแก้ไข');
  expect(names()).toEqual(['BETA']);
});
