/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import { getPlan } from 'src/services/vehicleInspectionRecordService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import { listInspectionRounds } from '../inspectionRoundService';
import useInspectionSession from '../useInspectionSession';
import InspectionPlanView from '.';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  getPlan: jest.fn(),
  createAppointment: jest.fn(),
  updateAppointment: jest.fn(),
  deleteAppointment: jest.fn()
}));
jest.mock('src/services/vehicleService', () => ({ fetchVehicleCustomers: jest.fn() }));
jest.mock('../inspectionRoundService', () => ({ listInspectionRounds: jest.fn() }));
jest.mock('../useInspectionSession', () => jest.fn());
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('main', null, children);
});

const plan = {
  roundId: 3,
  appointments: [{
    id: 5,
    date: '2026-12-02',
    location: 'K-PATT',
    planChanged: true,
    updatedAt: '2026-12-01 10:00:00',
    updatedBy: 'Synthetic Planner',
    factories: [
      {
        code: 'SYA', shortName: 'Factory A', acknowledgedBy: 'Synthetic OP', acknowledgedAt: '2026-12-01 11:00:00'
      },
      { code: 'SYB', shortName: 'Factory B', acknowledgedBy: null }
    ]
  }],
  progress: [{
    code: 'SYA', shortName: 'Factory A', expectedVehicles: 12, inspectedVehicles: 4, pendingCorrectionVehicles: 1
  }],
  outsidePlan: [{
    code: null, shortName: null, inspectedVehicles: 2, pendingCorrectionVehicles: 0
  }]
};

describe('InspectionPlanView', () => {
  let container;

  async function renderView(canWrite) {
    listInspectionRounds.mockResolvedValue([{ id: 3, title: 'รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026' }]);
    getPlan.mockResolvedValue(plan);
    fetchVehicleCustomers.mockResolvedValue([]);
    useInspectionSession.mockReturnValue({ csrfToken: 'a'.repeat(64), canWrite });
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/vehicle-inspection/rounds/3/plan']}>
          <Route path="/app/vehicle-inspection/rounds/:roundId/plan" component={InspectionPlanView} />
        </MemoryRouter>,
        container
      );
      await Promise.resolve();
    });
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('shows appointments with acknowledgement, plan changes and X/Y progress', async () => {
    await renderView(true);
    const text = container.textContent;
    expect(getPlan).toHaveBeenCalledWith(3);
    expect(text).toContain('รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026');
    expect(text).toContain('K-PATT');
    expect(text).toContain('แผนมีการแก้ไข');
    expect(text).toContain('Synthetic Planner');
    expect(text).toContain('Factory A · รับทราบแล้ว (Synthetic OP)');
    expect(text).toContain('Factory B · ยังไม่รับทราบ');
    expect(text).toContain('4 / 12 คัน');
    expect(text).toContain('ไม่ระบุโรงงาน (นอกแผน)');
    expect(text).toContain('เพิ่มนัดตรวจ');
  });

  it('hides plan editing from read-only roles', async () => {
    await renderView(false);
    expect(container.textContent).toContain('4 / 12 คัน');
    expect(container.textContent).not.toContain('เพิ่มนัดตรวจ');
    const buttons = Array.from(container.querySelectorAll('button')).map((button) => button.textContent);
    expect(buttons).not.toContain('แก้ไข');
    expect(buttons).not.toContain('ลบ');
    expect(fetchVehicleCustomers).not.toHaveBeenCalled();
  });
});
