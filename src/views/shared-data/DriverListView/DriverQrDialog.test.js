/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import DriverQrDialog from './DriverQrDialog';

describe('DriverQrDialog', () => {
  const container = document.createElement('div');

  afterEach(() => ReactDOM.unmountComponentAtNode(container));

  it('renders the employee code as a downloadable PNG QR code', async () => {
    await act(async () => {
      ReactDOM.render(<DriverQrDialog code="KPN088" onClose={jest.fn()} />, container);
    });
    const dialog = document.querySelector('[role="dialog"]');
    // the PNG encoder finishes on a later tick
    for (let tries = 0; tries < 20 && !dialog.querySelector('img'); tries += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(() => new Promise((resolve) => setTimeout(resolve, 25)));
    }
    expect(dialog.textContent).toContain('QR Code รหัสพนักงาน KPN088');
    expect(dialog.querySelector('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    const download = Array.from(dialog.querySelectorAll('a'))
      .find((link) => link.textContent === 'ดาวน์โหลด');
    expect(download.getAttribute('download')).toBe('KPN088.png');
    expect(download.getAttribute('href')).toMatch(/^data:image\/png/);
  });
});
