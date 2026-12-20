/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { getSession, markParticipant, scanCard } from 'src/services/checkinService';
import CheckinSessionView from './CheckinSessionView';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('src/auth/developmentAuth', () => ({
  productionErpAuthEnabled: true, localMsalAuthEnabled: false, developmentAuthEnabled: false
}));
jest.mock('src/auth/useCurrentAppUser', () => () => ({ permissions: ['checkin.use'] }));
jest.mock('src/context/StandaloneErpAuthContext', () => ({
  useStandaloneErpAuth: () => ({ user: { csrfToken: 'b'.repeat(64) } })
}));
jest.mock('src/context/LocalAccountProfileContext', () => ({
  useLocalAccountProfile: () => ({ profile: null })
}));
jest.mock('src/services/checkinService', () => ({
  ...jest.requireActual('src/services/checkinService'),
  getSession: jest.fn(),
  scanCard: jest.fn(),
  markParticipant: jest.fn(),
  setSessionOpen: jest.fn(),
  deleteSession: jest.fn()
}));

const person = (id, name, extra = {}) => ({
  id,
  employeeCode: `E00${id}`,
  fullName: name,
  position: 'Driver',
  customerCode: 'CL075',
  factoryName: 'ALPHA',
  checkedInAt: null,
  checkMethod: null,
  checkedByName: null,
  ...extra
});
const session = (overrides = {}) => ({
  id: 7,
  title: 'ประชุมความปลอดภัย',
  sessionDate: '2026-12-18',
  location: null,
  remarks: null,
  audience: 'driver',
  customerCodes: ['CL075'],
  status: 'open',
  createdByName: 'Tester',
  createdByMe: true,
  canEdit: true,
  total: 2,
  checked: 0,
  participants: [person(1, 'นายหนึ่ง ใจดี'), person(2, 'นายสอง ใจงาม')],
  ...overrides
});

let container;
const render = async () => {
  await act(async () => {
    ReactDOM.render(
      <MemoryRouter><CheckinSessionView match={{ params: { sessionId: '7' } }} /></MemoryRouter>,
      container
    );
  });
};
const scan = async (value) => {
  const input = container.querySelector('input[aria-label="เลขบัตร RFID"]');
  await act(async () => {
    Simulate.change(input, { target: { value } });
  });
  await act(async () => { Simulate.submit(input.closest('form')); });
};
const checkbox = (name) => container.querySelector(`input[aria-label="เช็คชื่อ ${name}"]`);

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  getSession.mockResolvedValue(session());
});
afterEach(() => {
  ReactDOM.unmountComponentAtNode(container);
  container.remove();
  jest.clearAllMocks();
});

describe('CheckinSessionView', () => {
  it('ticks the scanned name and updates the count', async () => {
    scanCard.mockResolvedValue({
      result: 'checked',
      participant: person(2, 'นายสอง ใจงาม', { checkedInAt: '2026-12-18 08:05:00', checkMethod: 'rfid' })
    });
    await render();
    expect(container.textContent).toContain('0 / 2');

    await scan(' 0012345 ');

    expect(scanCard).toHaveBeenCalledWith(7, '0012345', 'b'.repeat(64));
    expect(container.textContent).toContain('นายสอง ใจงาม เช็คชื่อแล้ว 08:05');
    expect(container.textContent).toContain('1 / 2');
    expect(checkbox('นายสอง ใจงาม').checked).toBe(true);
    expect(checkbox('นายหนึ่ง ใจดี').checked).toBe(false);
  });

  it('warns about a card outside the list without changing anyone', async () => {
    scanCard.mockResolvedValue({ result: 'not_in_list', name: 'นายสาม นอกรอบ' });
    await render();
    await scan('999');
    expect(container.textContent).toContain('นายสาม นอกรอบ ไม่อยู่ในรายชื่อรอบนี้');
    expect(container.textContent).toContain('0 / 2');
  });

  it('checks a name by hand', async () => {
    markParticipant.mockResolvedValue(person(1, 'นายหนึ่ง ใจดี', { checkedInAt: '2026-12-18 09:00:00', checkMethod: 'manual' }));
    await render();
    await act(async () => { Simulate.change(checkbox('นายหนึ่ง ใจดี'), { target: { checked: true } }); });
    expect(markParticipant).toHaveBeenCalledWith(1, true, 'b'.repeat(64));
    expect(checkbox('นายหนึ่ง ใจดี').checked).toBe(true);
    expect(container.textContent).toContain('ติ๊กเอง');
  });

  it('hides the scan box and locks the list when the round is closed', async () => {
    getSession.mockResolvedValue(session({ status: 'closed', createdByMe: false, canEdit: false }));
    await render();
    expect(container.querySelector('input[aria-label="เลขบัตร RFID"]')).toBeNull();
    expect(checkbox('นายหนึ่ง ใจดี').disabled).toBe(true);
    expect(container.textContent).not.toContain('ลบรอบ');
  });

  it('shows an open round read-only to someone who cannot edit it', async () => {
    getSession.mockResolvedValue(session({ createdByMe: false, canEdit: false }));
    await render();
    expect(container.querySelector('input[aria-label="เลขบัตร RFID"]')).toBeNull();
    expect(checkbox('นายหนึ่ง ใจดี').disabled).toBe(true);
    expect(container.textContent).toContain('ดูได้อย่างเดียว');
    expect(container.textContent).not.toContain('ปิดรอบ');
  });

  it('tells the user to switch the keyboard to English instead of sending Thai input', async () => {
    await render();
    expect(container.textContent).toContain('เสียบเครื่องอ่านบัตร RFID READER');
    await scan('ๅ/-ภ');
    expect(scanCard).not.toHaveBeenCalled();
    expect(container.textContent).toContain('เปลี่ยนภาษาเป็นภาษาอังกฤษ (EN) แล้วแตะบัตรใหม่');
  });
});
