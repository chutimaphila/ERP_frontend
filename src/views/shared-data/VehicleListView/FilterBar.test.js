/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import FilterBar from './FilterBar';

jest.mock('react-feather', () => ({
  ArrowUp: () => jest.requireActual('react').createElement('i'),
  RotateCcw: () => jest.requireActual('react').createElement('i'),
  Search: () => jest.requireActual('react').createElement('i')
}));

jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  return {
    Box: ({ children, ...props }) => ReactForMaterial.createElement('div', props, children),
    Button: ({ children, startIcon, ...props }) => ReactForMaterial.createElement('button', { type: 'button', ...props }, children),
    InputAdornment: ({ children }) => ReactForMaterial.createElement('span', null, children),
    ListSubheader: ({ children }) => ReactForMaterial.createElement('div', null, children),
    MenuItem: ({ children, disabled, value }) => ReactForMaterial.createElement('div', { 'data-value': value, 'aria-disabled': disabled }, children),
    SvgIcon: ({ children }) => ReactForMaterial.createElement('span', null, children),
    TextField: ({
      label, select, children, disabled, value, onChange, placeholder, inputProps, InputLabelProps,
      'data-filter-label': dataFilterLabel, 'data-testid': testId
    }) => (select
      ? ReactForMaterial.createElement('div', {
        'data-filter-label': dataFilterLabel || label,
        'data-disabled': Boolean(disabled),
        'data-value': value,
        onChange,
        'data-label-shrink': Boolean(InputLabelProps && InputLabelProps.shrink)
      }, children)
      : ReactForMaterial.createElement('input', {
        value,
        onChange,
        placeholder,
        'data-testid': testId,
        maxLength: inputProps && inputProps.maxLength,
        'aria-label': inputProps && inputProps['aria-label']
      })),
    Tooltip: ({ children }) => children,
    Typography: ({ children }) => ReactForMaterial.createElement('span', null, children),
    makeStyles: () => () => ({
      root: '',
      group: '',
      filterGroup: '',
      query: '',
      queryGroup: '',
      queryHint: '',
      filterGrid: '',
      filterItem: '',
      field: '',
      customerSearch: '',
      menuPaper: '',
      filterSpacer: '',
      summaryGroup: '',
      summaryActions: '',
      summaryText: '',
      clearButton: '',
      sortButton: ''
    })
  };
});

describe('Vehicle Information filter controls', () => {
  let container;
  const props = {
    keyword: '',
    filters: { customer: 'ALL', gps: 'ALL', taxStatus: 'ALL' },
    customers: [{ value: 'C001', label: 'Customer Short Name' }],
    gpsOptions: [{ value: 'GPS-X', label: 'GPS-X' }, { value: '__MISSING__', label: null, missing: true }],
    taxStatusOptions: [{ value: 'EXPIRED', label: 'Expired' }],
    total: 25,
    visibleCount: 25,
    selectedCount: 0,
    onKeywordChange: jest.fn(),
    onFilterChange: jest.fn(),
    onClear: jest.fn()
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    jest.clearAllMocks();
  });

  it('renders the requested filter order with all controls enabled', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<FilterBar {...props} />, container); });
    const labels = Array.from(container.querySelectorAll('[data-filter-label]'))
      .map((node) => node.getAttribute('data-filter-label'));
    expect(labels).toHaveLength(6);
    expect(labels[5]).toBe('วันหมดอายุป้ายทะเบียนภาษี');
    expect(Array.from(container.querySelectorAll('[data-filter-label]'))
      .filter((node) => node.getAttribute('data-disabled') === 'true')).toHaveLength(0);
    expect(container.textContent).toContain('Customer Short Name');
    expect(container.textContent).toContain('GPS-X');
    expect(container.textContent).toContain('ไม่มี GPS');
    const queryGroup = container.querySelector('[data-testid="vehicle-search-group"]');
    const filterGroup = container.querySelector('[data-testid="vehicle-filter-group"]');
    const summary = container.querySelector('[data-testid="vehicle-summary-group"]');
    const summaryActions = container.querySelector('[data-testid="vehicle-summary-actions"]');
    expect(queryGroup.querySelector('input[aria-label="ค้นหายานพาหนะ"]')).toBeTruthy();
    expect(queryGroup.textContent).toContain('ค้นหาจากเบอร์รถ ทะเบียนรถ ผู้ขับรถ หรือเจ้าของรถ');
    expect(queryGroup.querySelector('[data-filter-label]')).toBeNull();
    expect(filterGroup.querySelectorAll('[data-filter-label]')).toHaveLength(6);
    expect(filterGroup.querySelectorAll('[data-label-shrink="true"]')).toHaveLength(6);
    expect(filterGroup.textContent).toContain('ใกล้หมดอายุ (≤ 30 วัน)');
    expect(filterGroup.querySelector('input[aria-label="ค้นหายานพาหนะ"]')).toBeNull();
    expect(summary.textContent).toContain('แสดง');
    expect(summary.textContent).toContain('เลือกแล้ว');
    expect(summary.querySelector('[aria-label="เรียงข้อมูลตามเบอร์รถ"]')).toBeTruthy();
    expect(summary.textContent).toContain('เรียงข้อมูลตามเบอร์รถ');
    expect(summaryActions.querySelectorAll('button')).toHaveLength(2);
  });

  it('lists the running companies in A-Z order', () => {
    container = document.createElement('div');
    const customers = [
      { value: 'C3', label: 'Zeta' }, { value: 'C1', label: 'alpha' }, { value: 'C2', label: 'Beta' }
    ];
    act(() => { ReactDOM.render(<FilterBar {...props} customers={customers} />, container); });
    const text = container.querySelector('[data-filter-label="บริษัทที่วิ่งงาน"]').textContent;
    expect(text.indexOf('alpha')).toBeLessThan(text.indexOf('Beta'));
    expect(text.indexOf('Beta')).toBeLessThan(text.indexOf('Zeta'));
    expect(customers.map((item) => item.label)).toEqual(['Zeta', 'alpha', 'Beta']);
  });

  it('clears only active supported filters and requests ascending vehicle number order', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <FilterBar {...props} filters={{ customer: 'C001', gps: 'ALL', taxStatus: 'ALL' }} />,
        container
      );
    });
    const clear = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'ล้างตัวกรอง');
    act(() => Simulate.click(clear));
    expect(props.onClear).toHaveBeenCalledTimes(1);
    const sort = container.querySelector('button[aria-label="เรียงข้อมูลตามเบอร์รถ"]');
    expect(sort.disabled).toBe(false);
    act(() => Simulate.click(sort));
    expect(props.onFilterChange).toHaveBeenCalledWith('sort', 'asc');
  });

  it('treats the default ascending sort as no active filter but a descending sort as one', () => {
    const clearButton = () => Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ล้างตัวกรอง');
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<FilterBar {...props} filters={{ ...props.filters, sort: 'asc' }} />, container);
    });
    expect(clearButton().disabled).toBe(true);
    act(() => {
      ReactDOM.render(<FilterBar {...props} filters={{ ...props.filters, sort: 'desc' }} />, container);
    });
    expect(clearButton().disabled).toBe(false);
  });

  it('changes the tax expiry filter using an API-provided status option', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<FilterBar {...props} />, container); });
    const taxFilter = container.querySelectorAll('[data-filter-label]')[5];
    act(() => Simulate.change(taxFilter, { target: { value: 'EXPIRED' } }));
    expect(props.onFilterChange).toHaveBeenCalledWith('taxStatus', 'EXPIRED');
  });
});
