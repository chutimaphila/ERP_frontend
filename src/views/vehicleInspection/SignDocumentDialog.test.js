/* eslint-env jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { getUserSignature } from 'src/services/userSignatureService';
import SignDocumentDialog from './SignDocumentDialog';
import { savePdf } from './inspectionPdf';

jest.mock('src/auth/useCurrentAppUser', () => () => ({
  permissions: ['vehicle_inspection.write', 'vehicle_inspection.registration_approve']
}));
jest.mock('src/services/userSignatureService', () => ({ getUserSignature: jest.fn() }));
jest.mock('src/components/HandwrittenSignatureDialog', () => () => null);
jest.mock('src/components/DocumentScanner/DocumentScannerDialog', () => () => null);
jest.mock('./inspectionPdf', () => ({
  loadImage: jest.fn(),
  savePdf: jest.fn(),
  DOCUMENTS: {
    f003: {
      title: 'F-MA-003',
      draw: () => [{ toDataURL: () => 'data:image/jpeg;base64,AA==' }],
      slots: [{ key: 'checker', label: 'ผู้ตรวจ' }]
    }
  }
}));

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});
const button = (label) => [...document.querySelectorAll('button')]
  .find((node) => node.textContent === label);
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
  expect(document.body.textContent).toContain('Synthetic Signer');
  await click('นำลายเซ็นออกจากเอกสาร');
  expect(document.body.textContent).toContain('ยังไม่มีลายเซ็น');

  await click('บันทึก PDF');
  expect(savePdf).toHaveBeenCalledWith(['data:image/jpeg;base64,AA=='], 'a.pdf');
  act(() => { ReactDOM.unmountComponentAtNode(root); });
  root.remove();
});
