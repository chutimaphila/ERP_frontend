/* global describe, expect, it, jest */
import { exportSingleDriverPdf } from './exportDriverPdf';

describe('approved Driver Detail PDF content', () => {
  it('includes customer, multiple vehicles and UDATE while escaping dynamic HTML', () => {
    const write = jest.fn();
    const printWindow = {
      document: {
        open: jest.fn(),
        write,
        close: jest.fn()
      }
    };
    const open = jest.spyOn(window, 'open').mockReturnValue(printWindow);
    const driver = {
      CODE: 'INTERNAL_PRIVATE_CODE',
      EMPLOYEE_CODE: '000123',
      FULL_NAME: '<img src=x onerror=alert(1)>',
      EMPLOYEE_TYPE: 'M',
      POSIT: 'Driver',
      CUSTOMER_FULL_NAME: 'Example & Company',
      CUSTOMER_SHORT_NAME: 'EXAMPLE',
      M_CUSTOMER: 'C001',
      DRIVER_LC_NO: '00001234',
      DRIVER_LC_TYPE: 'Type 2',
      DRIVER_LC_EXP: '2099-12-31',
      HEALTHCHECKUP_DATE: '2026-11-20',
      UDATE: '2026-11-21',
      vehicles: [
        {
          VH_CODE: 'VH001', VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi', VH_TYPE: 'Truck'
        },
        {
          VH_CODE: 'VH002', VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong', VH_TYPE: 'Van'
        }
      ],
      TEL: 'PROHIBITED_PHONE',
      HEALTHCHECKUP_NAME: 'PROHIBITED_DOCUMENT'
    };

    exportSingleDriverPdf(driver);
    const html = write.mock.calls[0][0];

    expect(html).toContain('Example &amp; Company');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('VH001');
    expect(html).toContain('VH002');
    expect(html).toContain('80-5678');
    expect(html).toContain('2026-11-21');
    expect(html).toContain('ผู้จัดทำ: แผนก Safety Control');
    expect(html).toContain('@page{size:A4;margin:0}');
    expect(html).toContain('<title>ข้อมูล พขร. - 000123</title>');
    expect(html).not.toContain('PROHIBITED_PHONE');
    expect(html).not.toContain('PROHIBITED_DOCUMENT');
    expect(html).not.toContain('INTERNAL_PRIVATE_CODE');

    open.mockRestore();
  });

  it('does not open a window for missing driver data', () => {
    const open = jest.spyOn(window, 'open');
    exportSingleDriverPdf(null);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });
});
