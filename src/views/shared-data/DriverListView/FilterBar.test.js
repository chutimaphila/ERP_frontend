/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import FilterBar from './FilterBar';

describe('Driver Information sort buttons', () => {
  let container;
  const baseProps = {
    filters: {
      query: '', factory: 'ALL', posit: 'ALL', licenseStatus: 'ALL'
    },
    factories: [],
    selectedCount: 0,
    filteredCount: 2,
    onChangeFilter: jest.fn(),
    onResetFilters: jest.fn(),
    canSort: true
  };

  const renderBar = (props) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => { ReactDOM.render(<FilterBar {...baseProps} {...props} />, container); });
  };
  const button = (label) => Array.from(container.querySelectorAll('button'))
    .find((element) => element.textContent.includes(label));

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('marks only the active sort button and reports which one was clicked', () => {
    const onSort = jest.fn();
    renderBar({ sortKey: 'vehicle', sortDirection: 'asc', onSort });
    const vehicle = button('เรียงข้อมูลตามเบอร์รถ');
    const employee = button('เรียงข้อมูลตามรหัสพนักงาน');
    expect(vehicle.getAttribute('aria-pressed')).toBe('true');
    expect(employee.getAttribute('aria-pressed')).toBe('false');
    expect(vehicle.getAttribute('aria-label')).toBe('Sort by vehicle number descending');
    expect(employee.getAttribute('aria-label')).toBe('Sort by employee code ascending');

    act(() => Simulate.click(employee));
    expect(onSort).toHaveBeenCalledWith('employee');
  });

  it('disables both sort buttons until the full dataset is loaded', () => {
    renderBar({ sortKey: 'employee', sortDirection: 'asc', canSort: false });
    expect(button('เรียงข้อมูลตามเบอร์รถ').disabled).toBe(true);
    expect(button('เรียงข้อมูลตามรหัสพนักงาน').disabled).toBe(true);
  });

  it('filters company employees by department and position without driver-only controls', () => {
    const onChangeFilter = jest.fn();
    renderBar({
      registry: 'employee',
      departments: ['Finance'],
      positions: ['Accountant'],
      sortKey: 'employee',
      onChangeFilter,
      filters: { ...baseProps.filters, department: 'ALL' }
    });
    const labels = Array.from(container.querySelectorAll('label')).map((label) => label.textContent);
    expect(labels).toEqual(['แผนก', 'ตำแหน่ง']);
    expect(button('เรียงข้อมูลตามเบอร์รถ')).toBeUndefined();
    expect(button('เรียงข้อมูลตามรหัสพนักงาน')).toBeTruthy();
    expect(button('ล้างตัวกรอง').disabled).toBe(true);

    ReactDOM.unmountComponentAtNode(container);
    renderBar({
      registry: 'employee',
      departments: ['Finance'],
      filters: { ...baseProps.filters, department: 'Finance' }
    });
    expect(button('ล้างตัวกรอง').disabled).toBe(false);
  });

  it('shows ID card and document filters only with driver.sensitive.read', () => {
    const labels = () => Array.from(container.querySelectorAll('label'))
      .map((label) => label.textContent.replace(/\s*\*$/, ''));
    renderBar({});
    expect(labels()).not.toContain('สถานะบัตรปชช.');
    ReactDOM.unmountComponentAtNode(container);
    renderBar({
      canReadSensitive: true,
      filters: {
        ...baseProps.filters, idCardStatus: 'ALL', healthDocument: 'ALL', criminalDocument: 'ALL'
      }
    });
    expect(labels()).toEqual(expect.arrayContaining([
      'สถานะใบขับขี่', 'สถานะบัตรปชช.', 'เอกสารตรวจสุขภาพ', 'ประวัติอาชญากรรม'
    ]));
  });

  it('shows expired and expiring-soon counts as badges in the open list but not in the closed field', () => {
    renderBar({ statusCounts: { licenseStatus: { EXPIRED: 3, EXPIRING_SOON: 2, VALID: 9 } } });
    const field = Array.from(container.querySelectorAll('[aria-haspopup="listbox"]'))
      .find((element) => element.textContent === 'ทุกสถานะใบขับขี่');
    act(() => { Simulate.mouseDown(field, { button: 0 }); });
    const option = (text) => Array.from(document.querySelectorAll('li'))
      .find((item) => item.textContent.startsWith(text));
    expect(option('หมดอายุแล้ว').querySelector('[aria-label="3 รายการ"]').style.background).toBe('rgb(211, 47, 47)');
    expect(option('ใกล้หมดอายุ').querySelector('[aria-label="2 รายการ"]').style.background).toBe('rgb(245, 124, 0)');
    expect(option('ปกติ').querySelector('[aria-label]')).toBeNull();
    act(() => { Simulate.click(option('หมดอายุแล้ว')); });
    expect(baseProps.onChangeFilter).toHaveBeenCalledWith('licenseStatus', 'EXPIRED');
    expect(field.textContent).toBe('ทุกสถานะใบขับขี่');
  });
});
