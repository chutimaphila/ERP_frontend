/* global describe, expect, it, jest */
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { createMuiTheme, ThemeProvider } from '@material-ui/core';
import { INSPECTION_CHECKLIST_ITEMS } from '../inspectionChecklist';
import { FactoryDocumentTemplate, IndividualDocumentTemplate } from './DocumentTemplates';

jest.mock('src/components/Logo', () => () => <img alt="K-PATT" />);

function render(element) {
  return ReactDOMServer.renderToStaticMarkup(
    <ThemeProvider theme={createMuiTheme()}>{element}</ThemeProvider>
  );
}

describe('inspection document templates', () => {
  it('renders F-MA-003 with all checklist items, all additions, and two signature positions', () => {
    const additions = Array.from({ length: 5 }, (_, index) => ({
      id: `addition-${index + 1}`,
      name: `รายการ ${index + 1}`,
      description: `รายละเอียด ${index + 1}`
    }));
    const html = render(
      <IndividualDocumentTemplate
        record={{ additions }}
        signatures={{ inspector: 'data:image/png;base64,AA==', acknowledger: 'data:image/png;base64,BB==' }}
      />
    );

    expect(html).toContain('F-MA-003 Rev.05');
    expect(html).toContain('ผู้ตรวจ');
    expect(html).toContain('ผู้รับทราบ/อนุมัติ');
    expect(html).toContain('รายละเอียด 5');
    expect(html).toContain('data:image/png;base64,AA==');
    expect(html).toContain('data:image/png;base64,BB==');
    INSPECTION_CHECKLIST_ITEMS.forEach((item) => {
      expect(html).toContain(item.label);
    });
    expect(html).not.toContain('นก 2115');
  });

  it('renders all factory records and the three F-MA-008 signature positions', () => {
    const records = Array.from({ length: 23 }, (_, index) => ({
      inspectionId: `inspection-${index + 1}`,
      rowNumber: index + 1,
      vehicleCode: `VH-${index + 1}`,
      registrationPlate: `ทะเบียน ${index + 1}`,
      vehicleType: 'VAN'
    }));
    const html = render(
      <FactoryDocumentTemplate
        context={{ factoryName: 'โรงงานทดสอบ' }}
        records={records}
        signatures={{ inspector: 'data:image/png;base64,AA==', approver: 'data:image/png;base64,BB==' }}
      />
    );

    expect(html).toContain('F-MA-008');
    expect(html).toContain('VH-23');
    expect(html).toContain('ทะเบียน 23');
    expect(html).toContain('Maintenance');
    expect(html).toContain('OP');
    expect(html).toContain('หัวหน้าแผนก Maintenance');
    expect(html).toContain('data:image/png;base64,AA==');
    expect(html).toContain('data:image/png;base64,BB==');
    expect(html).not.toContain('U20');
  });
});
