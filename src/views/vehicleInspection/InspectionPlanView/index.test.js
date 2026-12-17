/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import { getFactoryOperators, getPlan, updateAppointment } from 'src/services/vehicleInspectionRecordService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import useInspectionSession from '../useInspectionSession';
import { getBangkokDateString } from '../vehicleInspectionDateUtils';
import InspectionPlanView from '.';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  getPlan: jest.fn(),
  getFactoryOperators: jest.fn(),
  closeRound: jest.fn(),
  deletePlan: jest.fn(),
  createAppointment: jest.fn(),
  updateAppointment: jest.fn(),
  deleteAppointment: jest.fn()
}));
jest.mock('src/services/vehicleService', () => ({ fetchVehicleCustomers: jest.fn() }));
jest.mock('../useInspectionSession', () => jest.fn());
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('main', null, children);
});

const today = getBangkokDateString();

const plan = {
  id: 7,
  title: 'กำหนดการตรวจรถร่วม',
  vehicleGroup: 'subcontract',
  roundId: 3,
  year: 2026,
  roundNumber: 4,
  month: 12,
  roundStatus: 'open',
  appointments: [
    {
      id: 5,
      date: '2000-01-02',
      location: 'Past place',
      planChanged: false,
      factories: []
    },
    {
      id: 6,
      date: today,
      location: 'K-PATT',
      planChanged: true,
      updatedAt: '2026-12-01 10:00:00',
      updatedBy: 'Synthetic Planner',
      factories: [
        {
          code: 'SYA', shortName: 'Factory A', operators: ['Synthetic OP One'], acknowledgedBy: 'Synthetic OP', acknowledgedAt: '2026-12-01 11:00:00'
        },
        {
          code: 'SYB', shortName: 'Factory B', operators: [], acknowledgedBy: null
        }
      ]
    }
  ],
  progress: [{
    code: 'SYA', shortName: 'Factory A', expectedVehicles: 12, inspectedVehicles: 4, pendingCorrectionVehicles: 1
  }],
  outsidePlan: [{
    code: null, shortName: null, inspectedVehicles: 2, pendingCorrectionVehicles: 0
  }]
};

describe('InspectionPlanView', () => {
  let container;

  async function renderView(canWrite, overrides = {}) {
    getPlan.mockResolvedValue({ ...plan, ...overrides });
    getFactoryOperators.mockResolvedValue({});
    fetchVehicleCustomers.mockResolvedValue([]);
    useInspectionSession.mockReturnValue({ csrfToken: 'a'.repeat(64), canWrite });
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/vehicle-inspection/plans/7']}>
          <Route path="/app/vehicle-inspection/plans/:planId" component={InspectionPlanView} />
        </MemoryRouter>,
        container
      );
      await Promise.resolve();
    });
  }

  const buttonTexts = () => Array.from(container.querySelectorAll('button')).map((button) => button.textContent);

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('shows the plan header, today first, OPs, acknowledgement, plan changes and X/Y', async () => {
    await renderView(true);
    const text = container.textContent;
    expect(getPlan).toHaveBeenCalledWith(7);
    expect(text).toContain('กำหนดการตรวจรถร่วม');
    expect(text).toContain('ครั้งที่ 4 เดือนธันวาคม 2026 · รถร่วม');
    expect(text).toContain('วันนี้');
    expect(text).toContain('แผนมีการแก้ไข');
    expect(text).toContain('Synthetic Planner');
    expect(text).toContain('OP : Synthetic OP One');
    expect(text).toContain('รับทราบแล้ว (Synthetic OP)');
    expect(text).toContain('ยังไม่มี OP ที่รับผิดชอบ');
    expect(text).toContain('ตรวจแล้ว 4/12 คัน (33%)');
    expect(text).not.toContain('ความคืบหน้าต่อโรงงาน');
    const cards = Array.from(container.querySelectorAll('[data-testid^="appointment-"]')).map((card) => card.dataset.testid);
    expect(cards).toEqual(['appointment-6', 'appointment-5']);
    // one round-level start button, not tied to a plan day
    expect(buttonTexts().filter((label) => label === 'เริ่มตรวจเช็ค')).toHaveLength(1);
    expect(buttonTexts()).toContain('เพิ่มวันตรวจ');
  });

  it('opens only today by default and toggles a day on click', async () => {
    await renderView(true);
    const toggleOf = (id) => container.querySelector(`[data-testid="appointment-${id}"] button[aria-expanded]`);
    expect(toggleOf(6).getAttribute('aria-expanded')).toBe('true');
    expect(toggleOf(5).getAttribute('aria-expanded')).toBe('false');
    await act(async () => { Simulate.click(toggleOf(5)); });
    expect(toggleOf(5).getAttribute('aria-expanded')).toBe('true');
    await act(async () => { Simulate.click(toggleOf(6)); });
    expect(toggleOf(6).getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps a custom location under "other" when editing a day', async () => {
    await renderView(true);
    const edit = Array.from(container.querySelectorAll('[data-testid="appointment-5"] button'))
      .find((button) => button.textContent === 'แก้ไข');
    await act(async () => { Simulate.click(edit); });
    const other = document.querySelector('input[type="radio"][value="__other__"]');
    expect(other.checked).toBe(true);
    expect(document.querySelector('input[maxlength="255"]').value).toBe('Past place');
  });

  it('explains when the date is outside the round months', async () => {
    const error = new Error('date must be between 2026-12-01 and 2027-01-31.');
    error.status = 400;
    updateAppointment.mockRejectedValue(error);
    await renderView(true);
    const edit = Array.from(container.querySelectorAll('[data-testid="appointment-6"] button'))
      .find((button) => button.textContent === 'แก้ไข');
    await act(async () => { Simulate.click(edit); });
    await act(async () => { Simulate.submit(document.querySelector('[role="dialog"] form')); });
    expect(updateAppointment).toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]').textContent)
      .toContain('วันตรวจอยู่นอกช่วงเดือนของรอบนี้');
  });

  it('hides start and edit actions when the round is closed or the user is read-only', async () => {
    await renderView(true, { roundStatus: 'closed' });
    expect(buttonTexts()).not.toContain('เริ่มตรวจเช็ค');
    expect(buttonTexts()).not.toContain('ตรวจครบแล้ว');
    ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();

    await renderView(false);
    expect(container.textContent).toContain('ตรวจแล้ว 4/12 คัน (33%)');
    expect(buttonTexts()).not.toContain('เพิ่มวันตรวจ');
    expect(buttonTexts()).not.toContain('เริ่มตรวจเช็ค');
    expect(buttonTexts()).not.toContain('แก้ไข');
    expect(fetchVehicleCustomers).not.toHaveBeenCalled();
  });
});
