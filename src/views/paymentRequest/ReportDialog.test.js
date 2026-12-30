/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { getPaymentReport } from 'src/services/paymentRequestService';
import ReportDialog from './ReportDialog';

jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
jest.mock('src/components/DocumentScanner/DocumentScannerDialog', () => () => null);
jest.mock('src/components/HandwrittenSignatureDialog', () => () => null);
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'), getPaymentReport: jest.fn()
}));

const signature = { image: 'data:image/png;base64,AAAA', width: 1, height: 1 };
const signer = (extra) => ({
  part: 'accountant', isSelf: true, name: 'ผู้จ่าย สมมติ', position: null, requests: 1, signature, ...extra
});

describe('ReportDialog', () => {
  let container;
  const settle = (work) => act(async () => { await work(); });
  const button = (text) => Array.from(document.querySelectorAll('button'))
    .find(({ textContent }) => textContent === text);

  beforeEach(() => {
    container = document.body.appendChild(document.createElement('div'));
    getPaymentReport.mockImplementation(async (period) => ({
      period,
      total: '10.00',
      rows: [{
        requestNo: 'PR-2026-0001',
        pvNo: 'PV-1',
        title: 'x',
        amount: '10.00',
        payMethod: 'cash',
        paidAt: '2026-12-28 10:00:00'
      }],
      signers: [signer(), signer({
        part: 'approver', isSelf: false, name: 'ผู้อนุมัติ สมมติ', signature: null
      })]
    }));
  });
  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('loads the day, then the month, and lets a person change only their own box', async () => {
    await settle(() => { ReactDOM.render(<ReportDialog onClose={() => {}} />, container); });
    expect(getPaymentReport.mock.calls[0][0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const page = () => document.querySelector('iframe').srcdoc
      || document.querySelector('iframe').getAttribute('srcdoc');
    expect(page().split(signature.image)).toHaveLength(2);
    expect(page()).toContain('ผู้อนุมัติ สมมติ');
    expect(document.body.textContent).not.toContain('ผู้อนุมัติ สมมติ');
    const draw = Array.from(document.querySelectorAll('button'))
      .filter(({ textContent }) => textContent === 'เซ็นด้วยมือ');
    expect(draw).toHaveLength(1);
    await settle(() => Simulate.click(button('นำลายเซ็นออก')));
    expect(page().split(signature.image)).toHaveLength(1);
    await settle(() => Simulate.click(button('ใช้ลายเซ็นที่บันทึกไว้')));
    expect(page().split(signature.image)).toHaveLength(2);
    await settle(() => Simulate.click(button('รายเดือน')));
    expect(getPaymentReport).toHaveBeenLastCalledWith(expect.stringMatching(/^\d{4}-\d{2}$/));
    expect(page()).toContain('รายเดือน');
  });

  it('offers no box to someone who neither paid nor approved', async () => {
    getPaymentReport.mockResolvedValue({
      ...await getPaymentReport('2026-12-28'),
      signers: [signer({ isSelf: false, signature: null })]
    });
    await settle(() => { ReactDOM.render(<ReportDialog onClose={() => {}} />, container); });
    expect(document.body.textContent).toContain('จึงไม่มีช่องให้เซ็น');
    expect(button('เซ็นด้วยมือ')).toBeUndefined();
  });

  it('says so when nothing was paid', async () => {
    getPaymentReport.mockResolvedValue({
      period: '2026-12-28', total: '0.00', rows: [], signers: []
    });
    await settle(() => { ReactDOM.render(<ReportDialog onClose={() => {}} />, container); });
    expect(document.body.textContent).toContain('ไม่มีรายการที่จ่ายในวันนี้');
    expect(button('พิมพ์ / บันทึก PDF').disabled).toBe(true);
  });
});
