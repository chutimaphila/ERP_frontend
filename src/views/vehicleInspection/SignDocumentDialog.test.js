/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { getUserSignature, saveUserSignature } from 'src/services/userSignatureService';
import SignDocumentDialog from './SignDocumentDialog';
import { savePdf } from './inspectionPdf';

jest.mock('src/auth/useCurrentAppUser', () => () => ({
  csrfToken: 'token',
  permissions: ['vehicle_inspection.write', 'vehicle_inspection.registration_approve']
}));
jest.mock('src/services/userSignatureService', () => ({
  getUserSignature: jest.fn(), saveUserSignature: jest.fn()
}));
let mockDrawn;
jest.mock('src/components/HandwrittenSignatureDialog', () => ({ onConfirm }) => { mockDrawn = onConfirm; return null; });
jest.mock('src/components/DocumentScanner/DocumentScannerDialog', () => () => null);
const mockDraw = jest.fn(() => [{ toDataURL: () => 'data:image/jpeg;base64,AA==' }]);
jest.mock('./inspectionPdf', () => ({
  loadImage: jest.fn(),
  savePdf: jest.fn(),
  signerLine: jest.requireActual('./inspectionPdf').signerLine,
  DOCUMENTS: {
    f003: {
      title: 'F-MA-003',
      draw: (...args) => mockDraw(...args),
      slots: [{ key: 'checker', label: 'ผู้ตรวจ' }]
    }
  }
}));

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});
const button = (label) => [...document.querySelectorAll('button')]
  .find((node) => node.textContent === label || node.getAttribute('aria-label') === label);
const click = async (label) => {
  act(() => { button(label).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await flush();
};

it('signs with the saved signature, removes it, and saves the previewed pages', async () => {
  const { loadImage } = jest.requireMock('./inspectionPdf');
  loadImage.mockImplementation(() => Promise.resolve(null));
  savePdf.mockImplementation(() => Promise.resolve());
  getUserSignature.mockImplementation(() => Promise.resolve({
    hasSignature: true, signatureName: 'Synthetic Signer', signatureImage: 'data:image/png;base64,AA=='
  }));
  const root = document.createElement('div');
  document.body.appendChild(root);
  act(() => {
    ReactDOM.render(<SignDocumentDialog type="f003" data={{}} fileName="a.pdf" onClose={() => {}} />, root);
  });
  await flush();

  await click('ใช้ลายเซ็นที่บันทึกไว้');
  expect(document.body.textContent).toContain('แสดงในเอกสาร: Synthetic Signer');
  const position = [...document.querySelectorAll('input')].find((node) => node.placeholder === 'เช่น HR');
  act(() => { Simulate.change(position, { target: { value: 'HR' } }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 350)); });
  await flush();
  expect(document.body.textContent).toContain('แสดงในเอกสาร: Synthetic Signer (HR)');
  expect(mockDraw.mock.calls[mockDraw.mock.calls.length - 1][4])
    .toEqual({ checker: { name: 'Synthetic Signer', position: 'HR' } });
  await click('นำลายเซ็นออกจากเอกสาร');
  expect(document.body.textContent).toContain('ยังไม่มีลายเซ็น');

  await click('บันทึก PDF');
  expect(savePdf).toHaveBeenCalledWith(['data:image/jpeg;base64,AA=='], 'a.pdf');
  act(() => { ReactDOM.unmountComponentAtNode(root); });
  root.remove();
});

it('saves a newly drawn signature over the old one, and keeps the old one when that fails', async () => {
  const { loadImage } = jest.requireMock('./inspectionPdf');
  loadImage.mockImplementation(() => Promise.resolve(null));
  getUserSignature.mockImplementation(() => Promise.resolve({
    hasSignature: true, signatureName: 'Synthetic Signer', signatureImage: 'data:image/png;base64,OLD='
  }));
  const root = document.createElement('div');
  document.body.appendChild(root);
  act(() => {
    ReactDOM.render(<SignDocumentDialog type="f003" data={{}} fileName="a.pdf" onClose={() => {}} />, root);
  });
  await flush();
  expect(button('บันทึกลายเซ็นใหม่')).toBeUndefined();

  await click('เซ็นด้วยมือ');
  act(() => { mockDrawn('data:image/png;base64,NEW='); });
  await flush();
  expect(document.body.textContent).toContain('ลายเซ็นเดิมจะถูกลบและแทนที่');

  const shown = () => document.querySelector('img[alt="ลายเซ็น ผู้ตรวจ"]').getAttribute('src');
  saveUserSignature.mockImplementationOnce(() => Promise.reject(new Error('offline')));
  await click('บันทึกลายเซ็นใหม่');
  expect(document.body.textContent).toContain('ไม่สามารถเชื่อมต่อบริการลายเซ็นได้');
  await click('ใช้ลายเซ็นที่บันทึกไว้');
  expect(shown()).toBe('data:image/png;base64,OLD=');

  act(() => { mockDrawn('data:image/png;base64,NEW='); });
  await flush();
  saveUserSignature.mockImplementationOnce(() => Promise.resolve({ saved: true }));
  await click('บันทึกลายเซ็นใหม่');
  expect(saveUserSignature).toHaveBeenLastCalledWith({
    signature_name: 'Synthetic Signer', signature_image: 'data:image/png;base64,NEW='
  }, 'token');
  expect(document.body.textContent).toContain('บันทึกลายเซ็นแล้ว');
  await click('นำลายเซ็นออกจากเอกสาร');
  await click('ใช้ลายเซ็นที่บันทึกไว้');
  expect(shown()).toBe('data:image/png;base64,NEW=');
  act(() => { ReactDOM.unmountComponentAtNode(root); });
  root.remove();
});
