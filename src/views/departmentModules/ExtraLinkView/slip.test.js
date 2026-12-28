/* global describe, expect, it */
import { normalizeExtraVehicle } from 'src/services/extraLinkService';
import { accountText, phoneText, slipErrors } from './slip';

describe('ใบส่งบัญชี', () => {
  it('checks the account before it is sent', () => {
    const good = {
      bank: 'ออมสิน', accountNumber: '0201 2345 6789', accountName: 'อำนาจ', phone: ''
    };
    expect(slipErrors(good)).toEqual({});
    expect(Object.keys(slipErrors({
      bank: 'x', accountNumber: '123', accountName: ' ', phone: '12'
    }))).toEqual(['bank', 'accountNumber', 'accountName', 'phone']);
    expect(slipErrors({ ...good, accountNumber: '12345678ab' })).toHaveProperty('accountNumber');
  });

  it('writes numbers the way people read them', () => {
    expect(accountText('1234567890')).toBe('123-4-56789-0');
    expect(accountText('020123456789')).toBe('020123456789');
    expect(phoneText('0812345678')).toBe('081-234-5678');
    expect(phoneText('021234567')).toBe('021234567');
  });

  it('keeps only that a slip was made in the list, never the account', () => {
    const vehicle = normalizeExtraVehicle({
      busNo: 'A1',
      slip: {
        tripCount: 2, by: 'OP', at: null, accountNumber: '1234567890'
      }
    });
    expect(vehicle.slip).toEqual({ tripCount: 2, by: 'OP', at: null });
    expect(normalizeExtraVehicle({ busNo: 'A1' }).slip).toBeNull();
  });
});
