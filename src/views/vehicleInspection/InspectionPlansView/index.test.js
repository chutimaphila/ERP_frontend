/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createPlan, listPlans } from 'src/services/vehicleInspectionRecordService';
import InspectionPlansView from './index';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  createPlan: jest.fn(),
  listPlans: jest.fn()
}));
jest.mock('../useInspectionSession', () => () => ({ csrfToken: 'csrf', canWrite: true }));
jest.mock('src/components/Page', () => ({ children }) => children);

const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('InspectionPlansView', () => {
  let container;
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  it('stays on the list after creating a round and shows it with an enter hint', async () => {
    const plan = {
      id: 7,
      title: 'กำหนดการตรวจรถร่วม',
      vehicleGroup: 'subcontract',
      roundStatus: 'open',
      roundNumber: 1,
      month: 12,
      year: 2026,
      firstDate: null,
      lastDate: null,
      appointmentCount: 0
    };
    listPlans.mockResolvedValueOnce([]).mockResolvedValueOnce([plan]);
    createPlan.mockResolvedValue({ id: 7 });
    const history = createMemoryHistory({ initialEntries: ['/app/vehicle-inspection'] });
    container = document.createElement('div');
    document.body.appendChild(container);

    await act(async () => {
      ReactDOM.render(<Router history={history}><InspectionPlansView /></Router>, container);
    });
    await flush();
    const openButton = [...container.querySelectorAll('button')].find((b) => b.textContent === 'สร้างรอบการตรวจ');
    await act(async () => { openButton.click(); });
    const form = document.querySelector('form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await flush();

    expect(createPlan).toHaveBeenCalledTimes(1);
    expect(history.location.pathname).toBe('/app/vehicle-inspection');
    expect(container.textContent).toContain('คลิกเพื่อเข้าสู่รอบการตรวจ');
    expect(container.textContent).toContain('กำหนดการตรวจรถร่วม');
  });
});
