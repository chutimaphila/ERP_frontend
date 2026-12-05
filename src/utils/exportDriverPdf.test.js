/* global describe, expect, it */
import { buildDriverHistoryDocumentHtml } from './exportDriverPdf';

describe('driver history document preview', () => {
  it('builds the form with the driver photo and entered signature', () => {
    const driver = {
      EMPLOYEE_CODE: '000123',
      FULL_NAME: '<img src=x onerror=alert(1)>',
      POSIT: 'Driver',
      CUSTOMER_FULL_NAME: 'Example & Company',
      CUSTOMER_SHORT_NAME: 'EXAMPLE',
      REGISTOR: '2560-04-01',
      DRIVER_LC_NO: '00001234',
      DRIVER_LC_ISSUE_LOCA: 'Chonburi',
      IDENNO: '1234567890123',
      ADDRESS: '99 Main Road',
      DISTRICTS: 'Bang Rak',
      AMPHURES: 'Mueang',
      PROVINCES: 'Chonburi',
      ZIPCODE: '20000',
      vehicles: [{ VH_REGIS_PLATE: '70-1234' }],
      TEL: 'PROHIBITED_PHONE',
      IDCARD_EXP: 'PROHIBITED_ID_DATA'
    };
    const html = buildDriverHistoryDocumentHtml(driver, {
      photoUrl: 'blob:synthetic-photo',
      signatureDataUrl: 'data:image/png;base64,c2lnbmF0dXJl'
    });

    expect(html).toContain('<h1>แบบประวัติผู้ประจำรถ</h1>');
    expect(html).toContain('src="blob:synthetic-photo"');
    expect(html).toContain('src="data:image/png;base64,c2lnbmF0dXJl"');
    expect(html).toContain('Example &amp; Company / EXAMPLE');
    expect(html).toContain('70-1234');
    expect(html).toContain('00001234');
    expect(html).toContain('Chonburi');
    expect(html).toContain('1234567890123');
    expect(html).toContain('99 Main Road ต.Bang Rak อ.Mueang จ.Chonburi 20000');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('PROHIBITED_PHONE');
    expect(html).not.toContain('PROHIBITED_ID_DATA');
    expect(html).not.toContain('INTERNAL_PRIVATE_CODE');
  });

  it('returns no preview when the driver record is missing', () => {
    expect(buildDriverHistoryDocumentHtml(null)).toBe('');
  });
});
