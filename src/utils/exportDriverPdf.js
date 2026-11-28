import { buildFullName } from 'src/services/driverService';

function val(v) {
  return v && String(v).trim() !== '' ? String(v).trim() : '-';
}

export function exportSingleDriverPdf(driver) {
  if (!driver) return;

  const fullNameTh = driver.FULL_NAME || buildFullName(driver);
  const fullNameEn = [
    driver.EnglishTitlename, driver.EnglishFirstname, driver.EnglishLastname
  ]
    .filter(Boolean)
    .join(' ') || '-';

  const fullAddress = [
    driver.ADDRESS,
    driver.DISTRICTS ? `ต.${driver.DISTRICTS}` : '',
    driver.AMPHURES ? `อ.${driver.AMPHURES}` : '',
    driver.PROVINCES ? `จ.${driver.PROVINCES}` : '',
    driver.ZIPCODE
  ]
    .filter(Boolean)
    .join(' ') || '-';

  const docStatus = (fileName) => {
    if (fileName && String(fileName).trim() !== '') {
      return `<span style="color:#1b5e20;font-weight:bold;">มีเอกสารแนบ (${fileName})</span>`;
    }
    return '<span style="color:#b71c1c;">ยังไม่มีข้อมูลไฟล์</span>';
  };

  const printDate = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="th">
    <head>
      <meta charset="UTF-8" />
      <title>Driver_Profile_${val(driver.EMPLOYEE_CODE)}</title>
      <style>
        @page { size: A4; margin: 16mm; }
        body {
          font-family: 'Sarabun', 'Tahoma', sans-serif;
          color: #1f2937;
          font-size: 13px;
          line-height: 1.5;
          margin: 0;
        }
        .header {
          border-bottom: 2px solid #1e3a8a;
          padding-bottom: 10px;
          margin-bottom: 16px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }
        .header h1 {
          margin: 0;
          font-size: 19px;
          color: #1e3a8a;
        }
        .header p { margin: 2px 0 0; color: #4b5563; font-size: 12px; }
        .section { margin-bottom: 14px; }
        .section-title {
          background: #eff6ff;
          color: #1e3a8a;
          font-weight: bold;
          padding: 6px 10px;
          border-left: 4px solid #1e3a8a;
          margin-bottom: 8px;
        }
        table { width: 100%; border-collapse: collapse; }
        td {
          padding: 6px 8px;
          border: 1px solid #d1d5db;
          vertical-align: top;
        }
        td.label {
          width: 24%;
          background: #f9fafb;
          font-weight: bold;
          color: #374151;
        }
        td.value { width: 26%; }
        .signature-box {
          margin-top: 28px;
          display: flex;
          justify-content: space-between;
        }
        .sign-col {
          width: 45%;
          text-align: center;
        }
        .sign-line {
          border-bottom: 1px solid #374151;
          height: 36px;
          margin-bottom: 6px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <h1>แฟ้มประวัติพนักงานขับรถ (Driver Safety Profile)</h1>
          <p>ระบบบริหารจัดการความปลอดภัยในการขนส่ง (Safety Management System)</p>
        </div>
        <div style="text-align:right; font-size:12px;">
          <div><strong>รหัสพนักงาน:</strong> ${val(driver.EMPLOYEE_CODE)}</div>
          <div><strong>วันที่ออกเอกสาร:</strong> ${printDate}</div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">1. ข้อมูลส่วนบุคคลและการจ้างงาน</div>
        <table>
          <tr>
            <td class="label">ชื่อ-นามสกุล (ไทย)</td>
            <td class="value">${fullNameTh}</td>
            <td class="label">ชื่อ-นามสกุล (อังกฤษ)</td>
            <td class="value">${fullNameEn}</td>
          </tr>
          <tr>
            <td class="label">รหัสพนักงาน / RFID</td>
            <td class="value">${val(driver.EMPLOYEE_CODE)} / ${val(driver.RFID)}</td>
            <td class="label">ตำแหน่ง / ประเภท</td>
            <td class="value">${val(driver.POSIT)} (${val(driver.EMPLOYEE_TYPE)})</td>
          </tr>
          <tr>
            <td class="label">เบอร์โทรศัพท์ติดต่อ</td>
            <td class="value">${val(driver.TEL)}</td>
            <td class="label">วันที่เริ่มงาน</td>
            <td class="value">${val(driver.REGISTOR)}</td>
          </tr>
          <tr>
            <td class="label">ลูกค้า / โรงงานที่สังกัด</td>
            <td class="value">${val(driver.M_CUSTOMER || driver.FACTORY_NAME)}</td>
            <td class="label">ทะเบียนรถประจำ</td>
            <td class="value">${val(driver.VH_REGIS_PLATE)}</td>
          </tr>
          <tr>
            <td class="label">ที่อยู่ตามทะเบียนบ้าน</td>
            <td colspan="3">${fullAddress}</td>
          </tr>
        </table>
      </div>

      <div class="section">
        <div class="section-title">2. ข้อมูลใบอนุญาตขับขี่และบัตรประจำตัว</div>
        <table>
          <tr>
            <td class="label">เลขที่ใบอนุญาตขับขี่</td>
            <td class="value">${val(driver.DRIVER_LC_NO)}</td>
            <td class="label">ประเภทใบขับขี่</td>
            <td class="value">${val(driver.DRIVER_LC_TYPE)}</td>
          </tr>
          <tr>
            <td class="label">วันที่ออกใบขับขี่</td>
            <td class="value">${val(driver.DRIVER_LC_ISSUE)}</td>
            <td class="label">วันหมดอายุใบขับขี่</td>
            <td class="value"><strong>${val(driver.DRIVER_LC_EXP)}</strong></td>
          </tr>
          <tr>
            <td class="label">สถานที่ออกใบขับขี่</td>
            <td class="value">${val(driver.DRIVER_LC_ISSUE_LOCA)}</td>
            <td class="label">วันหมดอายุบัตร ปชช.</td>
            <td class="value">${val(driver.IDCARD_EXP)}</td>
          </tr>
        </table>
      </div>

      <div class="section">
        <div class="section-title">3. ความพร้อมด้านสุขภาพและเอกสารสำคัญ</div>
        <table>
          <tr>
            <td class="label">วันที่ตรวจสุขภาพล่าสุด</td>
            <td class="value">${val(driver.HEALTHCHECKUP_DATE)}</td>
            <td class="label">ไฟล์ผลตรวจสุขภาพ</td>
            <td class="value">${docStatus(driver.HEALTHCHECKUP_NAME)}</td>
          </tr>
          <tr>
            <td class="label">ไฟล์สำเนาบัตรประชาชน</td>
            <td class="value">${docStatus(driver.IDCARD_NAME)}</td>
            <td class="label">ไฟล์สำเนาใบขับขี่</td>
            <td class="value">${docStatus(driver.DRIVINGLICENSE_NAME)}</td>
          </tr>
          <tr>
            <td class="label">ประวัติอาชญากรรม</td>
            <td class="value">${docStatus(driver.CRIMINALRECORD_NAME)}</td>
            <td class="label">อัปเดตข้อมูลล่าสุด</td>
            <td class="value">${val(driver.UDATE)}</td>
          </tr>
        </table>
      </div>

      <div class="signature-box">
        <div class="sign-col">
          <div class="sign-line"></div>
          <div>ลงชื่อ ......................................................</div>
          <div>( ${fullNameTh} )</div>
          <div>พนักงานขับรถ</div>
        </div>
        <div class="sign-col">
          <div class="sign-line"></div>
          <div>ลงชื่อ ......................................................</div>
          <div>( ...................................................... )</div>
          <div>เจ้าหน้าที่ความปลอดภัยในการทำงาน (จป.)</div>
        </div>
      </div>

      <script>
        window.onload = function() {
          window.focus();
          window.print();
        };
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }
}

export default exportSingleDriverPdf;
