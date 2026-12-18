/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { getVehicleByPlate } from 'src/services/vehicleInspectionService';
import { createInspection } from 'src/services/vehicleInspectionRecordService';
import InspectionWorkflowView from './InspectionWorkflowView';
import { clearMockInspectionDataForTests } from './mockInspectionService';

jest.mock('src/services/vehicleInspectionService', () => ({
  getVehicleByPlate: jest.fn()
}));
jest.mock('src/services/vehicleInspectionRecordService', () => ({
  ...jest.requireActual('src/services/vehicleInspectionRecordService'),
  createInspection: jest.fn()
}));
jest.mock('./useInspectionSession', () => () => ({ csrfToken: 'a'.repeat(64), canWrite: true }));
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children, title, ...props }) => ReactForPage.createElement('main', {
    ...props,
    'data-page-title': title
  }, children);
});
jest.mock('./VehicleSearchStep', () => {
  const ReactForSearch = jest.requireActual('react');
  const searchResult = {
    vehicleId: 'synthetic-id',
    registrationPlate: 'SYN-001',
    vehicleType: 'BUS',
    customerShortName: 'SYN'
  };
  return ({ onSelectVehicle }) => ReactForSearch.createElement(
    'button',
    { type: 'button', onClick: () => onSelectVehicle(searchResult) },
    'Select synthetic vehicle'
  );
});
jest.mock('./VehicleInformationStep', () => {
  const ReactForInformation = jest.requireActual('react');
  const VehicleInformationStepMock = ({
    vehicle,
    inspectionFormType,
    mileage,
    onMileageChange,
    onFormTypeChange,
    onBack,
    onStart
  }) => ReactForInformation.createElement(
    'section',
    {
      'data-testid': 'vehicle-form',
      'data-vehicle-id': vehicle.vehicleId,
      'data-form-type': inspectionFormType,
      'data-mileage': mileage
    },
    ReactForInformation.createElement('button', {
      type: 'button',
      onClick: () => onMileageChange('123')
    }, 'Set mileage'),
    ReactForInformation.createElement('button', {
      type: 'button',
      onClick: () => onFormTypeChange('VAN')
    }, 'Change inspection type'),
    ReactForInformation.createElement('button', { type: 'button', onClick: onBack }, 'Back to search'),
    ReactForInformation.createElement('button', { type: 'button', onClick: onStart }, 'Start inspection')
  );
  VehicleInformationStepMock.propTypes = {
    vehicle: jest.requireActual('prop-types').object,
    inspectionFormType: jest.requireActual('prop-types').string,
    mileage: jest.requireActual('prop-types').string,
    onMileageChange: jest.requireActual('prop-types').func,
    onFormTypeChange: jest.requireActual('prop-types').func,
    onBack: jest.requireActual('prop-types').func,
    onStart: jest.requireActual('prop-types').func
  };
  return {
    __esModule: true,
    default: VehicleInformationStepMock,
    mapVehicleTypeToFormType: (vehicleType) => {
      if (vehicleType === 'BUS') return 'BUS';
      return '';
    }
  };
});
jest.mock('./InspectionChecklistStep', () => {
  const ReactForChecklist = jest.requireActual('react');
  return ({
    onContinue, onCancel, onBack, onSetResult, results
  }) => {
    const answered = Object.values(results).filter((answer) => answer.result).length;
    return ReactForChecklist.createElement(
      'section', { 'data-testid': 'inspection-checklist-step', 'data-answered': answered },
      ReactForChecklist.createElement('button', { type: 'button', onClick: onBack }, 'Back to vehicle'),
      ReactForChecklist.createElement('button', { type: 'button', onClick: onCancel }, 'Cancel checklist'),
      ReactForChecklist.createElement('button', {
        type: 'button', onClick: () => onSetResult(1, 'PASS', true)
      }, 'Set one pass'),
      ReactForChecklist.createElement('button', {
        type: 'button',
        onClick: () => Array.from({ length: 32 }, (_, index) => (
          onSetResult(index + 1, 'PASS', true)
        ))
      }, 'Set all passed'),
      ReactForChecklist.createElement('button', { type: 'button', onClick: onContinue }, 'Continue checklist')
    );
  };
});
jest.mock('./InspectionSummaryStep', () => {
  const ReactForSummary = jest.requireActual('react');
  return ({
    onBack, onCancel, onSubmit
  }) => ReactForSummary.createElement(
    'section', { 'data-testid': 'inspection-summary-step' },
    ReactForSummary.createElement('button', { type: 'button', onClick: onBack }, 'Back to checklist'),
    ReactForSummary.createElement('button', { type: 'button', onClick: onCancel }, 'Cancel summary'),
    ReactForSummary.createElement('button', { type: 'button', onClick: onSubmit }, 'Submit summary')
  );
});
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag, ignoredProps = []) => ({ children, ...props }) => {
    const forwarded = Object.keys(props)
      .filter((key) => !ignoredProps.includes(key))
      .reduce((result, key) => ({ ...result, [key]: props[key] }), {});
    return ReactForMaterial.createElement(tag, forwarded, children);
  };
  const Button = ({ children, onClick, disabled }) => ReactForMaterial.createElement(
    'button', { type: 'button', onClick, disabled }, children
  );
  const Dialog = ({ children, open, onClose }) => (open
    ? ReactForMaterial.createElement('div', { role: 'dialog' }, children,
      ReactForMaterial.createElement('button', { type: 'button', onClick: onClose }, 'Cancel dialog'))
    : null);
  return {
    Box: element('div', [
      'px', 'display', 'alignItems', 'justifyContent', 'flexWrap', 'gridGap', 'minWidth'
    ]),
    Button,
    Card: element('section'),
    CardContent: element('div'),
    Dialog,
    DialogActions: element('div'),
    DialogContent: element('div'),
    DialogTitle: element('h2'),
    Step: element('div'),
    StepLabel: element('span'),
    Stepper: element('div', ['activeStep', 'orientation']),
    Typography: element('div', ['variant', 'color', 'gutterBottom']),
    makeStyles: () => () => ({
      root: 'root',
      context: 'context',
      stepper: 'stepper',
      actions: 'actions',
      action: 'action',
      placeholder: 'placeholder'
    }),
    useMediaQuery: () => false,
    useTheme: () => ({ breakpoints: { down: () => 'xs' } })
  };
});
jest.mock('@material-ui/icons/ArrowBack', () => () => null);
jest.mock('@material-ui/icons/Check', () => () => null);
jest.mock('@material-ui/lab/Alert', () => {
  const ReactForAlert = jest.requireActual('react');
  return ({ children }) => ReactForAlert.createElement('div', null, children);
});

describe('Inspection workflow UI', () => {
  let container;
  let onBackToRounds;
  const selectedRound = {
    id: 1,
    year: 2026,
    roundNumber: 1,
    title: 'Synthetic inspection round',
    remarks: ''
  };
  const vehicle = {
    vehicleId: 'synthetic-id',
    registrationPlate: 'SYN-001',
    vehicleType: 'BUS',
    driverName: null,
    customerFactory: null,
    customerShortName: null,
    drivingLicenseType: null
  };

  function renderWorkflow() {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <InspectionWorkflowView initialRound={selectedRound} onBackToRounds={onBackToRounds} />,
        container
      );
    });
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    clearMockInspectionDataForTests();
    jest.clearAllMocks();
  });

  it('keeps round context through search, information, checklist and summary steps', async () => {
    onBackToRounds = jest.fn();
    getVehicleByPlate.mockResolvedValue(vehicle);
    renderWorkflow();

    expect(container.textContent).toContain('Synthetic inspection round');
    expect(container.textContent).toContain('เลือกรถ');
    expect(container.textContent).toContain('ข้อมูล');
    expect(container.textContent).toContain('ตรวจเช็ค');
    expect(container.textContent).toContain('สรุป');
    expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(4);
    expect(container.querySelectorAll('[data-testid="inspection-step-marker"]')).toHaveLength(4);
    expect(container.textContent).toContain('เลือก');

    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Select synthetic vehicle'));
      await Promise.resolve();
    });

    expect(getVehicleByPlate).toHaveBeenCalledWith('SYN-001');
    expect(container.querySelector('[data-testid="vehicle-form"]')
      .getAttribute('data-form-type')).toBe('BUS');

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    expect(container.querySelector('[data-testid="vehicle-form"]')).not.toBeNull();

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set mileage')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    expect(container.querySelector('[data-testid="inspection-checklist-step"]')).not.toBeNull();

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Continue checklist')));
    expect(container.querySelector('[data-testid="inspection-summary-step"]')).not.toBeNull();
  });

  it('retains form values when navigating backward and asks before discarding them', async () => {
    onBackToRounds = jest.fn();
    getVehicleByPlate.mockResolvedValue(vehicle);
    renderWorkflow();
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Select synthetic vehicle'));
      await Promise.resolve();
    });
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set mileage')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Back to vehicle')));

    expect(container.querySelector('[data-testid="vehicle-form"]')
      .getAttribute('data-mileage')).toBe('123');

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Back to search')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'กลับไปรอบตรวจ')));
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(onBackToRounds).not.toHaveBeenCalled();

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ละทิ้งและดำเนินการต่อ')));
    expect(onBackToRounds).toHaveBeenCalledTimes(1);
  });

  it('autosaves and resumes an in-memory draft with checklist progress intact', async () => {
    onBackToRounds = jest.fn();
    getVehicleByPlate.mockResolvedValue(vehicle);
    renderWorkflow();
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Select synthetic vehicle'));
      await Promise.resolve();
    });
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set mileage')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set one pass')));

    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Back to vehicle')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Back to search')));
    expect(container.textContent).toContain('แบบร่างในรอบนี้');
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'ทำต่อ'));
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="inspection-checklist-step"]')
      .getAttribute('data-answered')).toBe('1');
  });

  it('cancels after confirming: the draft is deleted and the search step is back', async () => {
    onBackToRounds = jest.fn();
    getVehicleByPlate.mockResolvedValue(vehicle);
    renderWorkflow();
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Select synthetic vehicle'));
      await Promise.resolve();
    });
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set mileage')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set one pass')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Cancel checklist')));
    expect(container.textContent).toContain('ถ้ายกเลิก ประวัติการตรวจรถคันนี้จะถูกลบออก');
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ยืนยัน')));
    expect(container.textContent).toContain('Select synthetic vehicle');
    expect(container.textContent).not.toContain('แบบร่างในรอบนี้');
    expect(onBackToRounds).not.toHaveBeenCalled();
  });

  it('submits a completed inspection to the backend with the round, vehicle and 32 results', async () => {
    onBackToRounds = jest.fn();
    getVehicleByPlate.mockResolvedValue(vehicle);
    renderWorkflow();
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Select synthetic vehicle'));
      await Promise.resolve();
    });
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set mileage')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Start inspection')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Set all passed')));
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Continue checklist')));
    createInspection.mockResolvedValue({ id: 77, status: 'PASSED' });
    await act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'Submit summary'));
      await Promise.resolve();
    });
    expect(createInspection).toHaveBeenCalledTimes(1);
    const [body, csrfToken] = createInspection.mock.calls[0];
    expect(csrfToken).toBe('a'.repeat(64));
    expect(body).toMatchObject({
      roundId: selectedRound.id, vehicleId: vehicle.vehicleId, parentId: null, formType: 'BUS', reinspectionDate: null
    });
    expect(body.items).toHaveLength(32);
    expect(body.items.every((item) => item.result === 'PASS')).toBe(true);
    expect(body).not.toHaveProperty('status');
  });
});
