/* global describe, expect, it, jest, beforeEach, afterEach */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  getDriverByCode,
  getDriverEmployeeDocument,
  getDriverHealthCheckDocument,
  getDriverProfileImage
} from 'src/services/driverService';
import { exportSingleDriverPdf } from 'src/utils/exportDriverPdf';
import { evaluateLicense } from 'src/utils/expiryDate';
import DriverDetailView from './index';

const mockHistoryPush = jest.fn();
let mockCode = 'public_CODE_012';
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
  REGISTOR: '2560-04-01',
  M_CUSTOMER: 'TEST-CUSTOMER',
  UDATE: '2026-11-28 09:00:00',
  CUSTOMER_FULL_NAME: 'Example Customer Ltd.',
  CUSTOMER_SHORT_NAME: 'EXAMPLE',
  documents: {
    criminalRecord: { available: true },
    drivingLicense: { available: false }
  },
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
  getDriverEmployeeDocument: jest.fn(),
  getDriverHealthCheckDocument: jest.fn(),
  getDriverProfileImage: jest.fn(),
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
  const DialogMock = ({
    children,
    open,
    fullScreen,
    disablePortal,
    onClose,
    style,
    BackdropProps
  }) => (open
    ? actualReact.createElement(
      'section',
      {
        'data-full-screen': fullScreen ? 'true' : 'false',
        'data-disable-portal': disablePortal ? 'true' : 'false',
        'data-root-position': style.position,
        'data-backdrop-position': BackdropProps.style.position,
        onKeyDown: (event) => {
          if (event.key === 'Escape' && onClose) onClose(event, 'escapeKeyDown');
        }
      },
      children
    )
    : null);
  const AvatarMock = ({
    children,
    src,
    imgProps,
    ...props
  }) => actualReact.createElement(
    'div',
    props,
    src
      ? actualReact.createElement('img', {
        src,
        ...imgProps
      })
      : children
  );
  return {
    Avatar: AvatarMock,
    Box: element('div'),
    Button: element('button'),
    Card: element('section'),
    CardContent: element('div'),
    CardHeader: ({ title }) => actualReact.createElement('h2', null, title),
    CircularProgress: () => actualReact.createElement('span', null, 'loading'),
    Container: element('div'),
    Dialog: DialogMock,
    DialogContent: element('div'),
    DialogTitle: element('h3'),
    Divider: () => actualReact.createElement('hr'),
    Grid: element('div'),
    Hidden: ({ children }) => actualReact.createElement('div', null, children),
    IconButton: element('button'),
    Table: element('table'),
    TableBody: element('tbody'),
    TableCell: element('td'),
    TableRow: element('tr'),
    TableContainer: element('div'),
    Typography: element('span'),
    useMediaQuery: () => global.window.innerWidth < 600,
    makeStyles: () => () => ({
      profileImage: 'profile-image',
      registrationPlate: 'registration-plate',
      registrationPlateText: 'registration-plate-text',
      registrationProvince: 'registration-province',
      documentImage: 'document-image'
    })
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
jest.mock('react-feather', () => {
  const ReactForIcons = jest.requireActual('react');
  return {
    ArrowLeft: () => null,
    Download: () => null,
    Eye: () => null,
    FileText: () => null,
    CreditCard: () => null,
    Shield: () => null,
    User: () => ReactForIcons.createElement('span', { 'data-testid': 'default-driver-avatar' }),
    X: () => null
  };
});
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
    mockCode = 'public_CODE_012';
    window.innerWidth = 1024;
    container = document.createElement('div');
    mockHistoryPush.mockClear();
    getDriverByCode.mockReset();
    getDriverEmployeeDocument.mockReset();
    getDriverHealthCheckDocument.mockReset();
    getDriverProfileImage.mockReset();
    getDriverProfileImage.mockRejectedValue(new Error('synthetic image unavailable'));
    URL.createObjectURL = jest.fn(() => 'blob:synthetic-file');
    URL.revokeObjectURL = jest.fn();
    exportSingleDriverPdf.mockClear();
  });

  afterEach(() => {
    act(() => {
      ReactDOM.unmountComponentAtNode(container);
    });
    jest.restoreAllMocks();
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

  it(
    'loads by route CODE and renders approved fields, identifiers, UDATE and PDF action',
    async () => {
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
      expect(container.textContent).toContain('01/04/2560');
      expect(container.textContent).toContain('วันที่เริ่มงาน');
      const pdfButton = Array.from(container.querySelectorAll('button')).find(
        (button) => button.textContent.includes('PDF')
      );
      expect(pdfButton).toBeTruthy();
      await act(async () => Simulate.click(pdfButton));
      expect(exportSingleDriverPdf).toHaveBeenCalledWith(fixture);
    }
  );

  it.each(['2560-04-01', '2017-04-01'])(
    'displays Buddhist calendar start dates consistently for API year %s',
    async (REGISTOR) => {
      await renderResolved({ ...fixture, REGISTOR });
      expect(container.textContent).toContain('01/04/2560');
    }
  );

  it.each([null, '', '0000-00-00', '0000-00-00 00:00:00'])(
    'shows a missing marker for an empty or zero employment date (%s)',
    async (REGISTOR) => {
      await renderResolved({ ...fixture, REGISTOR });
      expect(container.textContent).toContain('วันที่เริ่มงาน');
      expect(container.textContent).not.toContain('01/04/2560');
    }
  );

  it('does not render prohibited fields, document references or unsupported aliases', async () => {
    const sentinels = Object.fromEntries([
      'ID', 'RFID', 'EnglishTitlename', 'EnglishFirstname', 'EnglishLastname',
      'IDCARD_EXP', 'TEL', 'ADDRESS', 'DISTRICTS', 'AMPHURES', 'PROVINCES', 'ZIPCODE',
      'DRIVER_LC_ISSUE', 'DRIVER_LC_ISSUE_LOCA', 'CRIMINALRECORD_NAME', 'PROFILEIMAGE_NAME',
      'IDCARD_NAME', 'DRIVINGLICENSE_NAME', 'RESIGN', 'HEALTHCHECKUP_NAME', 'FACTORY_NAME',
      'VH_REGIS_PLATE'
    ].map((field) => [field, `SENTINEL_${field}`]));
    await renderResolved({ ...fixture, ...sentinels });
    Object.values(sentinels).forEach((value) => expect(container.textContent).not.toContain(value));
    [
      'RFID', 'เบอร์โทรศัพท์', 'อายุงาน', 'ที่อยู่ตามทะเบียนบ้าน',
      'สำเนาบัตรประชาชน'
    ]
      .forEach((label) => expect(container.textContent).not.toContain(label));
  });

  it('shows health and employee document actions with linked vehicle details', async () => {
    await renderResolved(fixture);
    const viewButton = container.querySelector('[aria-label="View health-check document"]');
    expect(container.textContent).toContain('เอกสารตรวจสุขภาพ');
    expect(container.textContent).not.toContain('สถานะเอกสารตรวจสุขภาพ');
    expect(viewButton.textContent).toContain('ดูเอกสาร');
    expect(viewButton.disabled).toBe(false);
    expect(container.textContent).toContain('เอกสารพนักงาน');
    expect(container.textContent).toContain('ใบขับขี่');
    expect(container.textContent).toContain('ประวัติอาชญากรรม');
    expect(container.textContent).toContain('ไม่มีเอกสารในระบบ');
    expect(container.textContent).toContain('VH001');
    expect(container.textContent).toContain('70-1234');
    expect(container.textContent).toContain('Chonburi');
    expect(container.textContent).toContain('Truck');
    expect(container.querySelector('[aria-label="View driving license document"]')).toBeNull();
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

  it(
    'keeps vehicle associations and plate province together when vehicle codes repeat',
    async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      const vehicles = [
        {
          VH_CODE: 'DUPLICATE',
          VH_REGIS_PLATE: '70-1234',
          VH_REGIS_PROVINCE: 'ชลบุรี',
          VH_TYPE: 'Truck'
        },
        {
          VH_CODE: 'DUPLICATE',
          VH_REGIS_PLATE: '80-5678',
          VH_REGIS_PROVINCE: 'ระยอง',
          VH_TYPE: 'Van'
        }
      ];
      await renderResolved({ ...fixture, vehicles });
      const rows = Array.from(container.querySelectorAll('tbody tr')).slice(1);
      expect(rows).toHaveLength(2);
      expect(rows[0].textContent).toContain('70-1234');
      expect(rows[0].textContent).toContain('Truck');
      expect(rows[1].textContent).toContain('80-5678');
      expect(rows[1].textContent).toContain('Van');
      expect(rows[0].querySelector('.registration-province').textContent).toBe('ชลบุรี');
      expect(rows[1].querySelector('.registration-province').textContent).toBe('ระยอง');
      expect(consoleError.mock.calls.flat().join(' ')).not.toMatch(/same key/i);
      consoleError.mockRestore();
    }
  );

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

  it('requests the health document only after the user opens it', async () => {
    await renderResolved(fixture);
    const viewButton = container.querySelector('[aria-label="View health-check document"]');
    await act(async () => {
      Simulate.click(viewButton);
      await Promise.resolve();
    });
    expect(mockHistoryPush).not.toHaveBeenCalled();
    expect(exportSingleDriverPdf).not.toHaveBeenCalled();
    expect(getDriverHealthCheckDocument).toHaveBeenCalledWith(mockCode);
  });

  it(
    'requests criminal record only after click and preserves the employee code string',
    async () => {
      getDriverEmployeeDocument.mockResolvedValue(
        new Blob(['%PDF synthetic'], { type: 'application/pdf' })
      );
      await renderResolved(fixture);
      expect(getDriverEmployeeDocument).not.toHaveBeenCalled();
      const button = container.querySelector('[aria-label="View criminal record document"]');
      await act(async () => {
        Simulate.click(button);
        await Promise.resolve();
      });
      expect(getDriverEmployeeDocument).toHaveBeenCalledTimes(1);
      expect(getDriverEmployeeDocument).toHaveBeenCalledWith('000123', 'criminalrecord');
      expect(container.querySelector('iframe').title).toBe('ประวัติอาชญากรรม');
    }
  );

  it(
    'opens a supported driving license image in the existing viewer and closes it cleanly',
    async () => {
      const image = new Blob(['synthetic image'], { type: 'image/png' });
      getDriverEmployeeDocument.mockResolvedValue(image);
      await renderResolved({
        ...fixture,
        documents: {
          ...fixture.documents,
          drivingLicense: { available: true }
        }
      });
      const button = container.querySelector('[aria-label="View driving license document"]');
      expect(button).toBeTruthy();
      await act(async () => {
        Simulate.click(button);
        await Promise.resolve();
      });
      expect(getDriverEmployeeDocument).toHaveBeenCalledWith('000123', 'drivinglicense');
      expect(
        container.querySelector('img[src="blob:synthetic-file"][alt="ใบขับขี่"]')
      ).toBeTruthy();
      await act(async () => Simulate.click(
        container.querySelector('[aria-label="Close PDF viewer"]')
      ));
      expect(
        container.querySelector('img[src="blob:synthetic-file"][alt="ใบขับขี่"]')
      ).toBeNull();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file');
    }
  );

  it('does not request documents marked unavailable by the detail response', async () => {
    await renderResolved({
      ...fixture,
      documents: {
        criminalRecord: { available: false },
        drivingLicense: { available: false }
      }
    });
    expect(container.querySelector('[aria-label="View criminal record document"]')).toBeNull();
    expect(container.querySelector('[aria-label="View driving license document"]')).toBeNull();
    expect(getDriverEmployeeDocument).not.toHaveBeenCalled();
  });

  it('shows a safe authorization error for a failed employee document request', async () => {
    getDriverEmployeeDocument.mockRejectedValue({ response: { status: 403 } });
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View criminal record document"]');
    await act(async () => {
      Simulate.click(button);
      await Promise.resolve();
    });
    expect(container.querySelector('[role="alert"]').textContent)
      .toBe('ไม่มีสิทธิ์เข้าถึงเอกสารนี้');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('keeps the document action available when older detail data has no metadata', async () => {
    await renderResolved({ ...fixture, documents: undefined });
    expect(container.querySelector('[aria-label="View criminal record document"]'))
      .toBeTruthy();
    expect(container.querySelector('[aria-label="View driving license document"]'))
      .toBeTruthy();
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

  it('loads a detail image and revokes its object URL when the view unmounts', async () => {
    getDriverProfileImage.mockResolvedValue(new Blob(['synthetic image'], { type: 'image/png' }));
    await renderResolved(fixture);

    expect(getDriverProfileImage).toHaveBeenCalledWith(mockCode);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const profileImage = container.querySelector('img[src="blob:synthetic-file"]');
    expect(profileImage).toBeTruthy();
    expect(profileImage.className).toBe('profile-image');

    await act(async () => ReactDOM.unmountComponentAtNode(container));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file');
  });

  it('keeps the default Avatar when the profile image request fails', async () => {
    await renderResolved(fixture);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-testid="default-driver-avatar"]')).toBeTruthy();
  });

  it('opens a PDF viewer on demand and revokes its object URL on unmount', async () => {
    getDriverHealthCheckDocument.mockResolvedValue(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    );
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View health-check document"]');

    await act(async () => {
      Simulate.click(button);
      await Promise.resolve();
    });

    expect(getDriverHealthCheckDocument).toHaveBeenCalledTimes(1);
    expect(getDriverHealthCheckDocument).toHaveBeenCalledWith(mockCode);
    expect(container.querySelector('iframe').getAttribute('src')).toBe('blob:synthetic-file');
    await act(async () => ReactDOM.unmountComponentAtNode(container));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file');
  });

  it.each([
    [1920, false],
    [1440, false],
    [1024, false],
    [768, false],
    [390, true],
    [320, true]
  ])('uses the mobile full-screen viewer at %s px', async (viewportWidth, fullScreen) => {
    window.innerWidth = viewportWidth;
    getDriverHealthCheckDocument.mockResolvedValue(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    );
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View health-check document"]');
    await act(async () => {
      Simulate.click(button);
      await Promise.resolve();
    });

    expect(container.querySelector('[data-full-screen]')
      .getAttribute('data-full-screen')).toBe(fullScreen ? 'true' : 'false');
    expect(container.querySelector('[data-disable-portal]').getAttribute('data-disable-portal'))
      .toBe('true');
    expect(container.querySelector('[data-root-position]').getAttribute('data-root-position'))
      .toBe('absolute');
    expect(
      container.querySelector('[data-backdrop-position]').getAttribute('data-backdrop-position')
    )
      .toBe('absolute');
  });

  it('closes the PDF viewer using its accessible close button', async () => {
    getDriverHealthCheckDocument.mockResolvedValue(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    );
    await renderResolved(fixture);
    const viewButton = container.querySelector('[aria-label="View health-check document"]');
    await act(async () => {
      Simulate.click(viewButton);
      await Promise.resolve();
    });
    const closeButton = container.querySelector('[aria-label="Close PDF viewer"]');
    expect(closeButton).toBeTruthy();
    await act(async () => Simulate.click(closeButton));
    expect(container.querySelector('iframe')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file');
  });

  it('keeps Escape-to-close enabled for the PDF viewer', async () => {
    getDriverHealthCheckDocument.mockResolvedValue(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    );
    await renderResolved(fixture);
    const viewButton = container.querySelector('[aria-label="View health-check document"]');
    await act(async () => {
      Simulate.click(viewButton);
      await Promise.resolve();
    });

    await act(async () => Simulate.keyDown(
      container.querySelector('[data-full-screen]'),
      { key: 'Escape' }
    ));
    expect(container.querySelector('iframe')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file');
  });

  it('de-duplicates concurrent health document requests', async () => {
    let resolveDocument;
    getDriverHealthCheckDocument.mockReturnValue(new Promise((resolve) => {
      resolveDocument = resolve;
    }));
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View health-check document"]');

    await act(async () => {
      Simulate.click(button);
      Simulate.click(button);
    });
    expect(getDriverHealthCheckDocument).toHaveBeenCalledTimes(1);

    await act(async () => resolveDocument(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    ));
  });

  it('ignores a document response for a previous driver CODE', async () => {
    let resolveDocument;
    getDriverHealthCheckDocument.mockReturnValue(new Promise((resolve) => {
      resolveDocument = resolve;
    }));
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View health-check document"]');
    await act(async () => Simulate.click(button));

    mockCode = 'NEXT_SYNTHETIC_CODE';
    getDriverByCode.mockResolvedValue({ ...fixture, CODE: mockCode });
    await act(async () => {
      ReactDOM.render(<DriverDetailView />, container);
    });
    await act(async () => resolveDocument(
      new Blob(['%PDF synthetic'], { type: 'application/pdf' })
    ));

    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('shows a safe message when the requested health document is unavailable', async () => {
    getDriverHealthCheckDocument.mockRejectedValue({ response: { status: 404 } });
    await renderResolved(fixture);
    const button = container.querySelector('[aria-label="View health-check document"]');

    await act(async () => {
      Simulate.click(button);
      await Promise.resolve();
    });

    expect(container.textContent).toContain('เอกสารตรวจสุขภาพ');
    expect(container.textContent).not.toContain('ไม่พบเอกสารตรวจสุขภาพ');
    expect(container.querySelector('[aria-label="View health-check document"]')).toBeNull();
    expect(container.textContent).toContain('-');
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
