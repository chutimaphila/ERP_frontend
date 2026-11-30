/* global describe, expect, it, jest, beforeEach, afterEach */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { getDriverByCode } from 'src/services/driverService';
import { exportSingleDriverPdf } from 'src/utils/exportDriverPdf';
import { evaluateLicense } from 'src/utils/expiryDate';
import DriverDetailView from './index';

const mockHistoryPush = jest.fn();
const mockCode = 'public_CODE_012';
const fixture = {
  CODE: mockCode,
  EMPLOYEE_CODE: '000123',
  TITLE_NAME: 'นาย',
  FNAME: 'สมชาย',
  LNAME: 'ตัวอย่าง',
  EMPLOYEE_TYPE: 'M',
  POSIT: 'Driver',
  DRIVER_LC_NO: '0000123456',
  DRIVER_LC_TYPE: 'ท.2',
  DRIVER_LC_EXP: '2099-12-31',
  HEALTHCHECKUP_DATE: '2026-06-15',
  M_CUSTOMER: 'TEST-CUSTOMER',
  UDATE: '2026-11-28 09:00:00',
  CUSTOMER_FULL_NAME: 'Example Customer Ltd.',
  CUSTOMER_SHORT_NAME: 'EXAMPLE',
  vehicles: [
    {
      VH_CODE: 'VH001',
      VH_REGIS_PLATE: '70-1234',
      VH_REGIS_PROVINCE: 'Chonburi',
      VH_TYPE: 'Truck'
    }
  ],
  FULL_NAME: 'นาย สมชาย ตัวอย่าง'
};

jest.mock('react-router-dom', () => ({
  useParams: () => ({ code: mockCode }),
  useHistory: () => ({ push: mockHistoryPush })
}));
jest.mock('src/services/driverService', () => ({
  getDriverByCode: jest.fn(),
  buildFullName: () => 'นาย สมชาย ตัวอย่าง'
}));
jest.mock('src/utils/exportDriverPdf', () => ({
  exportSingleDriverPdf: jest.fn()
}));
jest.mock('src/hooks/useIsMountedRef', () => {
  const ReactForHook = jest.requireActual('react');
  return () => ReactForHook.useRef(true);
});
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  const PropTypesForPage = jest.requireActual('prop-types');
  const PageMock = ({ children, title }) => ReactForPage.createElement(
    'div',
    { 'data-page-title': title },
    children
  );
  PageMock.propTypes = {
    children: PropTypesForPage.node,
    title: PropTypesForPage.string
  };
  return PageMock;
});
jest.mock('src/components/Label', () => () => null);
jest.mock('@material-ui/core', () => {
  const actualReact = jest.requireActual('react');
  const element = (tag) => ({ children, ...props }) => (
    actualReact.createElement(tag, props, children)
  );
  return {
    Avatar: element('div'),
    Box: element('div'),
    Button: element('button'),
    Card: element('section'),
    CardContent: element('div'),
    CardHeader: ({ title }) => actualReact.createElement('h2', null, title),
    CircularProgress: () => actualReact.createElement('span', null, 'loading'),
    Container: element('div'),
    Divider: () => actualReact.createElement('hr'),
    Grid: element('div'),
    Hidden: ({ children }) => actualReact.createElement('div', null, children),
    Table: element('table'),
    TableBody: element('tbody'),
    TableCell: element('td'),
    TableRow: element('tr'),
    TableContainer: element('div'),
    Typography: element('span'),
    makeStyles: () => () => ({})
  };
});
jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  const PropTypesForLab = jest.requireActual('prop-types');
  const AlertMock = ({ children }) => ReactForLab.createElement(
    'div',
    { role: 'alert' },
    children
  );
  AlertMock.propTypes = { children: PropTypesForLab.node };
  return { Alert: AlertMock };
});
jest.mock('react-feather', () => ({
  ArrowLeft: () => null,
  Download: () => null,
  Eye: () => null,
  FileText: () => null,
  User: () => null
}));
jest.mock('src/utils/expiryDate', () => {
  const ReactForExpiry = jest.requireActual('react');
  const PropTypesForExpiry = jest.requireActual('prop-types');
  const actualExpiry = jest.requireActual('src/utils/expiryDate');
  const ExpiryBadgeMock = ({ status }) => ReactForExpiry.createElement(
    'span',
    null,
    status.label
  );
  ExpiryBadgeMock.propTypes = {
    status: PropTypesForExpiry.shape({ label: PropTypesForExpiry.string }).isRequired
  };
  return {
    evaluateLicense: actualExpiry.evaluateLicense,
    ExpiryBadge: ExpiryBadgeMock
  };
});

describe('DriverDetailView approved data presentation', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    mockHistoryPush.mockClear();
    getDriverByCode.mockReset();
    exportSingleDriverPdf.mockClear();
  });

  afterEach(() => {
    act(() => {
      ReactDOM.unmountComponentAtNode(container);
    });
  });

  const renderResolved = async (driver) => {
    let resolveRequest;
    getDriverByCode.mockReturnValue(new Promise((resolve) => {
      resolveRequest = resolve;
    }));

    await act(async () => {
      ReactDOM.render(<DriverDetailView />, container);
    });

    await act(async () => {
      resolveRequest(driver);
      await Promise.resolve();
    });
  };

  it('loads by route CODE and renders approved fields, identifiers, UDATE and PDF action', async () => {
    await renderResolved(fixture);
    expect(getDriverByCode).toHaveBeenCalledWith(mockCode);
    expect(getDriverByCode).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('000123');
    expect(container.textContent).toContain(fixture.FULL_NAME);
    expect(container.textContent).toContain('0000123456');
    expect(container.textContent).toContain(fixture.HEALTHCHECKUP_DATE);
    expect(container.textContent).toContain(fixture.UDATE);
    expect(container.textContent).toContain('TEST-CUSTOMER');
    expect(container.textContent).toContain('Example Customer Ltd.');
    expect(container.textContent).toContain('EXAMPLE');
    const pdfButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent.includes('PDF รายคน')
    );
    expect(pdfButton).toBeTruthy();
    await act(async () => Simulate.click(pdfButton));
    expect(exportSingleDriverPdf).toHaveBeenCalledWith(fixture);
  });

  it('does not render prohibited fields, document references or unsupported aliases', async () => {
    const sentinels = Object.fromEntries([
      'ID', 'RFID', 'EnglishTitlename', 'EnglishFirstname', 'EnglishLastname', 'REGISTOR',
      'IDCARD_EXP', 'TEL', 'ADDRESS', 'DISTRICTS', 'AMPHURES', 'PROVINCES', 'ZIPCODE',
      'DRIVER_LC_ISSUE', 'DRIVER_LC_ISSUE_LOCA', 'CRIMINALRECORD_NAME', 'PROFILEIMAGE_NAME',
      'IDCARD_NAME', 'DRIVINGLICENSE_NAME', 'RESIGN', 'HEALTHCHECKUP_NAME', 'FACTORY_NAME',
      'VH_REGIS_PLATE'
    ].map((field) => [field, `SENTINEL_${field}`]));
    await renderResolved({ ...fixture, ...sentinels });
    Object.values(sentinels).forEach((value) => expect(container.textContent).not.toContain(value));
    [
      'RFID', 'เบอร์โทรศัพท์', 'วันที่เริ่มงาน', 'ที่อยู่ตามทะเบียนบ้าน',
      'สำเนาบัตรประชาชน', 'ประวัติอาชญากรรม'
    ]
      .forEach((label) => expect(container.textContent).not.toContain(label));
  });

  it('shows disabled health document actions and the linked vehicle details', async () => {
    await renderResolved(fixture);
    const viewButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent.includes('ดูเอกสาร')
    );
    const downloadButton = Array.from(container.querySelectorAll('button')).find(
      (button) => button.textContent.includes('ดาวน์โหลด PDF')
    );
    expect(viewButton.disabled).toBe(true);
    expect(downloadButton.disabled).toBe(true);
    expect(container.textContent).toContain('รอการเชื่อมต่อระบบเอกสาร ERP');
    expect(container.textContent).toContain('VH001');
    expect(container.textContent).toContain('70-1234');
    expect(container.textContent).toContain('Chonburi');
    expect(container.textContent).toContain('Truck');
  });

  it('renders multiple vehicles and an empty state without claiming assignments', async () => {
    const vehicles = [
      ...fixture.vehicles,
      {
        VH_CODE: 'VH002',
        VH_REGIS_PLATE: '80-5678',
        VH_REGIS_PROVINCE: 'Rayong',
        VH_TYPE: 'Van'
      }
    ];
    await renderResolved({ ...fixture, vehicles });
    expect(container.textContent).toContain('VH002');
    expect(container.textContent).toContain('80-5678');
    expect(container.textContent).toContain('Rayong');
    expect(container.textContent).toContain('Van');

    await act(async () => {
      ReactDOM.unmountComponentAtNode(container);
      container.innerHTML = '';
    });
    await renderResolved({ ...fixture, vehicles: [] });
    expect(container.textContent).toContain('ไม่มีข้อมูลยานพาหนะที่เชื่อมโยงในระบบ');
  });

  it('uses M_CUSTOMER without FACTORY_NAME fallback and keeps optional values safe', async () => {
    const driver = {
      ...fixture, M_CUSTOMER: null, HEALTHCHECKUP_DATE: null, UDATE: null
    };
    await renderResolved({ ...driver, FACTORY_NAME: 'SHOULD_NOT_RENDER' });
    expect(container.textContent).not.toContain('SHOULD_NOT_RENDER');
    expect(container.textContent.match(/-/g).length).toBeGreaterThan(0);
  });

  it.each([null, undefined, ''])(
    'renders optional health and update fields safely for %s',
    async (value) => {
      const driver = { ...fixture, HEALTHCHECKUP_DATE: value, UDATE: value };
      await renderResolved(driver);
      expect(container.textContent).toContain('000123');
      expect(container.textContent).toContain(fixture.FULL_NAME);
    }
  );

  it('does not fall back to an unsupported customer alias when M_CUSTOMER is absent', async () => {
    const driver = { ...fixture, M_CUSTOMER: undefined, FACTORY_NAME: 'ALIAS_SENTINEL' };
    await renderResolved(driver);
    expect(container.textContent).not.toContain('ALIAS_SENTINEL');
  });

  it('does not trigger navigation or PDF export from disabled document buttons', async () => {
    await renderResolved(fixture);
    const buttons = Array.from(container.querySelectorAll('button'));
    const viewButton = buttons.find((button) => button.textContent.includes('ดูเอกสาร'));
    const downloadButton = buttons.find((button) => button.textContent.includes('ดาวน์โหลด PDF'));
    await act(async () => {
      Simulate.click(viewButton);
      Simulate.click(downloadButton);
    });
    expect(mockHistoryPush).not.toHaveBeenCalled();
    expect(exportSingleDriverPdf).not.toHaveBeenCalled();
  });

  it.each([
    [40, 'VALID'],
    [5, 'EXPIRING_SOON'],
    [-5, 'EXPIRED']
  ])('uses the actual license helper for an expiry offset of %s days', (offset, code) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const value = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
    expect(evaluateLicense(value).code).toBe(code);
  });

  it.each([null, undefined, '', 'invalid-date'])(
    'classifies missing or invalid license expiry %s with the real helper', (value) => {
      expect(evaluateLicense(value).code).toBe('MISSING');
    }
  );

  it('shows loading while detail request is pending', async () => {
    let resolveRequest;
    getDriverByCode.mockReturnValue(new Promise((resolve) => { resolveRequest = resolve; }));
    await act(async () => {
      ReactDOM.render(<DriverDetailView />, container);
    });
    expect(container.textContent).toContain('loading');
    await act(async () => resolveRequest(fixture));
    expect(container.textContent).toContain(fixture.FULL_NAME);
  });

  it('shows service error with back navigation available', async () => {
    getDriverByCode.mockRejectedValue(new Error('synthetic detail failure'));
    await act(async () => {
      ReactDOM.render(<DriverDetailView />, container);
      await Promise.resolve();
    });
    expect(container.textContent).toContain('synthetic detail failure');
    const backButton = container.querySelector('button');
    await act(async () => Simulate.click(backButton));
    expect(mockHistoryPush).toHaveBeenCalledWith('/app/safety/drivers');
  });

  it('renders missing-driver state for a null service result', async () => {
    await renderResolved(null);
    expect(container.textContent).toContain('ไม่พบข้อมูลพนักงานขับรถ');
  });
});
