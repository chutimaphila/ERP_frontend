/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import PersonOutlineIcon from '@material-ui/icons/PersonOutline';
import FormStepDialog from './FormStepDialog';

describe('FormStepDialog', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function render(missing, editing = false) {
    const onSubmit = jest.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <FormStepDialog
          title="ลงทะเบียน"
          icon={PersonOutlineIcon}
          steps={[
            { label: 'ขั้นหนึ่ง', icon: PersonOutlineIcon, content: <input id="first" /> },
            { label: 'ขั้นสอง', icon: PersonOutlineIcon, content: <input id="second" /> }
          ]}
          editing={editing}
          missing={missing}
          submitLabel="บันทึก"
          onClose={jest.fn()}
          onSubmit={onSubmit}
        />,
        container
      );
    });
    return onSubmit;
  }
  const button = (label) => Array.from(document.querySelectorAll('button'))
    .find((item) => item.textContent === label);
  const visibleStep = () => document.querySelector('[data-step]:not([hidden])').getAttribute('data-step');

  it('keeps a new record on the current step until its required fields are filled', () => {
    let empty = ['ชื่อ'];
    const onSubmit = render(() => empty);
    act(() => { Simulate.click(button('ถัดไป')); });
    expect(visibleStep()).toBe('0');
    expect(document.body.textContent).toContain('กรุณากรอก ชื่อ');
    empty = [];
    act(() => { Simulate.click(button('ถัดไป')); });
    expect(visibleStep()).toBe('1');
    // Every step stays mounted, so values typed earlier are kept.
    expect(document.getElementById('first')).not.toBeNull();
    act(() => { Simulate.submit(document.querySelector('form')); });
    expect(onSubmit).toHaveBeenCalled();
  });

  it('lets an edit save from any step but jumps back to a step that is still incomplete', () => {
    const onSubmit = render((index) => (index === 0 ? ['ชื่อ'] : []), true);
    act(() => { Simulate.click(button('ขั้นสอง')); });
    expect(visibleStep()).toBe('1');
    act(() => { Simulate.submit(document.querySelector('form')); });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(visibleStep()).toBe('0');
  });
});
