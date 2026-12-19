/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import ExportReportModal from './ExportReportModal';

describe('Driver export column dialog', () => {
  let container;
  const render = (props) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <ExportReportModal
          open
          onClose={jest.fn()}
          selectedCount={0}
          filteredCount={1}
          onConfirmExport={jest.fn()}
          {...props}
        />,
        container
      );
    });
  };

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('leaves customer and vehicle columns out of the company employee export', () => {
    render({ employeeRegistry: true, title: 'ส่งออกรายงานพนักงานบริษัท' });
    expect(document.body.textContent).toContain('ส่งออกรายงานพนักงานบริษัท');
    expect(document.body.textContent).not.toContain('ยานพาหนะ');
    expect(document.body.textContent).not.toContain('ลูกค้า');
  });

  it('keeps customer and vehicle columns in the driver export', () => {
    render({});
    expect(document.body.textContent).toContain('ส่งออกรายงานพนักงานขับรถ');
    expect(document.body.textContent).toContain('ยานพาหนะ');
    expect(document.body.textContent).toContain('ลูกค้า');
  });
});
