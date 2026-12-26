/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import InspectionCorrectionsView from './index';

jest.mock('src/components/Page', () => ({ children }) => children);
jest.mock('notistack', () => ({ useSnackbar: () => null }));
jest.mock('src/services/vehicleInspectionRecordService', () => ({ searchInspections: jest.fn() }));
jest.mock('src/utils/xlsxExport', () => ({ workbookBlob: jest.fn(), downloadWorkbook: jest.fn() }));
jest.mock('../inspectionRoundService', () => ({ listInspectionRounds: jest.fn() }));
jest.mock('../useInspectionSession', () => () => ({ csrfToken: 'token', canWrite: true }));
jest.mock('../CorrectionDialog', () => () => null);
const mockSign = jest.fn(() => null);
jest.mock('../SignDocumentDialog', () => (props) => mockSign(props));

const entry = (id, code, extra) => ({
  id,
  parentId: null,
  registrationPlate: `T-${id}`,
  customerCode: code,
  customerShortName: code,
  formType: 'VAN',
  status: 'PENDING_CORRECTION',
  inspectionDate: '2020-01-01',
  failedItems: [{ itemNo: 3, description: 'Synthetic fault' }],
  additions: [],
  ...extra
});

let root;
const buttons = () => Array.from(document.querySelectorAll('button'));
const click = async (element) => {
  await act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
};
const clickText = (text) => click(buttons().find((button) => button.textContent === text));
const radio = (text) => Array.from(document.querySelectorAll('label'))
  .find((label) => label.textContent.startsWith(text)).querySelector('input');

beforeEach(async () => {
  listInspectionRounds.mockImplementation(() => Promise.resolve([{
    id: 7, title: 'Synthetic round', year: 2026, roundNumber: 4, month: 12
  }]));
  searchInspections.mockImplementation(() => Promise.resolve([
    entry(1, 'ALPHA', { reinspectionDate: '2020-01-05' }),
    entry(2, 'BETA', { reinspectionDate: '2999-01-05' }),
    entry(3, 'BETA', { latestCorrection: { status: 'PASSED', inspectionDate: '2020-01-04' } }),
    entry(4, 'ALPHA', { status: 'PASSED', failedItems: [] })
  ]));
  workbookBlob.mockImplementation(() => Promise.resolve('blob'));
  root = document.createElement('div');
  document.body.appendChild(root);
  await act(async () => {
    ReactDOM.render(<MemoryRouter><InspectionCorrectionsView /></MemoryRouter>, root);
  });
});

afterEach(() => {
  ReactDOM.unmountComponentAtNode(root);
  root.remove();
  jest.clearAllMocks();
});

const exportedPlates = () => workbookBlob.mock.calls[0][0].slice(1).map((row) => row[1]);

it('exports the current tab, or every correction of the round, to Excel', async () => {
  expect(Array.from(root.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent))
    .toEqual(['1เลยกำหนด', '1รอแก้ไข', '1แก้ไขแล้ว']);
  await clickText('ส่งออก Excel');
  expect(radio('ส่งออกตามตัวกรองปัจจุบัน (1 คัน)').checked).toBe(true);
  await clickText('ดาวน์โหลดไฟล์ Excel');
  expect(exportedPlates()).toEqual(['T-2']);

  workbookBlob.mockClear();
  await clickText('ส่งออก Excel');
  await click(radio('ส่งออกรายการแก้ไขทั้งหมดในรอบนี้ (3 คัน)'));
  await clickText('ดาวน์โหลดไฟล์ Excel');
  expect(exportedPlates()).toEqual(['T-1', 'T-2', 'T-3']);
});

it('asks for the factory before opening the F-MA-008', async () => {
  await clickText('ส่งออก PDF F-MA-008');
  expect(mockSign).not.toHaveBeenCalled();
  expect(radio('ทุกบริษัท (4 คัน)').checked).toBe(true);
  await click(radio('BETA'));
  await clickText('เปิดเอกสาร');
  const one = mockSign.mock.calls.pop()[0];
  expect(one.fileName).toBe('F-MA-008_2026_ครั้งที่4_BETA.pdf');
  expect(one.data.map((sheet) => [sheet.factory, sheet.rows.length])).toEqual([['BETA', 2]]);

  await clickText('ส่งออก PDF F-MA-008');
  await clickText('เปิดเอกสาร');
  const all = mockSign.mock.calls.pop()[0];
  expect(all.fileName).toBe('F-MA-008_2026_ครั้งที่4.pdf');
  expect(all.data.map((sheet) => sheet.factory)).toEqual(['ALPHA', 'BETA']);
});
