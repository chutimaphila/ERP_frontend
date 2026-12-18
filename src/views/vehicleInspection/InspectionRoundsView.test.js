/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { closeRound, listRounds } from 'src/services/vehicleInspectionRecordService';
import InspectionRoundsView from './InspectionRoundsView';
import { getInspectionYear } from './inspectionRoundService';
import useInspectionSession from './useInspectionSession';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  closeRound: jest.fn(),
  createRound: jest.fn(),
  listRounds: jest.fn()
}));
jest.mock('./useInspectionSession', () => jest.fn());
jest.mock('react-router-dom', () => ({ useHistory: () => ({ push: jest.fn() }) }));

// Same shape as GET /api/vehicle-inspection/rounds: this year round 1 open, round 2 closed,
// last year round 4 closed with a vehicle still pending correction.
const backendRounds = () => {
  const year = getInspectionYear();
  const round = (id, roundYear, roundNumber, status, pending) => ({
    id,
    year: roundYear,
    roundNumber,
    month: 12,
    remarks: null,
    status,
    inspectedVehicles: 1,
    pendingCorrectionVehicles: pending
  });
  return [round(1, year, 1, 'open', 0), round(2, year, 2, 'closed', 0), round(3, year - 1, 4, 'closed', 1)];
};

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children, title }) => ReactForPage.createElement('main', { 'data-title': title }, children);
});
jest.mock('src/components/Label', () => {
  const ReactForLabel = jest.requireActual('react');
  return ({ children, color, style }) => ReactForLabel.createElement(
    'span', { 'data-color': color, style }, children
  );
});
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag, ignored = []) => ({ children, ...props }) => ReactForMaterial.createElement(
    tag,
    Object.keys(props).filter((key) => !ignored.includes(key)).reduce((result, key) => ({
      ...result,
      [key]: props[key]
    }), {}),
    children
  );
  const Button = ({
    children, onClick, startIcon, className, disabled, type
  }) => ReactForMaterial.createElement(
    'button', {
      type: type || 'button', onClick, className, disabled
    }, startIcon, children
  );
  const CardActionArea = ({
    children, onClick, className, 'aria-label': ariaLabel
  }) => ReactForMaterial.createElement(
    'button', {
      type: 'button', onClick, className, 'aria-label': ariaLabel
    }, children
  );
  const MenuItem = ({ children, value, disabled }) => ReactForMaterial.createElement(
    'option', { value, disabled }, children
  );
  const TextField = ({
    children, label, value, onChange, select, inputProps
  }) => (
    select
      ? ReactForMaterial.createElement(
        'label', null,
        label,
        ReactForMaterial.createElement('select', { value, onChange, ...inputProps }, children)
      )
      : ReactForMaterial.createElement('label', null, label, ReactForMaterial.createElement('input', { value, onChange }))
  );
  const Dialog = ({ children, open }) => (open ? ReactForMaterial.createElement('div', { role: 'dialog' }, children) : null);
  const FormControlLabel = ({ children, label, control }) => ReactForMaterial.createElement('label', null, control, label, children);
  const Radio = () => ReactForMaterial.createElement('input', { type: 'radio' });
  const RadioGroup = ({ children }) => ReactForMaterial.createElement('div', null, children);
  return {
    Box: element('div', ['px', 'mb', 'mt']),
    Button,
    Card: element('section'),
    CardActionArea,
    CardContent: element('div'),
    Dialog,
    DialogActions: element('div'),
    DialogContent: element('div'),
    DialogTitle: element('h2'),
    Divider: element('hr'),
    FormControl: element('div', ['component', 'fullWidth']),
    FormControlLabel,
    Grid: element('div', ['container', 'item', 'xs', 'sm', 'lg', 'spacing']),
    MenuItem,
    Radio,
    RadioGroup,
    TextField,
    Typography: element('div', ['variant', 'color', 'display', 'gutterBottom']),
    makeStyles: () => () => new Proxy({}, { get: (_, key) => String(key) })
  };
});
jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  return { Alert: ({ children, className }) => ReactForLab.createElement('div', { role: 'alert', className }, children) };
});
jest.mock('@material-ui/icons/Add', () => () => null);
jest.mock('@material-ui/icons/EventOutlined', () => () => null);

describe('InspectionRoundsView', () => {
  let container;
  const onSelectRound = jest.fn();

  async function renderView({ canWrite = true } = {}) {
    listRounds.mockResolvedValue(backendRounds());
    useInspectionSession.mockReturnValue({ csrfToken: 'a'.repeat(64), canWrite });
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(<InspectionRoundsView onSelectRound={onSelectRound} />, container);
      await Promise.resolve();
    });
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('shows the maintenance header, year/status filters, and grouped year cards', async () => {
    await renderView();
    expect(container.textContent).toContain('VEHICLE INSPECTION / INSPECTION CYCLES');
    expect(container.textContent).toContain('รอบการตรวจ');
    expect(container.textContent).toContain('ปี');
    expect(container.textContent).toContain('กำลังตรวจเช็ค');
    expect(container.textContent).toContain('ปิดรอบการตรวจแล้ว');
    expect(container.textContent).not.toContain('โรงงาน');
    expect(container.textContent).toContain('ล้างตัวกรอง');
    expect(container.textContent).toContain('ทั้งหมด');
    expect(container.querySelectorAll('select')).toHaveLength(3);
  });

  it('filters displayed rounds by round and status and supports all years', async () => {
    await renderView();
    const selects = container.querySelectorAll('select');
    act(() => Simulate.change(selects[1], { target: { value: '1' } }));
    expect(container.querySelectorAll('[data-color="success"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-color="secondary"]')).toHaveLength(0);

    act(() => Simulate.change(selects[1], { target: { value: 'ALL' } }));
    act(() => Simulate.change(selects[2], { target: { value: 'closed' } }));
    expect(container.textContent).toContain('ปิดรอบการตรวจแล้ว');
    expect(container.querySelectorAll('[data-color="success"]')).toHaveLength(0);

    act(() => Simulate.change(selects[0], { target: { value: 'ALL' } }));
    act(() => Simulate.change(selects[2], { target: { value: 'pending_correction' } }));
    expect(container.textContent).toContain('รอการแก้ไข');
    expect(container.textContent).toContain('ปี');
  });

  it('resets year, round and status filters to show every round', async () => {
    await renderView();
    const selects = container.querySelectorAll('select');
    act(() => Simulate.change(selects[0], { target: { value: 'ALL' } }));
    act(() => Simulate.change(selects[1], { target: { value: '4' } }));
    act(() => Simulate.change(selects[2], { target: { value: 'pending_correction' } }));
    expect(container.querySelectorAll('[data-color="success"]')).toHaveLength(0);

    const resetButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ล้างตัวกรอง'));
    act(() => Simulate.click(resetButton));

    expect(selects[0].value).toBe('ALL');
    expect(selects[1].value).toBe('ALL');
    expect(selects[2].value).toBe('ALL');
    expect(container.querySelectorAll('[data-color="success"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-color="secondary"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-color="warning"]')).toHaveLength(1);
  });

  it('opens the selected round from its explicit action button', async () => {
    await renderView();
    const enterButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เข้าสู่รอบการตรวจ'));
    act(() => Simulate.click(enterButton));
    expect(onSelectRound).toHaveBeenCalledTimes(1);
    expect(onSelectRound.mock.calls[0][0]).toMatchObject({ roundNumber: 1, status: 'open' });
  });

  it('uses the Driver Registry expiry badge color families for round statuses', async () => {
    await renderView();
    act(() => Simulate.change(container.querySelectorAll('select')[0], {
      target: { value: 'ALL' }
    }));
    const successBadge = container.querySelector('[data-color="success"]');
    const warningBadge = container.querySelector('[data-color="warning"]');
    const neutralBadge = container.querySelector('[data-color="secondary"]');

    expect(successBadge.style.backgroundColor).toBe('rgba(76, 175, 80, 0.16)');
    expect(successBadge.style.color).toBe('rgb(46, 125, 50)');
    expect(warningBadge.style.backgroundColor).toBe('rgba(251, 146, 60, 0.2)');
    expect(warningBadge.style.color).toBe('rgb(194, 65, 12)');
    expect(neutralBadge.style.backgroundImage).toBe('none');
    expect(neutralBadge.style.backgroundColor).toBe('rgba(148, 163, 184, 0.18)');
  });

  it('does not render a duplicate month line already present in the round title', async () => {
    await renderView();
    expect(container.textContent).toContain('รอบการตรวจรถครั้งที่ 1 เดือนธันวาคม');
    expect(container.querySelector('.roundMeta')).toBeNull();
  });

  it('hides create and close actions from read-only users', async () => {
    await renderView({ canWrite: false });
    expect(container.textContent).not.toContain('สร้างรอบการตรวจ');
    expect(Array.from(container.querySelectorAll('button')).some((button) => button.textContent === 'ปิดรอบการตรวจ')).toBe(false);
  });

  it('closes an open round after confirmation and reloads the list', async () => {
    await renderView();
    closeRound.mockResolvedValue(null);
    const closeButton = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'ปิดรอบการตรวจ');
    act(() => Simulate.click(closeButton));
    const confirm = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'ยืนยัน');
    await act(async () => { Simulate.click(confirm); await Promise.resolve(); });
    expect(closeRound).toHaveBeenCalledWith(1, 'a'.repeat(64));
    expect(listRounds).toHaveBeenCalledTimes(2);
  });

  it('shows an error when rounds cannot be loaded', async () => {
    container = document.createElement('div');
    listRounds.mockRejectedValue(new Error('down'));
    useInspectionSession.mockReturnValue({ csrfToken: null, canWrite: false });
    await act(async () => {
      ReactDOM.render(<InspectionRoundsView onSelectRound={onSelectRound} />, container);
      await Promise.resolve();
    });
    expect(container.textContent).toContain('โหลดรอบการตรวจไม่สำเร็จ');
  });
});
