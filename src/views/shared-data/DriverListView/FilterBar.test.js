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
});
