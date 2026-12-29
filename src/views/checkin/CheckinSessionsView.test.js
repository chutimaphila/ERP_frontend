/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import {
  createSession, listFactories, listSessions, updateSession
} from 'src/services/checkinService';
import CheckinSessionsView from './CheckinSessionsView';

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
  listSessions: jest.fn(),
  listFactories: jest.fn(),
  createSession: jest.fn(),
  updateSession: jest.fn()
}));

let container;
let history;
const button = (label) => Array.from(document.querySelectorAll('button'))
  .find((element) => element.textContent.includes(label));

beforeEach(async () => {
  container = document.createElement('div');
  document.body.appendChild(container);
  history = createMemoryHistory({ initialEntries: ['/app/checkin'] });
  listSessions.mockResolvedValue([{
    id: 3,
    title: 'อบรมขับขี่ปลอดภัย',
    sessionDate: '2026-12-18',
    location: 'ห้องประชุม 1',
    audience: 'driver',
    customerCodes: [],
    status: 'open',
    createdByName: 'Tester',
    createdByMe: true,
    canEdit: true,
    total: 40,
    checked: 10
  }]);
  listFactories.mockResolvedValue([{
    code: 'CL075',
    shortName: 'ALPHA',
    fullName: 'Alpha Co',
    driverCount: 42,
    driverCounts: { KPN: 12, SUB: 30 }
  }]);
  createSession.mockResolvedValue({ id: 9, total: 42 });
  await act(async () => {
    ReactDOM.render(<Router history={history}><CheckinSessionsView /></Router>, container);
  });
});
afterEach(() => {
  ReactDOM.unmountComponentAtNode(container);
  container.remove();
  jest.clearAllMocks();
});

describe('CheckinSessionsView', () => {
  it('marks only rounds the user cannot check as view-only', async () => {
    const ROUND = {
      title: 'Town hall',
      sessionDate: '2026-12-25',
      audience: 'staff',
      customerCodes: [],
      status: 'open',
      createdByMe: false,
      canEdit: false,
      total: 1,
      checked: 0
    };
    ReactDOM.unmountComponentAtNode(container);
    listSessions.mockResolvedValue([
      {
        ...ROUND, id: 4, createdByName: 'Owner', canCheck: true
      },
      {
        ...ROUND, id: 5, createdByName: 'Other', canCheck: false
      }
    ]);
    await act(async () => {
      ReactDOM.render(<Router history={history}><CheckinSessionsView /></Router>, container);
    });
    expect(container.textContent).toContain('สร้างโดย Owner');
    expect(container.textContent).not.toContain('สร้างโดย Owner · ดูอย่างเดียว');
    expect(container.textContent).toContain('สร้างโดย Other · ดูอย่างเดียว');
  });

  it('lists rounds with their progress', () => {
    expect(container.textContent).toContain('อบรมขับขี่ปลอดภัย');
    expect(container.textContent).toContain('เช็คแล้ว 10/40');
    expect(container.textContent).toContain('พนักงานขับรถ (พขร.) · ทุกบริษัท');
  });

  it('creates a driver round for every factory and opens it', async () => {
    await act(async () => { Simulate.click(button('สร้างรอบเช็คชื่อ')); });
    expect(listFactories).toHaveBeenCalled();
    expect(document.body.textContent).toContain('ประมาณ 42 คน');

    const title = document.querySelector('form input[maxlength="255"]');
    await act(async () => { Simulate.change(title, { target: { value: 'ประชุมเช้า' } }); });
    await act(async () => { Simulate.submit(title.closest('form')); });

    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
      title: 'ประชุมเช้า', audience: 'driver', customerCodes: [], location: null, driverTypes: ['KPN', 'SUB']
    }), 'b'.repeat(64));
    expect(history.location.pathname).toBe('/app/checkin/9');
  });

  it('limits a driver round to KPN and keeps at least one type chosen', async () => {
    await act(async () => { Simulate.click(button('สร้างรอบเช็คชื่อ')); });
    const box = (type) => Array.from(document.querySelectorAll('input[type="checkbox"]'))
      .find((input) => input.closest('label').textContent.startsWith(type));
    await act(async () => { Simulate.change(box('SUB'), { target: { checked: false } }); });
    expect(document.body.textContent).toContain('จะดึง พขร. KPN ประมาณ 12 คน');
    expect(box('KPN').disabled).toBe(true);

    const title = document.querySelector('form input[maxlength="255"]');
    await act(async () => { Simulate.change(title, { target: { value: 'อบรม KPN' } }); });
    await act(async () => { Simulate.submit(title.closest('form')); });
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({
      audience: 'driver', driverTypes: ['KPN']
    }), 'b'.repeat(64));
  });

  it('edits only the title and location of a round from ?edit=', async () => {
    updateSession.mockResolvedValue({ id: 3 });
    await act(async () => { history.push('/app/checkin?edit=3'); });
    expect(history.location.search).toBe('');
    expect(document.body.textContent).toContain('แก้ไขรอบเช็คชื่อ');
    expect(document.querySelector('form input[placeholder="วว/ดด/ปปปป"]').disabled).toBe(true);
    expect(Array.from(document.querySelectorAll('form input[type="radio"]')).every((radio) => radio.disabled)).toBe(true);
    expect(Array.from(document.querySelectorAll('form input[type="checkbox"]')).every((box) => box.disabled)).toBe(true);

    const [title, place] = document.querySelectorAll('form input[maxlength="255"]');
    expect(title.value).toBe('อบรมขับขี่ปลอดภัย');
    await act(async () => { Simulate.change(title, { target: { value: 'อบรมใหม่' } }); });
    await act(async () => { Simulate.change(place, { target: { value: '' } }); });
    await act(async () => { Simulate.submit(title.closest('form')); });

    expect(updateSession).toHaveBeenCalledWith({ id: 3, title: 'อบรมใหม่', location: null }, 'b'.repeat(64));
    expect(createSession).not.toHaveBeenCalled();
    expect(history.location.pathname).toBe('/app/checkin/3');
  });
});
