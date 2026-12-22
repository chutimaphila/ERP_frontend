/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { fetchArchive, restoreArchived } from 'src/services/archiveService';
import { gregorianYearError } from 'src/utils/gregorianDate';
import ArchiveView from './ArchiveView';

let mockPermissions = [];
const csrfToken = 'a'.repeat(64);
jest.mock('src/auth/useDriverPermissionFreshness', () => () => ({
  user: { permissions: mockPermissions },
  profileReady: true,
  refreshPermissions: () => Promise.resolve({ permissions: mockPermissions, csrfToken: 'a'.repeat(64) })
}));
jest.mock('src/services/archiveService', () => ({
  fetchArchive: jest.fn(),
  restoreArchived: jest.fn()
}));
jest.mock('src/services/vehicleService', () => ({
  fetchVehicleCustomers: () => Promise.resolve([{ CODE: 'CL001', SHORT_NAME: 'SYNTHETIC_SHORT', FULL_NAME: 'Long Ltd.' }])
}));
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});

const resigned = [
  {
    CODE: 'code-1', EMPLOYEE_CODE: 'SUB001', FNAME: 'Driver', LNAME: 'One', POSIT: 'Driver', REASON: 'SYNTHETIC_REASON', M_CUSTOMER: 'CL001'
  },
  {
    CODE: 'code-2', EMPLOYEE_CODE: 'KPN001', FNAME: 'Office', LNAME: 'Two', POSIT: 'Clerk', REASON: 'OTHER'
  }
];

let container;
const render = async (kind) => {
  await act(async () => {
    ReactDOM.render(<ArchiveView kind={kind} />, container);
  });
};
const restoreButtons = () => Array.from(container.querySelectorAll('button'))
  .filter((button) => button.textContent === 'กู้คืน');

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  fetchArchive.mockResolvedValue(resigned);
  restoreArchived.mockResolvedValue(undefined);
});

afterEach(() => {
  ReactDOM.unmountComponentAtNode(container);
  container.remove();
  jest.clearAllMocks();
});

describe('ArchiveView', () => {
  it('refuses without archive.read and never loads', async () => {
    mockPermissions = ['driver.read'];
    await render('employees');
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchArchive).not.toHaveBeenCalled();
  });

  it('lists resigned employees, hides reasons and restore without those permissions', async () => {
    mockPermissions = ['archive.read'];
    await render('employees');
    expect(fetchArchive).toHaveBeenCalledWith('employees');
    expect(container.textContent).toContain('SUB001');
    expect(container.textContent).toContain('บริษัทที่วิ่งงาน');
    expect(container.textContent).toContain('SYNTHETIC_SHORT');
    expect(container.textContent).not.toContain('Long Ltd.');
    expect(container.textContent).not.toContain('SYNTHETIC_REASON');
    expect(restoreButtons()).toHaveLength(0);
  });

  it('shows reasons with archive.reason.read and restores one row', async () => {
    mockPermissions = ['archive.read', 'archive.restore', 'archive.reason.read'];
    await render('employees');
    expect(container.textContent).toContain('SYNTHETIC_REASON');
    await act(async () => {
      Simulate.click(restoreButtons()[0]);
    });
    expect(restoreArchived).toHaveBeenCalledWith('employees', 'code-1', csrfToken);
    expect(container.textContent).not.toContain('SUB001');
    expect(container.textContent).toContain('KPN001');
  });

  it('filters drivers from company employees', async () => {
    mockPermissions = ['archive.read'];
    await render('employees');
    const select = container.querySelector('input[value="ALL"]');
    expect(select).not.toBeNull();
    const query = container.querySelector('input[type="text"]');
    act(() => Simulate.change(query, { target: { value: 'office' } }));
    expect(container.textContent).not.toContain('SUB001');
    expect(container.textContent).toContain('KPN001');
  });
});

describe('gregorianYearError', () => {
  it('accepts C.E. years and names the field for B.E. years', () => {
    expect(gregorianYearError('2026-05-01', 'วันเกิด')).toBe('');
    expect(gregorianYearError('', 'วันเกิด')).toBe('');
    expect(gregorianYearError('2569-05-01', 'วันเกิด')).toContain('วันเกิด: กรุณากรอกปีเป็น ค.ศ.');
    expect(gregorianYearError('1899-12-31', 'วันเกิด')).not.toBe('');
  });
});
