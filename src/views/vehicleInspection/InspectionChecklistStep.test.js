/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import InspectionChecklistStep from './InspectionChecklistStep';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';

jest.mock('./ImageAttachments', () => () => null);

describe('InspectionChecklistStep presentation', () => {
  let container;

  afterEach(() => {
    if (container) {
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
    }
    container = null;
  });

  it('shows only the key vehicle context and lists what is missing when summary is tapped too early', () => {
    const results = INSPECTION_CHECKLIST_ITEMS.reduce((allResults, item) => ({
      ...allResults,
      [item.id]: {
        result: null,
        problemType: '',
        description: '',
        attachments: []
      }
    }), {});
    container = document.createElement('div');
    // attached so React 16 (document-level listeners) receives the click
    document.body.appendChild(container);

    act(() => {
      ReactDOM.render(
        <InspectionChecklistStep
          round={{ title: 'รอบตรวจตัวอย่าง' }}
          vehicle={{
            registrationPlate: '30-1234',
            vehicleType: 'VAN',
            customerShortName: 'ABC',
            customerFactory: 'ชื่อเต็มที่ไม่ควรแสดง'
          }}
          inspectionFormType="BUS"
          mileage="1234"
          startDate="2026-12-03"
          results={results}
          additions={[]}
          processingCount={0}
          processingKeys={new Set()}
          attachmentErrors={{}}
          showValidationErrors={false}
          onBack={jest.fn()}
          onSetResult={jest.fn()}
          onUpdateFailure={jest.fn()}
          onAddAttachments={jest.fn()}
          onRemoveAttachment={jest.fn()}
          onAddAddition={jest.fn()}
          onUpdateAddition={jest.fn()}
          onRemoveAddition={jest.fn()}
          onCancel={jest.fn()}
          onContinue={jest.fn()}
        />,
        container
      );
    });

    expect(container.textContent).toContain('30-1234');
    expect(container.querySelector('[data-testid="inspection-vehicle-summary"]').textContent)
      .toBe('30-1234 · BUS · ABC');
    expect(container.textContent).toContain('ABC');
    expect(container.textContent).not.toContain('ชื่อเต็มที่ไม่ควรแสดง');
    expect(container.textContent).not.toContain('1234 กม.');
    const summaryButton = Array.from(container.querySelectorAll('button')).slice(-1)[0];
    expect(summaryButton.disabled).toBe(false);
    act(() => { summaryButton.click(); });
    expect(container.textContent).toContain('ยังสรุปผลไม่ได้');
    expect(container.textContent).toContain('ยังไม่ได้เลือกผลตรวจ 32 ข้อ');
    expect(container.querySelectorAll('svg.MuiSvgIcon-root').length).toBeGreaterThan(0);
  });
});
