/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import ChecklistItem, { ChecklistGroup } from './ChecklistItem';


jest.mock('./ImageAttachments', () => () => null);

describe('checklist item interactions', () => {
  let container;
  const item = { id: 1, label: 'Synthetic fixed checklist item', criteria: 'Synthetic criteria' };
  const emptyAnswer = {
    result: null, problemType: '', description: '', attachments: []
  };

  function renderItem(answer = emptyAnswer) {
    container = document.createElement('div');
    const onSetResult = jest.fn();
    act(() => {
      ReactDOM.render(
        <ChecklistItem
          item={item}
          answer={answer}
          showValidationErrors={false}
          onSetResult={onSetResult}
          onUpdateFailure={jest.fn()}
          onAddAttachments={jest.fn()}
          onRemoveAttachment={jest.fn()}
          processing={false}
        />,
        container
      );
    });
    return onSetResult;
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    container = null;
  });

  it('starts unanswered and offers one Pass and Fail action', () => {
    renderItem();
    expect(container.textContent).toContain('Synthetic fixed checklist item');
    expect(container.textContent).toContain('ผ่าน');
    expect(container.textContent).toContain('ไม่ผ่าน');
    expect(container.textContent).not.toContain('รายละเอียดข้อที่ไม่ผ่าน');
  });

  it('selects PASS and shows defect inputs only after FAIL', () => {
    const onSetResult = renderItem();
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ไม่ผ่าน')));
    expect(onSetResult).toHaveBeenCalledWith(1, 'FAIL', false);

    act(() => {
      ReactDOM.render(
        <ChecklistItem
          item={item}
          answer={{ ...emptyAnswer, result: 'FAIL' }}
          showValidationErrors
          onSetResult={onSetResult}
          onUpdateFailure={jest.fn()}
          onAddAttachments={jest.fn()}
          onRemoveAttachment={jest.fn()}
          processing={false}
        />,
        container
      );
    });
    expect(container.textContent).not.toContain('ประเภทปัญหา');
    expect(container.textContent).toContain('หมายเหตุ');
  });

  it('offers an optional note on PASS only for pass-remark items', () => {
    renderItem({ ...emptyAnswer, result: 'PASS' });
    expect(container.querySelector('textarea')).toBeNull();
    ReactDOM.unmountComponentAtNode(container);
    act(() => {
      ReactDOM.render(
        <ChecklistItem
          item={{ ...item, passRemark: true }}
          answer={{ ...emptyAnswer, result: 'PASS' }}
          showValidationErrors={false}
          onSetResult={jest.fn()}
          onUpdateFailure={jest.fn()}
          processing={false}
        />,
        container
      );
    });
    expect(container.textContent).toContain('หมายเหตุ (ไม่บังคับ)');
  });

  it('confirms clearing existing failed details before changing to PASS', () => {
    const onSetResult = renderItem({
      ...emptyAnswer, result: 'FAIL', description: 'Synthetic detail'
    });
    act(() => Simulate.click(Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ผ่าน')));
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(onSetResult).not.toHaveBeenCalled();
    act(() => Simulate.click(Array.from(document.body.querySelectorAll('button'))
      .find((button) => button.textContent === 'เปลี่ยนเป็นผ่านและล้างข้อมูล')));
    expect(onSetResult).toHaveBeenCalledWith(1, 'PASS', true);
  });

  it('keeps the supplied answer state when its group is collapsed', () => {
    const results = { 1: { ...emptyAnswer, result: 'PASS' } };
    const group = { id: 'synthetic', title: 'Synthetic group', items: [item] };
    const onSetResult = jest.fn();
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <ChecklistGroup
          group={group}
          results={results}
          expanded={false}
          onToggle={jest.fn()}
          showValidationErrors={false}
          onSetResult={onSetResult}
          onUpdateFailure={jest.fn()}
          onAddAttachments={jest.fn()}
          onRemoveAttachment={jest.fn()}
          processingKeys={new Set()}
          attachmentErrors={{}}
        />,
        container
      );
    });
    expect(container.textContent).toContain('Synthetic group');
    expect(container.textContent).toContain('1/1');
    expect(container.textContent).not.toContain('แก้ไข');
    expect(results[1].result).toBe('PASS');
  });

  it('shows how many items need fixing in the group header', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <ChecklistGroup
          group={{ id: 'synthetic', title: 'Synthetic group', items: [item] }}
          results={{ 1: { ...emptyAnswer, result: 'FAIL', description: 'Synthetic detail' } }}
          expanded={false}
          onToggle={jest.fn()}
          showValidationErrors={false}
          onSetResult={jest.fn()}
          onUpdateFailure={jest.fn()}
          processingKeys={new Set()}
          attachmentErrors={{}}
        />,
        container
      );
    });
    expect(container.textContent).toContain('แก้ไข 1 ข้อ');
    expect(container.querySelector('[aria-label="ตรวจครบแล้ว"]')).not.toBeNull();
  });
});
