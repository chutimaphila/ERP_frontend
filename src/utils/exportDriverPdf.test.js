/* global describe, expect, it */
import { buildDriverHistoryDocumentHtml } from './exportDriverPdf';

describe('driver history document preview', () => {
  it('builds the form with the driver photo and entered signature', () => {
    const driver = {
      EMPLOYEE_CODE: 'EMPLOYEE_CODE_SECRET',
      FULL_NAME: '<img src=x onerror=alert(1)>',
      POSIT: 'Driver',
      CUSTOMER_FULL_NAME: 'Example & Company',
      CUSTOMER_SHORT_NAME: 'EXAMPLE',
      REGISTOR: '2560-04-01',
      RESIGN: '2568-03-10',
      DRIVER_LC_TYPE: 'ท.2',
      DRIVER_LC_NO: '00001234',
      DRIVER_LC_ISSUE_LOCA: 'Chonburi',
      IDENNO: '1234567890123',
      ADDRESS: '99 Main Road',
      DISTRICTS: 'Bang Rak',
      AMPHURES: 'Mueang',
      PROVINCES: 'Chonburi',
      ZIPCODE: '20000',
      vehicles: [
        { VH_CODE: 'VH001', VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi' },
        { VH_CODE: 'VH002', VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong' }
      ],
      TEL: 'PROHIBITED_PHONE',
      IDCARD_EXP: 'PROHIBITED_ID_DATA'
    };
    const html = buildDriverHistoryDocumentHtml(driver, {
      photoUrl: 'blob:synthetic-photo',
      signatureDataUrl: 'data:image/png;base64,c2lnbmF0dXJl',
      signatureName: 'Example & <Reporter>'
    });

    expect(html).toContain('<h1>แบบประวัติผู้ประจำรถ</h1>');
    expect(html).toContain('src="blob:synthetic-photo"');
    expect(html).toContain('src="data:image/png;base64,c2lnbmF0dXJl"');
    expect(html).toContain('<span class="signature-name-line">Example &amp; &lt;Reporter&gt;</span>');
    expect(html).toContain('Example &amp; Company');
    expect(html).toContain('70-1234 Chonburi, 80-5678 Rayong');
    expect(html).toContain('VH001, VH002');
    expect(html).toContain('<span class="date-value"><strong class="filled">1</strong></span><span>เดือน</span>');
    expect(html).toContain('<span class="date-value month"><strong class="filled">เมษายน</strong></span>');
    expect(html).toContain('<span class="date-value year"><strong class="filled">2560</strong></span>');
    expect(html).toContain('<span class="checkbox-mark filled">(✓)</span> 2');
    expect(html).toContain('<span class="checkbox-mark filled">(✓)</span> ทุกประเภท');
    expect(html).toContain('10 มีนาคม พ.ศ. 2568');
    expect(html).toContain('class="resignation-value"><strong class="filled">10 มีนาคม พ.ศ. 2568</strong></span>');
    expect(html).toContain('<strong>คำเตือน</strong> ผู้ประกอบการขนส่ง');
    expect(html).toContain('00001234');
    expect(html).toContain('Chonburi');
    expect(html).toContain('1234567890123');
    expect(html).toContain('99 Main Road ต.Bang Rak อ.Mueang จ.Chonburi 20000');
    expect(html).not.toContain('onerror=alert(1)');
    expect(html).not.toContain('EMPLOYEE_CODE_SECRET');
    expect(html).toContain('บริษัท กุ้งพัฒนา ทรานสปอร์ต จำกัด และ บริษัท กุ้งพัฒนา โลจิสติกส์ จำกัด');
    expect(html).toContain('รถโดยสารไม่ประจำทาง');
    expect(html).toContain('ชบ 2/2564 และ ชบ 60/2566');
    expect(html).toContain('พนักงานขับรถรับ-ส่งพนักงาน');
    expect(html).toContain('grid-template-columns: max-content minmax(0,1fr) max-content 35mm');
    expect(html).toContain('<footer class="document-footer"><span><strong class="filled">Example &amp; Company</strong></span>');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('PROHIBITED_PHONE');
    expect(html).not.toContain('PROHIBITED_ID_DATA');
    expect(html).not.toContain('INTERNAL_PRIVATE_CODE');
  });

  it('returns no preview when the driver record is missing', () => {
    expect(buildDriverHistoryDocumentHtml(null)).toBe('');
  });

  it('does not invent license checkboxes or display invalid/missing values', () => {
    const html = buildDriverHistoryDocumentHtml({
      REGISTOR: '0000-00-00',
      RESIGN: null,
      DRIVER_LC_TYPE: 'unknown',
      ADDRESS: null,
      vehicles: []
    });

    expect(html).toContain('<span class="checkbox-mark">(&nbsp;)</span> 1');
    expect(html).toContain('<span class="checkbox-mark">(&nbsp;)</span> 2');
    expect(html).toContain('<span class="checkbox-mark">(&nbsp;)</span> 3');
    expect(html).toContain('<span class="checkbox-mark">(&nbsp;)</span> 4');
    expect(html).toContain('<span class="checkbox-mark">(&nbsp;)</span> ทุกประเภท');
    expect(html).toContain('<p class="resignation-line"><span>วันที่ เลิกจ้าง</span><span class="resignation-value">(ยังไม่ระบุ)</span></p>');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('Invalid Date');
    expect(html).not.toContain('0000');
  });

  it('renders a centered A4 portrait sheet with fit-to-width screen scaling and A4 print sizing', () => {
    const html = buildDriverHistoryDocumentHtml({ FULL_NAME: 'Example' }, { preview: true });
    expect(html).toContain('@page { size:A4 portrait; margin:0; }');
    expect(html).toContain('.preview-page-wrap { position:relative; width:793.7px; min-height:1122.52px; margin:0 auto; }');
    expect(html).toContain('width:210mm; min-height:297mm');
    expect(html).toContain('box-shadow:0 2px 12px rgba(16,24,40,.16)');
    expect(html).toContain('overflow:auto');
    expect(html).toContain('transform:scale(1)');
    expect(html).toContain('width:210mm; min-height:270mm; margin:0; transform:none');
    expect(html).toContain('.document-footer, .report-brand { break-inside:avoid;');
    expect(html).toContain('@media print');
    expect(html).toContain('font-size:10pt; font-weight:400; line-height:1.62');
    expect(html).toContain('.field-value { flex:1 1 0; min-width:0;');
    expect(html).toContain('<strong>ผู้ขับรถ</strong> ประเภท');
    expect(html).toContain('<strong>ผู้รายงาน</strong>');
    expect(html).toContain('line-height:1.45; font-weight:400; break-inside:avoid');
    expect(html).toContain('width:108mm; max-width:100%');
    expect(html).toContain('padding:12mm 15mm 8mm');
  });

  it('keeps A4 proportions when the preview width is reduced', () => {
    const html = buildDriverHistoryDocumentHtml({ FULL_NAME: 'Example' }, {
      preview: true,
      previewScale: 0.5
    });
    expect(html).toContain('width:396.85px; min-height:561.26px');
    expect(html).toContain('transform:scale(0.5)');
  });
});
