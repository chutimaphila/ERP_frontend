/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import AssessmentOutlinedIcon from '@material-ui/icons/AssessmentOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { fetchTripCompanies } from 'src/services/tripService';
import { fetchTripSummary } from 'src/services/tripSummaryService';
import { downloadSheetExcel, printSheet } from 'src/utils/tripSheetExport';
import TripSummaryView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
jest.mock('src/services/tripService', () => ({
  fetchTripCompanies: jest.fn(),
  tripErrorCode: (error) => (error && error.code) || null
}));
jest.mock('src/services/tripSummaryService', () => ({
  fetchTripSummary: jest.fn()
}));
jest.mock('src/utils/tripSheetExport', () => ({
  printSheet: jest.fn(),
  downloadSheetExcel: jest.fn()
}));

const moduleInfo = {
  icon: AssessmentOutlinedIcon,
  sectionTitle: 'OPERATION CONTROL',
  title: 'สรุปเที่ยววิ่ง'
};

const base = {
  date: '2026-12-01',
  busNo: 'BE01',
  roundTime: '07:10',
  direction: 'in',
  route: 'บางแสน',
  status: 'confirmed',
  driver: { name: 'Driver A', employeeCode: 'KPN001' },
  confirmedBy: { name: 'Driver A', employeeCode: 'KPN001' },
  confirmedAtThai: '07:20',
  opConfirm: null,
  cut: null
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('TripSummaryView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchTripCompanies.mockResolvedValue(['ESSILOR']);
    fetchTripSummary.mockResolvedValue({
      company: 'ESSILOR',
      from: '2026-12-01',
      to: '2026-12-31',
      today: '2026-12-15',
      vehicles: [
        {
          busNo: 'BE01', plate: '30-3201', plateProvince: 'ชบ', driver: null
        },
        {
          busNo: 'VE17', plate: null, plateProvince: null, driver: null
        }
      ],
      trips: [
        base,
        { ...base, direction: 'out', roundTime: '17:00' },
        {
          ...base, date: '2026-12-02', status: 'cut', cut: { by: 'OP B', reason: 'ไม่ได้วิ่ง' }
        }
      ]
    });
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<TripSummaryView module={moduleInfo} />, container);
    });
    await flush();
  };

  const clickText = async (text) => {
    const target = Array.from(container.querySelectorAll('[role="button"], button'))
      .find((element) => element.textContent.trim() === text);
    expect(target).toBeTruthy();
    await act(async () => { Simulate.click(target); });
  };

  it('shows a warning and calls nothing without trip.read', async () => {
    await render(['driver.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchTripCompanies).not.toHaveBeenCalled();
    expect(fetchTripSummary).not.toHaveBeenCalled();
  });

  it('loads a calendar month and drills from the factory to a vehicle to its rounds', async () => {
    await render(['trip.read']);
    expect(fetchTripSummary).toHaveBeenCalledWith(expect.objectContaining({ company: 'ESSILOR' }));
    const { from, to } = fetchTripSummary.mock.calls[0][0];
    expect(from.slice(8)).toBe('01');
    expect(from.slice(0, 7)).toBe(to.slice(0, 7));

    // level 1: route × vehicle, a vehicle with no trip still has a column,
    // the cut round does not count
    expect(container.textContent).toContain('ตารางสรุปเที่ยวรถรับ-ส่งพนักงาน ESSILOR');
    expect(container.textContent).toContain('VE17');
    const totals = container.querySelectorAll('tbody tr');
    expect(totals[totals.length - 1].textContent).toBe('รวม202');

    // level 2: the vehicle's sheet with its plate and driver
    await clickText('BE01');
    expect(container.textContent).toContain('ตารางแสดงเที่ยวของพนักงานขับรถ ESSILOR');
    expect(container.textContent).toContain('ทะเบียน 30-3201 ชบ');
    expect(container.textContent).toContain('Driver A (KPN001)');

    // level 3: the route's rounds, a cell lists what happened
    await clickText('บางแสน');
    expect(container.textContent).toContain('เข้า 07:10');
    expect(container.textContent).toContain('ออก 17:00');
    await clickText('1');
    expect(document.body.textContent).toContain('สแกน 07:20 · Driver A (KPN001)');
  });

  it('exports only the table on screen to PDF and Excel (2026-12-16)', async () => {
    downloadSheetExcel.mockResolvedValue(undefined);
    await render(['trip.read']);
    await clickText('ส่งออก PDF');
    const factorySheet = printSheet.mock.calls[0][0];
    expect(factorySheet.title).toBe('ตารางสรุปเที่ยวรถรับ-ส่งพนักงาน ESSILOR');
    expect(factorySheet.logoUrl).toMatch(/essilor\.jpg$/);
    expect(factorySheet.dateText).toBe('รอบวันที่ 1 ธ.ค. 2569 – 31 ธ.ค. 2569');
    expect(factorySheet.head.map((cell) => cell.text)).toEqual(['สาย', 'BE01', 'VE17', 'รวมเที่ยว']);
    expect(factorySheet.rows[0].map((cell) => cell.text)).toEqual(['บางแสน', '2', '-', '2']);

    await clickText('BE01');
    await clickText('ส่งออก Excel');
    await flush();
    const vehicleSheet = downloadSheetExcel.mock.calls[0][0];
    expect(vehicleSheet.title).toBe('ตารางแสดงเที่ยวของพนักงานขับรถ ESSILOR');
    expect(vehicleSheet.facts).toContain('ทะเบียน 30-3201 ชบ');
    expect(vehicleSheet.head[1]).toEqual({ text: '01', sub: 'อ.' });
    expect(vehicleSheet.rows[vehicleSheet.rows.length - 1][0].text).toBe('รวม');
    expect(vehicleSheet.fileName).toBe('สรุปเที่ยววิ่ง-ESSILOR-BE01-2026-12');
  });
});
