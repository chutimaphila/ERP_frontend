/* global beforeEach, afterEach, it, expect, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import DirectionsBusIcon from '@material-ui/icons/DirectionsBus';
import { fetchBookingCustomers } from 'src/services/vehicleService';
import BookingView from './index';

jest.mock('src/services/vehicleService', () => ({ fetchBookingCustomers: jest.fn() }));
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let container;
beforeEach(() => { container = document.createElement('div'); document.body.appendChild(container); });
afterEach(() => { ReactDOM.unmountComponentAtNode(container); container.remove(); });
const render = async () => {
  await act(async () => {
    ReactDOM.render(<BookingView module={{ icon: DirectionsBusIcon, sectionTitle: 'OPERATION CONTROL' }} />, container);
  });
};
it('enables booking links for package D factories only', async () => {
  fetchBookingCustomers.mockResolvedValue([
    { CODE: '1', SHORT_NAME: 'Solstice', FULL_NAME: 'Company One' },
    { CODE: '2', SHORT_NAME: 'DAIKYO', FULL_NAME: 'Company Two' },
    { CODE: '3', SHORT_NAME: 'OTHER', FULL_NAME: 'Company Three' },
    { CODE: '4', SHORT_NAME: 'AGC', FULL_NAME: 'Company Four' },
    { CODE: '5', SHORT_NAME: 'Michelin-LA', FULL_NAME: 'Company Five' },
    { CODE: '6', SHORT_NAME: 'POSCO', FULL_NAME: 'Company Six' },
    { CODE: '7', SHORT_NAME: 'LCB,LCMT', FULL_NAME: 'Company Seven' }
  ]);
  await render();
  expect(container.textContent).toContain('Company Three');
  expect(container.textContent).toContain('7 โรงงาน');
  expect(container.querySelector('a[href="https://dev.khungpattana.com/solstice/login"]')).not.toBeNull();
  expect(container.querySelector('a[href="https://dev.khungpattana.com/daikyo/login"]')).not.toBeNull();
  ['agc', 'micheline-laemchabang', 'posco-rayong', 'posco-wellgrow', 'lcmt'].forEach((path) => {
    expect(container.querySelector(`a[href="https://dev.khungpattana.com/${path}/login"]`)).not.toBeNull();
  });
  expect(Array.from(container.querySelectorAll('button')).some((button) => (
    button.textContent.includes('เข้าสู่การจอง') && button.disabled
  ))).toBe(true);
});
it('handles an empty factory list', async () => {
  fetchBookingCustomers.mockResolvedValue([]);
  await render();
  expect(container.textContent).toContain('ไม่พบข้อมูลโรงงาน');
});
it('handles a failed factory request', async () => {
  fetchBookingCustomers.mockRejectedValue(new Error('unavailable'));
  await render();
  expect(container.textContent).toContain('ไม่สามารถโหลดข้อมูลโรงงานได้');
});
