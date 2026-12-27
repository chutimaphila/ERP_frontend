/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  actOnPaymentRequest, listPaymentRequests, paymentRequestErrorMessage, uploadPaymentRequestFile
} from './paymentRequestService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn(), post: jest.fn() };
  return () => client;
});
jest.mock('src/config', () => ({ AUTH_CSRF_HEADER: 'X-CSRF-Token' }));

const mockClient = createSafetyApiClient();
const CSRF = 'a'.repeat(64);

describe('paymentRequestService', () => {
  beforeEach(() => {
    mockClient.get.mockReset();
    mockClient.post.mockReset();
  });

  it('returns the data and refuses an unknown envelope', async () => {
    mockClient.get.mockResolvedValueOnce({ data: { status: 'success', data: { requests: [] } } });
    await expect(listPaymentRequests()).resolves.toEqual({ requests: [] });
    mockClient.get.mockResolvedValueOnce({ data: '<html>' });
    await expect(listPaymentRequests()).rejects.toThrow('invalid response');
  });

  it('never posts without a CSRF token', async () => {
    await expect(actOnPaymentRequest({ id: 1 }, null)).rejects.toMatchObject({ code: 'AUTHENTICATION_REQUIRED' });
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('uploads multipart without fixing the content type', async () => {
    mockClient.post.mockResolvedValue({ data: { status: 'success', data: { id: 5 } } });
    await uploadPaymentRequestFile(3, new File(['x'], 'ใบเสร็จ.pdf', { type: 'application/pdf' }), CSRF);
    const [path, form, options] = mockClient.post.mock.calls[0];
    expect(path).toBe('/api/payment-request/files/upload');
    expect(form.get('requestId')).toBe('3');
    expect(form.get('file').name).toBe('ใบเสร็จ.pdf');
    expect(options.headers).toEqual({ 'X-CSRF-Token': CSRF });
  });

  it('keeps the backend code for the Thai message', async () => {
    mockClient.post.mockRejectedValue({ response: { data: { message: 'x', data: { code: 'CONFLICT' } } } });
    const error = await actOnPaymentRequest({ id: 1 }, CSRF).catch((caught) => caught);
    expect(paymentRequestErrorMessage(error)).toContain('สถานะของใบเบิกเงินนี้เปลี่ยนไปแล้ว');
    expect(paymentRequestErrorMessage(new Error('x'))).toContain('ไม่พร้อมใช้งาน');
  });
});
