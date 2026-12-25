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
const mockDialog = jest.fn();
jest.mock('src/views/vehicleInspection/SignDocumentDialog', () => (props) => {
  mockDialog(props);
  return null;
});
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

  it('checks a name by hand with an optional remark', async () => {
    markParticipant.mockResolvedValue(person(1, 'นายหนึ่ง ใจดี', {
      checkedInAt: '2026-12-18 09:00:00', checkMethod: 'manual', checkRemark: 'ลืมบัตร'
    }));
    await render();
    await act(async () => { Simulate.change(checkbox('นายหนึ่ง ใจดี'), { target: { checked: true } }); });
    expect(markParticipant).not.toHaveBeenCalled();
    const remark = document.querySelector('input[aria-label="หมายเหตุการเช็คชื่อ"]');
    await act(async () => { Simulate.change(remark, { target: { value: ' ลืมบัตร ' } }); });
    await act(async () => { Simulate.submit(remark.closest('form')); });
    expect(markParticipant).toHaveBeenCalledWith(1, true, 'b'.repeat(64), 'ลืมบัตร');
    expect(checkbox('นายหนึ่ง ใจดี').checked).toBe(true);
    expect(container.textContent).toContain('เจ้าหน้าที่เช็ค (ลืมบัตร)');
  });

  it('unticks without asking for a remark', async () => {
    getSession.mockResolvedValue(session({
      participants: [person(1, 'นายหนึ่ง ใจดี', { checkedInAt: '2026-12-18 09:00:00', checkMethod: 'manual' })]
    }));
    markParticipant.mockResolvedValue(person(1, 'นายหนึ่ง ใจดี'));
    await render();
    await act(async () => { Simulate.change(checkbox('นายหนึ่ง ใจดี'), { target: { checked: false } }); });
    expect(markParticipant).toHaveBeenCalledWith(1, false, 'b'.repeat(64), null);
    expect(document.querySelector('input[aria-label="หมายเหตุการเช็คชื่อ"]')).toBeNull();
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

  it('exports only the filtered names, signable by the creator alone', async () => {
    getSession.mockResolvedValue(session({
      createdByMe: false,
      participants: [person(1, 'นายหนึ่ง ใจดี', { checkedInAt: '2026-12-18 08:05:00' }), person(2, 'นายสอง ใจงาม')]
    }));
    await render();
    const tab = [...container.querySelectorAll('button')].find((node) => node.textContent.startsWith('เช็คแล้ว'));
    await act(async () => { Simulate.click(tab); });
    const exportButton = [...container.querySelectorAll('button')].find((node) => node.textContent === 'ส่งออก PDF');
    await act(async () => { Simulate.click(exportButton); });

    const props = mockDialog.mock.calls[mockDialog.mock.calls.length - 1][0];
    expect(props.data.rows.map((row) => row.fullName)).toEqual(['นายหนึ่ง ใจดี']);
    expect(props.data.filterText).toBe('เช็คแล้ว');
    expect(props.data.showCheckedCount).toBe(false);
    expect(props.form.slots[0].allowed).toBe(false);
    expect(props.form.slots[0].defaultName).toBe('Tester');
  });

  it('lets a user the round is shared with scan, but not close, delete or share it', async () => {
    getSession.mockResolvedValue(session({
      createdByMe: false, canEdit: false, canCheck: true, sharedWith: [{ userId: 9, name: 'Synthetic Helper' }]
    }));
    await render();
    expect(container.querySelector('input[aria-label="เลขบัตร RFID"]')).not.toBeNull();
    expect(checkbox('นายหนึ่ง ใจดี').disabled).toBe(false);
    expect(container.textContent).toContain('แชร์รอบนี้ให้คุณ');
    expect(container.textContent).toContain('แชร์ให้เช็คชื่อได้: Synthetic Helper');
    expect(container.textContent).not.toContain('ปิดรอบ');
    expect(container.textContent).not.toContain('แชร์รอบ (');
  });

  it('shows department, affiliation and the check method labels', async () => {
    getSession.mockResolvedValue(session({
      participants: [
        person(1, 'นายหนึ่ง ใจดี', {
          position: 'Staff', isDriver: false, department: 'HR', customerCode: null
        }),
        person(2, 'นายสอง ใจงาม', {
          isDriver: true, factoryFullName: 'Alpha Synthetic Co., Ltd.', checkedInAt: '2026-12-18 08:05:00', checkMethod: 'rfid'
        })
      ]
    }));
    await render();
    const rows = [...container.querySelectorAll('tbody tr')].map((row) => [...row.cells].map((cell) => cell.textContent));
    expect(rows[0].slice(1, 6)).toEqual(['E001', 'นายหนึ่ง ใจดี', 'HR', 'Staff', 'Office']);
    expect(rows[1].slice(3, 6)).toEqual(['-', 'Driver', 'ALPHA · Alpha Synthetic Co., Ltd.']);
    expect(rows[1][7]).toBe('RFID');
  });

  it('lists one block per person instead of the table on a phone', async () => {
    window.matchMedia = () => ({ matches: true, addListener: () => {}, removeListener: () => {} });
    try {
      getSession.mockResolvedValue(session({
        participants: [person(1, 'นายหนึ่ง ใจดี', { checkedInAt: '2026-12-18 08:05:00', checkMethod: 'rfid' })]
      }));
      await render();
      expect(container.querySelector('table')).toBeNull();
      expect(container.textContent).toContain('E001 · Driver');
      expect(container.textContent).toContain('08:05:00 · RFID');
      expect(checkbox('นายหนึ่ง ใจดี').checked).toBe(true);
    } finally {
      delete window.matchMedia;
    }
  });

  it('tells the user to switch the keyboard to English instead of sending Thai input', async () => {
    await render();
    expect(container.textContent).toContain('เสียบเครื่องอ่านบัตร RFID READER');
    await scan('ๅ/-ภ');
    expect(scanCard).not.toHaveBeenCalled();
    expect(container.textContent).toContain('เปลี่ยนภาษาเป็นภาษาอังกฤษ (EN) แล้วแตะบัตรใหม่');
  });
});
