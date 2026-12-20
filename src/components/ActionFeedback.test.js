/* global afterEach, describe, expect, it */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { ActionFeedbackProvider, describeSaveError, useActionFeedback } from './ActionFeedback';

describe('ActionFeedback', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('describes failures in Thai and keeps the 422 field detail', () => {
    expect(describeSaveError({ response: { status: 409, data: {} } })).toContain('ข้อมูลขัดแย้ง');
    expect(describeSaveError({ response: { status: 422, data: { message: 'Invalid date: BDATE' } } }))
      .toBe('ข้อมูลไม่ถูกต้อง (Invalid date: BDATE)');
    expect(describeSaveError({ response: { status: 403 } }, { 403: 'ห้าม' })).toBe('ห้าม');
    expect(describeSaveError(new Error('Network Error'))).toBe('Network Error');
  });

  it('resolves confirm with the user choice and shows the result in the center dialog', async () => {
    let api;
    function Probe() {
      api = useActionFeedback();
      return null;
    }
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(<ActionFeedbackProvider><Probe /></ActionFeedbackProvider>, container);
    });
    const click = (label) => act(() => {
      Simulate.click(Array.from(document.querySelectorAll('button')).find((b) => b.textContent === label));
    });
    let answer;
    act(() => { api.confirm({ title: 'ยืนยันการลบ' }).then((value) => { answer = value; }); });
    expect(document.body.textContent).toContain('ยืนยันการลบ');
    click('ยกเลิก');
    await act(() => Promise.resolve());
    expect(answer).toBe(false);
    act(() => { api.notify({ success: false, message: 'เลขซ้ำ' }); });
    expect(document.body.textContent).toContain('บันทึกไม่สำเร็จ');
    expect(document.body.textContent).toContain('เลขซ้ำ');
  });
});
