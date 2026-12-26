/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import { getInspection } from 'src/services/vehicleInspectionRecordService';
import { listInspectionRounds } from '../inspectionRoundService';
import InspectionDetailView from './index';

jest.mock('src/components/Page', () => ({ children }) => children);
jest.mock('src/services/vehicleInspectionRecordService', () => ({
  getInspection: jest.fn(),
  listInspections: jest.fn(),
  deleteInspection: jest.fn(),
  resendCorrectionNotice: jest.fn()
}));
jest.mock('../inspectionRoundService', () => ({ listInspectionRounds: jest.fn() }));
jest.mock('../useInspectionSession', () => () => ({ csrfToken: 'token', canWrite: true }));
const mockDialog = jest.fn(() => null);
jest.mock('../SignDocumentDialog', () => (props) => mockDialog(props));

it('shows the vehicle data, all 32 results and the failed count, and opens the F-MA-003 PDF', async () => {
  listInspectionRounds.mockImplementation(() => Promise.resolve([{
    id: 7, title: 'Synthetic round', year: 2026, roundNumber: 4, month: 12
  }]));
  getInspection.mockImplementation(() => Promise.resolve({
    id: 1,
    roundId: 7,
    parentId: null,
    registrationPlate: 'T-1',
    customerCode: 'A01',
    customerShortName: 'ALPHA',
    customerFactory: 'Alpha Company',
    formType: 'VAN',
    status: 'PENDING_CORRECTION',
    inspectionDate: '2026-12-23',
    recordedBy: 'Synthetic Inspector',
    mileage: 261309,
    vehicleCode: 'V-99',
    province: 'Test Province',
    driverName: 'Synthetic Driver',
    drivingLicenseType: 'ท.2',
    items: Array.from({ length: 32 }, (_, index) => ({
      itemNo: index + 1, result: index === 2 ? 'FAIL' : 'PASS', description: index === 2 ? 'Synthetic fault' : ''
    }))
  }));
  const root = document.createElement('div');
  document.body.appendChild(root);
  await act(async () => {
    ReactDOM.render(
      <MemoryRouter initialEntries={['/history/1']}>
        <Route path="/history/:inspectionId"><InspectionDetailView /></Route>
      </MemoryRouter>, root
    );
  });
  ['Test Province', 'V-99', 'Synthetic Driver', 'ท.2', 'Alpha Company', '261,309 กม.', 'Synthetic Inspector',
    'หมายเหตุ: Synthetic fault', 'ไม่ผ่าน 1 ข้อ'].forEach((text) => expect(root.textContent).toContain(text));
  expect(root.querySelectorAll('ol > li')).toHaveLength(32);

  expect(mockDialog).not.toHaveBeenCalled();
  const exportButton = Array.from(root.querySelectorAll('button')).find((button) => button.textContent === 'ส่งออกเอกสาร');
  expect(exportButton.parentNode.textContent).toBe('ส่งออกเอกสารF-MA-003 Rev.05');
  await act(async () => { exportButton.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  expect(mockDialog).toHaveBeenLastCalledWith(expect.objectContaining({
    type: 'f003',
    data: expect.objectContaining({ id: 1, driverName: 'Synthetic Driver', mileage: 261309 }),
    fileName: 'F-MA-003_T-1_2026-12-23.pdf'
  }));
  ReactDOM.unmountComponentAtNode(root);
  root.remove();
});
