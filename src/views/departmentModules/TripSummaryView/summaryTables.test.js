/* global describe, expect, it */
import {
  NO_ROUTE, daysOf, driversOf, factoryTable, monthPeriod, periodLabel, roundTable, tripDetail,
  vehicleTable
} from './summaryTables';
import { normalizeSummaryTrip } from '../../../services/tripSummaryService';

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
const trips = [
  base,
  { ...base, direction: 'out', roundTime: '17:00' },
  { ...base, date: '2026-12-02' },
  {
    ...base, date: '2026-12-02', status: 'missed', confirmedBy: null
  },
  {
    ...base, date: '2026-12-03', status: 'cut', cut: { by: 'OP B', reason: 'ไม่ได้วิ่ง' }
  },
  {
    ...base,
    date: '2026-12-03',
    confirmedBy: null,
    confirmedAtThai: null,
    opConfirm: { by: 'OP A', reason: 'โทรศัพท์พัง' },
    driver: { name: 'Driver B', employeeCode: 'SUB002' }
  },
  { ...base, busNo: 'VE10', route: 'บ้านบึง' },
  { ...base, busNo: 'ZZ9', route: null }
];
const vehicles = [
  {
    busNo: 'BE01', plate: '30-3201', plateProvince: 'ชบ', driver: null
  },
  {
    busNo: 'VE17', plate: null, plateProvince: null, driver: null
  }
];
const december = daysOf('2026-12-01', '2026-12-31');

describe('summaryTables', () => {
  it('builds calendar months, days and the Thai period label', () => {
    expect(monthPeriod('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthPeriod('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthPeriod('2026-13')).toBeNull();
    expect(monthPeriod('')).toBeNull();
    const cycle = daysOf('2026-08-21', '2026-09-20');
    expect(cycle).toHaveLength(31);
    expect(cycle[0]).toEqual({ date: '2026-08-21', day: 21, weekday: 'ศ.' });
    expect(cycle[30].date).toBe('2026-09-20');
    expect(daysOf('2026-12-31', '2026-12-01')).toEqual([]);
    expect(periodLabel('2026-08-21', '2026-09-20')).toBe('21 ส.ค. 2569 – 20 ก.ย. 2569');
  });

  it('counts only confirmed rounds (OP confirmations included, cut rounds never) for the scanner, else the driver', () => {
    expect(driversOf(trips.filter((trip) => trip.busNo === 'BE01'))).toEqual([
      { name: 'Driver A', employeeCode: 'KPN001', trips: 3 },
      { name: 'Driver B', employeeCode: 'SUB002', trips: 1 }
    ]);
  });

  it('level 1: route × every vehicle, listed vehicles first, a vehicle with no trip as 0', () => {
    const table = factoryTable(trips, vehicles);
    expect(table.buses.map(({ busNo }) => busNo)).toEqual(['BE01', 'VE17', 'VE10', 'ZZ9']);
    expect(table.buses[0]).toMatchObject({ plate: '30-3201', plateProvince: 'ชบ' });
    expect(table.routes[table.routes.length - 1]).toBe(NO_ROUTE);
    expect(table.routes).toHaveLength(3);
    expect(table.cell('บางแสน', 'BE01')).toBe(4);
    expect(table.columnTotal('BE01')).toBe(4);
    expect(table.columnTotal('VE17')).toBe(0);
    expect(table.rowTotal(NO_ROUTE)).toBe(1);
    expect(table.total).toBe(6);
    expect(factoryTable(trips, null).buses.map(({ busNo }) => busNo)).toEqual(['BE01', 'VE10', 'ZZ9']);
  });

  it('level 2: one vehicle, route × day, adding up to its level 1 column', () => {
    const factory = factoryTable(trips, vehicles);
    const table = vehicleTable(trips, 'BE01', december, factory.routes);
    expect(table.routes).toEqual(factory.routes);
    expect(table.cell('บางแสน', '2026-12-01')).toBe(2);
    expect(table.cell('บางแสน', '2026-12-02')).toBe(1);
    expect(table.cell('บางแสน', '2026-12-03')).toBe(1);
    expect(table.dayTotal('2026-12-02')).toBe(1);
    expect(table.rowTotal('บ้านบึง')).toBe(0);
    let sum = 0;
    table.routes.forEach((route) => december.forEach(({ date }) => {
      sum += table.cell(route, date);
    }));
    expect(sum).toBe(factory.columnTotal('BE01'));
    expect(table.total).toBe(factory.columnTotal('BE01'));
  });

  it('level 3: one vehicle + route, round × day, keeping every round of a cell for the detail', () => {
    const table = roundTable(trips, 'BE01', 'บางแสน', december);
    expect(table.rounds.map(({ label }) => label)).toEqual(['เข้า 07:10', 'ออก 17:00']);
    expect(table.cell('in|07:10', '2026-12-03')).toBe(1);
    expect(table.trips('in|07:10', '2026-12-03')).toHaveLength(2);
    expect(table.rowTotal('in|07:10')).toBe(3);
    expect(table.total).toBe(vehicleTable(trips, 'BE01', december).rowTotal('บางแสน'));
  });

  it('level 3 on shift days: the next morning\'s out round goes last (2026-12-18)', () => {
    const night = [
      { ...base, roundTime: '20:00' },
      {
        ...base, date: '2026-12-01', calendarDate: '2026-12-02', direction: 'out', roundTime: '05:00'
      },
      {
        ...base, date: '2026-12-02', calendarDate: '2026-12-02', direction: 'out', roundTime: '17:00'
      }
    ];
    const table = roundTable(night, 'BE01', 'บางแสน', december);
    expect(table.rounds.map(({ label }) => label)).toEqual(['ออก 17:00', 'เข้า 20:00', 'ออก 05:00 (เช้าวันถัดไป)']);
    expect(table.cell('next|out|05:00', '2026-12-01')).toBe(1);
    expect(table.dayTotal('2026-12-01')).toBe(2);
    expect(table.rounds.map((round) => round.nextMorning)).toEqual([false, false, true]);
  });

  it('describes each round of a cell', () => {
    expect(tripDetail(trips[0])).toBe('สแกน 07:20 · Driver A (KPN001)');
    expect(tripDetail(trips[3])).toBe('ไม่ได้สแกน · คนขับ Driver A (KPN001)');
    expect(tripDetail(trips[4])).toBe('OP ตัดเที่ยว · OP B · เหตุผล: ไม่ได้วิ่ง');
    expect(tripDetail(trips[5])).toBe('OP ยืนยันแทน · OP A · เหตุผล: โทรศัพท์พัง · นับให้ Driver B (SUB002)');
  });
});

describe('extra vehicles (2026-12-22)', () => {
  it('counts every extra vehicle in one รถเสริม column after the last bus', () => {
    const extra = (busNo, date) => normalizeSummaryTrip({
      ...base, busNo, date, extraVehicle: true, confirmedBy: { name: 'สมชาย', employeeCode: null }
    });
    expect(extra('S12', '2026-12-01')).toMatchObject({ busNo: 'รถเสริม', extraBusNo: 'S12' });
    expect(normalizeSummaryTrip(base)).toMatchObject({ busNo: 'BE01', extraBusNo: null });
    const table = factoryTable(
      [base, extra('S12', '2026-12-01'), extra('FC02', '2026-12-02'), { ...base, busNo: 'ZZ09' }],
      [{ busNo: 'BE01' }]
    );
    expect(table.buses.map((bus) => bus.busNo)).toEqual(['BE01', 'ZZ09', 'รถเสริม']);
    expect(table.columnTotal('รถเสริม')).toBe(2);
    expect(table.buses[2].drivers).toEqual([{ name: 'สมชาย', employeeCode: null, trips: 2 }]);
  });
});
