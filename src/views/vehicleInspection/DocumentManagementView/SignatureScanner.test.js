/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { createMuiTheme, ThemeProvider } from '@material-ui/core';
import SignatureScanner from './SignatureScanner';
import { compressInspectionImage } from '../imageCompression';

jest.mock('../imageCompression', () => ({
  compressInspectionImage: jest.fn(),
  getImageErrorMessage: jest.fn((error) => error.message)
}));

describe('SignatureScanner', () => {
  let container;
  let createObjectUrl;
  let revokeObjectUrl;
  let originalCreateObjectUrl;
  let originalRevokeObjectUrl;
  let originalImage;
  let getContext;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    createObjectUrl = jest.fn(() => 'blob:signature-image');
    revokeObjectUrl = jest.fn();
    originalCreateObjectUrl = global.URL.createObjectURL;
    originalRevokeObjectUrl = global.URL.revokeObjectURL;
    originalImage = global.Image;
    global.URL.createObjectURL = createObjectUrl;
    global.URL.revokeObjectURL = revokeObjectUrl;
    global.Image = class {
      constructor() {
        this.naturalWidth = 100;
        this.naturalHeight = 50;
      }

      set src(value) {
        this.source = value;
        this.onload();
      }
    };
    getContext = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      translate: jest.fn(),
      rotate: jest.fn(),
      drawImage: jest.fn(),
      getImageData: jest.fn(() => ({ data: new Uint8ClampedArray(4) })),
      putImageData: jest.fn()
    });
    jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,SIGNATURE');
    compressInspectionImage.mockResolvedValue({ blob: new Blob(['image'], { type: 'image/png' }) });
  });

  afterEach(() => {
    act(() => {
      ReactDOM.unmountComponentAtNode(container);
    });
    container.remove();
    getContext.mockRestore();
    HTMLCanvasElement.prototype.toDataURL.mockRestore();
    global.Image = originalImage;
    global.URL.createObjectURL = originalCreateObjectUrl;
    global.URL.revokeObjectURL = originalRevokeObjectUrl;
  });

  it('processes an uploaded image, applies it to the slot, and lets the user remove it', async () => {
    const onChange = jest.fn();
    act(() => {
      ReactDOM.render(
        <ThemeProvider theme={createMuiTheme()}>
          <SignatureScanner
            documentId="inspection-1"
            slots={[{ id: 'inspector', label: 'ผู้ตรวจ' }]}
            signatures={{}}
            onChange={onChange}
          />
        </ThemeProvider>,
        container
      );
    });

    const input = container.querySelector('input[aria-label="อัปโหลดลายเซ็น ผู้ตรวจ"]');
    const file = new File(['signature'], 'signature.png', { type: 'image/png' });
    await act(async () => {
      Simulate.change(input, { target: { files: [file] } });
      await Promise.resolve();
    });
    expect(compressInspectionImage).toHaveBeenCalledWith(file);
    expect(document.body.textContent).toContain('ปรับภาพลายเซ็น');

    await act(async () => {
      Simulate.click(Array.from(document.body.querySelectorAll('button'))
        .find((button) => button.textContent.includes('ใช้ลายเซ็นนี้')));
      await Promise.resolve();
    });
    expect(onChange).toHaveBeenCalledWith({
      'inspection-1:inspector': 'data:image/png;base64,SIGNATURE'
    });
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:signature-image');

    act(() => {
      ReactDOM.render(
        <ThemeProvider theme={createMuiTheme()}>
          <SignatureScanner
            documentId="inspection-1"
            slots={[{ id: 'inspector', label: 'ผู้ตรวจ' }]}
            signatures={{ 'inspection-1:inspector': 'data:image/png;base64,SIGNATURE' }}
            onChange={onChange}
          />
        </ThemeProvider>,
        container
      );
    });
    act(() => {
      Simulate.click(Array.from(container.querySelectorAll('button'))
        .find((button) => button.textContent === 'ลบ'));
    });
    expect(onChange).toHaveBeenLastCalledWith({});
  });
});
