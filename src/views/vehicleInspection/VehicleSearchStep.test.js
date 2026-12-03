/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { searchVehicles } from 'src/services/vehicleInspectionService';
import VehicleSearchStep from './VehicleSearchStep';

jest.mock('src/services/vehicleInspectionService', () => ({ searchVehicles: jest.fn() }));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag, ignoredProps = []) => ({ children, ...props }) => {
    const forwarded = Object.keys(props)
      .filter((key) => !ignoredProps.includes(key))
      .reduce((result, key) => ({ ...result, [key]: props[key] }), {});
    return ReactForMaterial.createElement(tag, forwarded, children);
  };
  const Button = ({
    children, onClick, type, disabled
  }) => ReactForMaterial.createElement(
    'button', { onClick, type, disabled }, children
  );
  const TextField = ({
    label, value, onChange, inputProps
  }) => ReactForMaterial.createElement(
    'label', null,
    label,
    ReactForMaterial.createElement('input', { value, onChange, ...inputProps })
  );
  return {
    Box: element('div', ['p']),
    Button,
    ButtonBase: element('button'),
    Card: element('section'),
    CardContent: element('div'),
    CircularProgress: element('span'),
    Grid: element('div', ['container', 'item', 'xs', 'sm', 'spacing', 'alignItems']),
    TextField,
    Typography: element('div', ['variant', 'color', 'gutterBottom', 'align', 'display']),
    makeStyles: () => () => ({
      card: 'card',
      actions: 'actions',
      row: 'row',
      rowText: 'row-text',
      primary: 'primary',
      secondary: 'secondary',
      status: 'status',
      alert: 'alert',
      button: 'button',
      limitNote: 'limit-note'
    })
  };
});
jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  return { Alert: ({ children, severity }) => ReactForLab.createElement('div', { role: 'alert', 'data-severity': severity }, children) };
});
jest.mock('@material-ui/icons/ChevronRight', () => () => null);
jest.mock('@material-ui/icons/Search', () => () => null);

const searchPage = (plates, page = 1, totalPages = 1) => ({
  data: plates.map((registrationPlate, index) => ({
    vehicleId: `vehicle-${page}-${index}`,
    registrationPlate,
    vehicleType: 'BUS',
    customerShortName: 'SYN'
  })),
  pagination: {
    total: plates.length, page, limit: 20, totalPages
  }
});

describe('VehicleSearchStep', () => {
  let container;

  function renderStep() {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<VehicleSearchStep onSelectVehicle={jest.fn()} />, container);
    });
  }

  async function advanceDebounce() {
    await act(async () => {
      jest.advanceTimersByTime(300);
      await Promise.resolve();
    });
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('debounces partial registration searches and displays selectable results', async () => {
    searchVehicles.mockResolvedValue(searchPage(['30-AB12']));
    renderStep();
    act(() => Simulate.change(container.querySelector('input'), { target: { value: '30-' } }));

    await act(async () => { jest.advanceTimersByTime(299); await Promise.resolve(); });
    expect(searchVehicles).not.toHaveBeenCalled();
    await advanceDebounce();

    expect(searchVehicles).toHaveBeenCalledWith('30-', { page: 1, limit: 20 });
    expect(container.textContent).toContain('30-AB12');
    expect(container.textContent).toContain('BUS · SYN');
  });

  it('loads the next page on request', async () => {
    searchVehicles
      .mockResolvedValueOnce(searchPage(['30-AB12'], 1, 2))
      .mockResolvedValueOnce(searchPage(['30-CD34'], 2, 2));
    renderStep();
    act(() => Simulate.change(container.querySelector('input'), { target: { value: '30' } }));
    await advanceDebounce();

    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'โหลดเพิ่มเติม'));
      await Promise.resolve();
    });

    expect(searchVehicles).toHaveBeenLastCalledWith('30', { page: 2, limit: 20 });
    expect(container.textContent).toContain('30-CD34');
  });

  it('does not display a late result from a previous keyword', async () => {
    let resolveFirst;
    searchVehicles
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(searchPage(['NEW-PLATE']));
    renderStep();
    act(() => Simulate.change(container.querySelector('input'), { target: { value: 'OLD' } }));
    await act(async () => { jest.advanceTimersByTime(300); await Promise.resolve(); });
    act(() => Simulate.change(container.querySelector('input'), { target: { value: 'NEW' } }));
    await advanceDebounce();

    await act(async () => {
      resolveFirst(searchPage(['OLD-PLATE']));
      await Promise.resolve();
    });

    expect(container.textContent).toContain('NEW-PLATE');
    expect(container.textContent).not.toContain('OLD-PLATE');
  });
});
