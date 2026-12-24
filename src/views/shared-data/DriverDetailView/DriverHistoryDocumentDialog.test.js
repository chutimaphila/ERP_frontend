/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  deleteUserSignature,
  getUserSignature,
  saveUserSignature
} from 'src/services/userSignatureService';
import { buildDriverHistoryDocumentHtml } from 'src/utils/exportDriverPdf';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import {
  loadImageFile,
  releaseImageDraft
} from 'src/utils/imageProcessing/imageLoader';
import { processPerspectiveCrop } from 'src/utils/imageProcessing/perspectiveTransform';
import { createOptimizedSignatureDraft } from 'src/utils/imageProcessing/imageEnhancement';
import DriverHistoryDocumentDialog from './DriverHistoryDocumentDialog';

let mockPrintProfile = { id: 'synthetic-user-1', permissions: ['driver.sensitive.read'] };
let mockPrintProfileRevision = 0;
const mockRefreshPrintProfile = jest.fn();
const mockPrintDialogClose = jest.fn();

jest.mock('src/auth/useDriverPermissionFreshness', () => () => ({
  refreshPermissions: (...args) => mockRefreshPrintProfile(...args),
  getCurrentProfile: () => mockPrintProfile,
  getCurrentIdentity: () => `local:${mockPrintProfile.id}`,
  getProfileRevision: () => mockPrintProfileRevision
}));
jest.mock('src/auth/developmentAuth', () => ({
  get developmentAuthEnabled() { return Boolean(global.signatureDevBypass); },
  get localMsalAuthEnabled() { return !global.signatureDevBypass; },
  productionErpAuthEnabled: false
}));
jest.mock('src/context/LocalAccountProfileContext', () => ({
  useLocalAccountProfile: jest.fn(() => ({
    profile: { fullname: 'Example Reporter', csrfToken: 'a'.repeat(64) }
  }))
}));
jest.mock('src/context/StandaloneErpAuthContext', () => ({
  useStandaloneErpAuth: jest.fn(() => ({ user: null }))
}));
jest.mock('src/services/userSignatureService', () => ({
  deleteUserSignature: jest.fn(),
  getUserSignature: jest.fn(),
  saveUserSignature: jest.fn()
}));
jest.mock('src/utils/imageProcessing/imageLoader', () => ({
  loadImageFile: jest.fn(),
  releaseImageDraft: jest.fn()
}));
jest.mock('src/utils/imageProcessing/perspectiveTransform', () => ({
  processPerspectiveCrop: jest.fn(),
  releasePerspectiveBase: jest.fn()
}));
jest.mock('src/utils/imageProcessing/imageEnhancement', () => ({
  DEFAULT_ENHANCEMENT_SETTINGS: {
    mode: 'original', brightness: 0, contrast: 0, cleanup: 40
  },
  createOptimizedSignatureDraft: jest.fn()
}));
jest.mock('src/components/DocumentScanner/ImageEnhancementStep', () => {
  const ReactForMock = jest.requireActual('react');
  return function MockImageEnhancementStep({ onBack, onFinalize }) {
    return ReactForMock.createElement('div', { 'data-testid': 'enhancement-step' }, [
      ReactForMock.createElement('button', { key: 'back', onClick: onBack }, 'กลับไปปรับขอบ'),
      ReactForMock.createElement('button', {
        key: 'finalize', onClick: () => onFinalize({ mode: 'original' })
      }, 'ตรวจสอบลายเซ็น')
    ]);
  };
});
jest.mock('src/components/DocumentScanner/DocumentCropEditor', () => {
  const ReactForMock = jest.requireActual('react');
  return function MockDocumentCropEditor({ onValidationChange }) {
    ReactForMock.useEffect(() => {
      onValidationChange({ valid: true, code: '' });
    }, [onValidationChange]);
    return ReactForMock.createElement('div', { 'data-testid': 'document-crop-editor' });
  };
});
jest.mock('src/utils/exportDriverPdf', () => ({
  A4_PREVIEW_WIDTH_PX: 794,
  buildDriverHistoryDocumentHtml: jest.fn((driver, options) => (
    `preview:${options.signatureName}:${options.signatureDataUrl}`
  ))
}));
jest.mock('react-feather', () => ({
  Crop: () => null,
  Image: () => null,
  RefreshCw: () => null,
  RotateCcw: () => null,
  RotateCw: () => null,
  Search: () => null,
  X: () => null
}));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag) => ({ children, ...props }) => (
    ReactForMaterial.createElement(tag, props, children)
  );
  const DialogMock = ({ children, open, onClose }) => (open
    ? ReactForMaterial.createElement('section', {
      onKeyDown: (event) => {
        if (event.key === 'Escape' && onClose) onClose(event, 'escapeKeyDown');
      }
    }, children)
    : null);
  const TextFieldMock = ({
    label, value, onChange, helperText, inputProps, fullWidth, margin, error, ...props
  }) => (
    ReactForMaterial.createElement(
      'label',
      null,
      label,
      ReactForMaterial.createElement('input', {
        'aria-label': label, value, onChange, ...props, ...inputProps
      }),
      helperText
    )
  );
  const BoxMock = ReactForMaterial.forwardRef(({
    children, display, alignItems, justifyContent, flexWrap, gridGap, py, ...props
  }, ref) => ReactForMaterial.createElement('div', { ...props, ref }, children));
  const ButtonMock = ({
    children, startIcon, color, variant, size, ...props
  }) => (
    ReactForMaterial.createElement('button', props, startIcon, children)
  );
  const TypographyMock = ({
    children, variant, color, gutterBottom, paragraph, ...props
  }) => ReactForMaterial.createElement('span', props, children);
  const DialogContentMock = ({ children, dividers, ...props }) => (
    ReactForMaterial.createElement('div', props, children)
  );
  const FormControlLabelMock = ({ control, label }) => (
    ReactForMaterial.createElement('label', null, control, label)
  );
  const CheckboxMock = ({ checked, onChange, ...props }) => (
    ReactForMaterial.createElement('input', {
      type: 'checkbox', checked, onChange, ...props
    })
  );
  return {
    Box: BoxMock,
    Button: ButtonMock,
    Checkbox: CheckboxMock,
    CircularProgress: () => ReactForMaterial.createElement('span', null, 'loading'),
    Dialog: DialogMock,
    DialogActions: element('div'),
    DialogContent: DialogContentMock,
    DialogTitle: element('h3'),
    FormControlLabel: FormControlLabelMock,
    IconButton: element('button'),
    Paper: element('div'),
    TextField: TextFieldMock,
    Typography: TypographyMock,
    makeStyles: () => () => ({
      checkerboard: 'checkerboard',
      signaturePreview: 'signaturePreview'
    }),
  };
});
jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  return {
    Alert: ({ children, action, severity }) => ReactForLab.createElement(
      'div', { role: 'alert', 'data-severity': severity }, children, action
    )
  };
});

const savedSignature = {
  hasSignature: true,
  signatureName: 'Saved Reporter',
  signatureImage: 'data:image/png;base64,c2ln',
  mimeType: 'image/png',
  updatedAt: '2026-12-06 10:30:00'
};
const emptySignature = {
  hasSignature: false,
  signatureName: 'Example Reporter',
  signatureImage: null,
  mimeType: null,
  updatedAt: null
};

describe('DriverHistoryDocumentDialog shared signature workflow', () => {
  let container;
  let originalImage;
  let originalCanvasGetContext;
  let originalCanvasToDataUrl;
  let canvasHasInk;
  let canvasContext;

  beforeEach(() => {
    global.signatureDevBypass = false;
    mockPrintProfile = { id: 'synthetic-user-1', permissions: ['driver.sensitive.read'] };
    mockPrintProfileRevision = 0;
    mockRefreshPrintProfile.mockReset();
    mockRefreshPrintProfile.mockImplementation(async () => {
      mockPrintProfileRevision += 1;
      return mockPrintProfile;
    });
    mockPrintDialogClose.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    originalImage = global.Image;
    originalCanvasGetContext = HTMLCanvasElement.prototype.getContext;
    originalCanvasToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    canvasHasInk = false;
    canvasContext = {
      beginPath: jest.fn(),
      clearRect: jest.fn(() => { canvasHasInk = false; }),
      getImageData: jest.fn(() => {
        const data = new Uint8ClampedArray(640 * 240 * 4);
        if (canvasHasInk) data[3] = 255;
        return { data };
      }),
      lineTo: jest.fn(),
      moveTo: jest.fn(),
      stroke: jest.fn(() => { canvasHasInk = true; })
    };
    HTMLCanvasElement.prototype.getContext = jest.fn(() => canvasContext);
    HTMLCanvasElement.prototype.toDataURL = jest.fn(() => 'data:image/png;base64,c2ln');
    global.Image = class TestImage {
      set src(value) {
        this.naturalWidth = 64;
        this.naturalHeight = 32;
        setTimeout(() => { if (this.onload) this.onload(); }, 0);
      }
    };
    useLocalAccountProfile.mockReturnValue({
      profile: { fullname: 'Example Reporter', csrfToken: 'a'.repeat(64) }
    });
    useStandaloneErpAuth.mockReturnValue({ user: null });
    getUserSignature.mockResolvedValue(emptySignature);
    saveUserSignature.mockResolvedValue({ saved: true });
    deleteUserSignature.mockResolvedValue({ deleted: true });
    loadImageFile.mockResolvedValue({
      file: new File(['synthetic-source'], 'signature.png', { type: 'image/png' }),
      fileName: 'signature.png',
      mimeType: 'image/png',
      width: 64,
      height: 32,
      sourceBytes: 512,
      previewUrl: 'blob:scanner-preview',
      dataUri: 'data:image/png;base64,c2ln',
      payloadError: ''
    });
    processPerspectiveCrop.mockImplementation(async (sourceImage) => ({
      canvas: { width: sourceImage.width, height: sourceImage.height },
      fileName: sourceImage.fileName || 'signature-corrected.png',
      mimeType: sourceImage.mimeType,
      width: sourceImage.width,
      height: sourceImage.height,
      sourceBytes: 400
    }));
    createOptimizedSignatureDraft.mockImplementation(async (baseImage) => ({
      file: new File(['corrected'], 'signature.png', { type: 'image/png' }),
      fileName: 'signature-corrected.png',
      mimeType: 'image/png',
      width: 64,
      height: 32,
      sourceBytes: 400,
      previewUrl: 'blob:scanner-corrected',
      dataUri: baseImage.fileName === 'first.png'
        ? 'data:image/png;base64,Zmlyc3Q=' : 'data:image/png;base64,c2ln',
      payloadError: ''
    }));
    jest.clearAllMocks();
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    global.Image = originalImage;
    HTMLCanvasElement.prototype.getContext = originalCanvasGetContext;
    HTMLCanvasElement.prototype.toDataURL = originalCanvasToDataUrl;
    global.signatureDevBypass = false;
  });

  const renderDialog = (open = true) => {
    act(() => {
      ReactDOM.render(
        <DriverHistoryDocumentDialog
          open={open}
          driver={{ CODE: 'DRIVER-1', FULL_NAME: 'Driver Example' }}
          photoUrl="blob:synthetic-driver-photo"
          onClose={mockPrintDialogClose}
        />,
        container
      );
    });
  };

  const settle = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  };

  const openScanner = () => {
    const button = Array.from(container.querySelectorAll('button'))
      .find((item) => item.textContent.includes('เพิ่มรูปภาพลายเซ็น'));
    act(() => { Simulate.click(button); });
  };

  const chooseScannerFile = async (file, inputIndex = 0) => {
    const input = container.querySelectorAll('input[type="file"]')[inputIndex];
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    act(() => { Simulate.change(input); });
    await settle();
  };

  const confirmScannerImage = async () => {
    const nextButton = Array.from(container.querySelectorAll('button'))
      .find((item) => item.textContent.includes('ถัดไป'));
    await act(async () => { Simulate.click(nextButton); });
    await settle();
    const finalizeButton = Array.from(container.querySelectorAll('button'))
      .find((item) => item.textContent.includes('ตรวจสอบลายเซ็น'));
    await act(async () => { Simulate.click(finalizeButton); });
    await settle();
    const button = Array.from(container.querySelectorAll('button'))
      .find((item) => item.textContent.includes('ใช้ภาพนี้'));
    await act(async () => { Simulate.click(button); });
    await settle();
  };

  it('loads saved data but does not apply it to the document until the user chooses it', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    renderDialog();
    await settle();

    expect(getUserSignature).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('มีลายเซ็นที่บันทึกไว้แล้ว');
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1]).toMatchObject({
      signatureName: '', signatureDataUrl: ''
    });

    const useButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ใช้ลายเซ็นที่บันทึกไว้'));
    await act(async () => { Simulate.click(useButton); });
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1]).toMatchObject({
      signatureName: savedSignature.signatureName,
      signatureDataUrl: savedSignature.signatureImage
    });
    expect(saveUserSignature).not.toHaveBeenCalled();
  });

  it('shows a retryable error when GET fails instead of treating it as no saved signature', async () => {
    getUserSignature.mockRejectedValueOnce({ response: { status: 500 } })
      .mockResolvedValueOnce(savedSignature);
    renderDialog();
    await settle();

    expect(container.textContent).toContain('บริการลายเซ็นขัดข้อง');
    const retryButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ลองอีกครั้ง'));
    await act(async () => { Simulate.click(retryButton); });
    await settle();
    expect(getUserSignature).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('มีลายเซ็นที่บันทึกไว้แล้ว');
  });

  it('saves a validated draft with only the contract fields and applies it after confirmation', async () => {
    renderDialog();
    await settle();
    const file = new File(['synthetic-image-bytes'], 'signature.png', { type: 'image/png' });
    openScanner();
    await chooseScannerFile(file);
    await confirmScannerImage();
    const nameField = container.querySelector('input[aria-label="ชื่อ-นามสกุลใต้ลายเซ็น"]');
    act(() => { Simulate.change(nameField, { target: { value: 'Example Reporter' } }); });
    const saveButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('บันทึกและใช้ลายเซ็น'));
    await act(async () => { Simulate.click(saveButton); });

    expect(saveUserSignature).toHaveBeenCalledWith({
      signature_name: 'Example Reporter',
      signature_image: expect.stringMatching(/^data:image\/png;base64,/)
    }, 'a'.repeat(64));
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureName)
      .toBe('Example Reporter');
    expect(container.textContent).toContain('บันทึกและใช้ลายเซ็นกับเอกสารแล้ว');
  });

  it('applies a draft for one document without saving when persistence is unchecked', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    renderDialog();
    await settle();
    const editButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เปลี่ยนลายเซ็น'));
    act(() => { Simulate.click(editButton); });
    const file = new File(['synthetic-image-bytes'], 'signature.png', { type: 'image/png' });
    openScanner();
    await chooseScannerFile(file);
    await confirmScannerImage();
    const checkbox = container.querySelector('input[type="checkbox"]');
    act(() => { Simulate.change(checkbox, { target: { checked: false } }); });
    const nameField = container.querySelector('input[aria-label="ชื่อ-นามสกุลใต้ลายเซ็น"]');
    act(() => { Simulate.change(nameField, { target: { value: 'Example Reporter' } }); });
    const applyButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ใช้ลายเซ็นครั้งนี้'));
    await act(async () => { Simulate.click(applyButton); });

    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(container.textContent).toContain('กำลังใช้ลายเซ็นนี้กับเอกสารปัจจุบัน');
    expect(container.textContent).toContain('Saved Reporter');
    expect(container.textContent).toContain('มีลายเซ็นที่บันทึกไว้แล้ว');
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureName)
      .toBe('Example Reporter');
  });

  it('requires delete confirmation and clears applied data only after the API confirms', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    renderDialog();
    await settle();
    const applySaved = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ใช้ลายเซ็นที่บันทึกไว้'));
    await act(async () => { Simulate.click(applySaved); });
    const deleteButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ลบลายเซ็นที่บันทึกไว้'));
    act(() => { Simulate.click(deleteButton); });
    expect(deleteUserSignature).not.toHaveBeenCalled();
    const confirmButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยืนยันลบ'));
    await act(async () => { Simulate.click(confirmButton); });
    expect(deleteUserSignature).toHaveBeenCalledWith('a'.repeat(64));
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1]).toMatchObject({
      signatureName: '', signatureDataUrl: ''
    });
  });

  it('keeps the saved signature when delete fails', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    deleteUserSignature.mockRejectedValue({ response: { status: 403 } });
    renderDialog();
    await settle();
    const deleteButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ลบลายเซ็นที่บันทึกไว้'));
    act(() => { Simulate.click(deleteButton); });
    const confirmButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยืนยันลบ'));
    await act(async () => { Simulate.click(confirmButton); });

    expect(container.textContent).toContain('Saved Reporter');
    expect(container.textContent).toContain('ยืนยันคำขอไม่สำเร็จ');
    expect(container.querySelector('img[alt="ลายเซ็นที่บันทึกไว้"]')).not.toBeNull();
    expect(container.querySelectorAll('button').length).toBeGreaterThan(0);
  });

  it('does not persist or apply an image before scanner draft confirmation', async () => {
    renderDialog();
    await settle();
    openScanner();
    await chooseScannerFile(new File(['synthetic-image-bytes'], 'signature.png', {
      type: 'image/png'
    }));
    expect(container.querySelector('[data-testid="document-crop-editor"]')).not.toBeNull();
    expect(processPerspectiveCrop).not.toHaveBeenCalled();
    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureDataUrl)
      .toBe('');

    await confirmScannerImage();
    expect(processPerspectiveCrop).toHaveBeenCalledTimes(1);
    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureDataUrl)
      .toBe('');
  });

  it('preserves the prior signature draft when scanner acquisition is cancelled', async () => {
    loadImageFile
      .mockResolvedValueOnce({
        fileName: 'first.png',
        mimeType: 'image/png',
        width: 64,
        height: 32,
        sourceBytes: 512,
        previewUrl: 'blob:first',
        dataUri: 'data:image/png;base64,Zmlyc3Q=',
        payloadError: ''
      })
      .mockResolvedValueOnce({
        fileName: 'second.png',
        mimeType: 'image/png',
        width: 64,
        height: 32,
        sourceBytes: 512,
        previewUrl: 'blob:second',
        dataUri: 'data:image/png;base64,c2Vjb25k',
        payloadError: ''
      });
    renderDialog();
    await settle();

    openScanner();
    await chooseScannerFile(new File(['first'], 'first.png', { type: 'image/png' }));
    await confirmScannerImage();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureDataUrl)
      .toBe('');

    openScanner();
    await chooseScannerFile(new File(['second'], 'second.png', { type: 'image/png' }));
    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยกเลิก'));
    act(() => { Simulate.click(cancelButton); });
    await settle();

    expect(container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]').getAttribute('src'))
      .toBe('data:image/png;base64,Zmlyc3Q=');
    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureDataUrl)
      .toBe('');
    expect(releaseImageDraft).toHaveBeenCalled();
  });

  it('uses the single native image picker through the same validated draft flow', async () => {
    renderDialog();
    await settle();
    openScanner();
    const picker = container.querySelectorAll('input[type="file"]')[0];
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(1);
    expect(picker.getAttribute('capture')).toBeNull();
    const file = new File(['synthetic-camera-image'], 'camera.jpg', { type: 'image/jpeg' });
    await chooseScannerFile(file);
    await confirmScannerImage();

    expect(container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]')).not.toBeNull();
    expect(saveUserSignature).not.toHaveBeenCalled();
  });

  it('keeps the main signature preview non-interactive and requires a valid handwritten draft', async () => {
    renderDialog();
    await settle();
    expect(container.querySelector('canvas')).toBeNull();
    const handwritingButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เซ็นด้วยมือ'));
    act(() => { Simulate.click(handwritingButton); });
    expect(container.textContent).toContain('เซ็นลายเซ็นด้วยมือ');
    const confirmButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ใช้ลายเซ็นนี้'));
    expect(confirmButton.disabled).toBe(true);

    const canvas = container.querySelector('canvas[aria-label="พื้นที่เซ็นลายเซ็นด้วยมือ"]');
    canvas.getBoundingClientRect = () => ({
      left: 0, top: 0, right: 640, bottom: 240, width: 640, height: 240
    });
    act(() => {
      Simulate.mouseDown(canvas, { clientX: 20, clientY: 20 });
      Simulate.mouseMove(canvas, { clientX: 40, clientY: 40 });
      Simulate.mouseUp(canvas, { clientX: 40, clientY: 40 });
    });
    expect(confirmButton.disabled).toBe(false);

    act(() => { Simulate.click(confirmButton); });
    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(container.querySelector('.signaturePreview.checkerboard')).not.toBeNull();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].signatureDataUrl)
      .toBe('');
    expect(container.querySelector('canvas')).toBeNull();

    const nameField = container.querySelector('input[aria-label="ชื่อ-นามสกุลใต้ลายเซ็น"]');
    act(() => { Simulate.change(nameField, { target: { value: '   ' } }); });
    expect(container.textContent).toContain('กรุณากรอกชื่อ-นามสกุลใต้ลายเซ็น');
    const saveButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('บันทึกและใช้ลายเซ็น'));
    expect(saveButton.disabled).toBe(true);
    expect(saveUserSignature).not.toHaveBeenCalled();
  });

  it('preserves an imported draft when the handwritten dialog is cancelled or cleared', async () => {
    renderDialog();
    await settle();
    openScanner();
    await chooseScannerFile(new File(['synthetic-image-bytes'], 'signature.png', {
      type: 'image/png'
    }));
    await confirmScannerImage();
    const imported = container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]');
    expect(imported.getAttribute('src')).toBe('data:image/png;base64,c2ln');

    const handwritingButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เซ็นด้วยมือ'));
    act(() => { Simulate.click(handwritingButton); });
    const canvas = container.querySelector('canvas[aria-label="พื้นที่เซ็นลายเซ็นด้วยมือ"]');
    act(() => {
      Simulate.mouseDown(canvas, { clientX: 20, clientY: 20 });
      Simulate.mouseMove(canvas, { clientX: 40, clientY: 40 });
      Simulate.mouseUp(canvas, { clientX: 40, clientY: 40 });
    });
    const clearButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ล้างลายเซ็น'));
    act(() => { Simulate.click(clearButton); });
    expect(container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]')
      .getAttribute('src')).toBe('data:image/png;base64,c2ln');
    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยกเลิก'));
    act(() => { Simulate.click(cancelButton); });
    expect(container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]')
      .getAttribute('src')).toBe('data:image/png;base64,c2ln');
    expect(saveUserSignature).not.toHaveBeenCalled();
  });

  it('keeps the draft and the saved signature unchanged when save fails', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    saveUserSignature.mockRejectedValue({ response: { status: 500 } });
    renderDialog();
    await settle();
    const editButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เปลี่ยนลายเซ็น'));
    act(() => { Simulate.click(editButton); });
    const file = new File(['synthetic-image-bytes'], 'signature.png', { type: 'image/png' });
    openScanner();
    await chooseScannerFile(file);
    await confirmScannerImage();
    const saveButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('บันทึกและใช้ลายเซ็น'));
    await act(async () => { Simulate.click(saveButton); });

    expect(container.textContent).toContain('บริการลายเซ็นขัดข้อง');
    expect(container.querySelector('img[alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข"]')).not.toBeNull();
    expect(container.textContent).toContain('ลายเซ็นเดิมจะถูกลบและแทนที่');
    expect(container.textContent).not.toContain('บันทึกและใช้ลายเซ็นกับเอกสารแล้ว');
  });

  it('allows cancelling signature edits and removing an applied signature without deleting it', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    renderDialog();
    await settle();
    const applySaved = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ใช้ลายเซ็นที่บันทึกไว้'));
    act(() => { Simulate.click(applySaved); });
    const removeButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('นำลายเซ็นออกจากเอกสาร'));
    act(() => { Simulate.click(removeButton); });
    expect(deleteUserSignature).not.toHaveBeenCalled();
    expect(buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1]).toMatchObject({
      signatureName: '', signatureDataUrl: ''
    });

    const editButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('เปลี่ยนลายเซ็น'));
    act(() => { Simulate.click(editButton); });
    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยกเลิกการเปลี่ยนลายเซ็น'));
    act(() => { Simulate.click(cancelButton); });
    expect(container.textContent).toContain('มีลายเซ็นที่บันทึกไว้แล้ว');
    expect(container.textContent).not.toContain('บันทึกลายเซ็นไว้ใช้ครั้งถัดไป');
    expect(deleteUserSignature).not.toHaveBeenCalled();
  });

  it('offers account recovery after an unauthorized signature request', async () => {
    const recoverSession = jest.fn();
    useLocalAccountProfile.mockReturnValue({
      profile: { fullname: 'Example Reporter', csrfToken: 'a'.repeat(64) },
      recoverSession
    });
    getUserSignature.mockRejectedValue({ response: { status: 401 } });
    renderDialog();
    await settle();
    expect(container.textContent).toContain('เซสชันหมดอายุ');
    const recoveryButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('ยืนยันบัญชีใหม่'));
    await act(async () => { Simulate.click(recoveryButton); });
    expect(recoverSession).toHaveBeenCalledTimes(1);
  });

  it('does not call the signature API in Development Login Bypass mode', async () => {
    global.signatureDevBypass = true;
    renderDialog();
    await settle();
    expect(getUserSignature).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Development Login Bypass');
  });

  it('clears the prior account signature after account switch and logout', async () => {
    getUserSignature.mockResolvedValueOnce(savedSignature)
      .mockResolvedValueOnce({ ...savedSignature, signatureName: 'Other Account Reporter' });
    renderDialog();
    await settle();
    expect(container.textContent).toContain('Saved Reporter');

    useLocalAccountProfile.mockReturnValue({
      profile: { fullname: 'Other Account', csrfToken: 'b'.repeat(64) }
    });
    renderDialog();
    await settle();
    expect(container.textContent).toContain('Other Account Reporter');
    expect(container.textContent).not.toContain('Saved Reporter');

    useLocalAccountProfile.mockReturnValue({ profile: null });
    renderDialog();
    await settle();
    expect(container.textContent).not.toContain('Other Account Reporter');
    expect(container.textContent).toContain('ไม่พบ Microsoft Session');
  });

  it('clears dialog-specific signature state and reloads when reopened', async () => {
    getUserSignature.mockResolvedValue(savedSignature);
    renderDialog();
    await settle();
    expect(container.textContent).toContain('Saved Reporter');

    renderDialog(false);
    expect(container.textContent).not.toContain('Saved Reporter');
    getUserSignature.mockResolvedValue(emptySignature);
    renderDialog(true);
    await settle();

    expect(getUserSignature).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain('Saved Reporter');
    expect(container.textContent).toContain('ยังไม่มีลายเซ็น');
  });

  it('ignores a stale signature response from the previous account', async () => {
    let resolvePreviousAccount;
    getUserSignature.mockImplementationOnce(() => new Promise((resolve) => {
      resolvePreviousAccount = resolve;
    })).mockResolvedValueOnce({
      ...savedSignature,
      signatureName: 'Current Account Reporter'
    });
    renderDialog();

    useLocalAccountProfile.mockReturnValue({
      profile: { fullname: 'Current Account', csrfToken: 'b'.repeat(64) }
    });
    renderDialog();
    await settle();
    expect(container.textContent).toContain('Current Account Reporter');

    await act(async () => { resolvePreviousAccount(savedSignature); });
    await settle();
    expect(container.textContent).toContain('Current Account Reporter');
    expect(container.textContent).not.toContain('Saved Reporter');
  });

  it('waits for the updated preview before printing the applied signature', async () => {
    renderDialog();
    await settle();
    const iframe = container.querySelector('iframe');
    iframe.contentWindow.focus = jest.fn();
    iframe.contentWindow.scrollTo = jest.fn();
    iframe.contentWindow.print = jest.fn();
    act(() => { Simulate.load(iframe); });

    const file = new File(['synthetic-image-bytes'], 'signature.png', { type: 'image/png' });
    openScanner();
    await chooseScannerFile(file);
    await confirmScannerImage();
    const applyButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('บันทึกและใช้ลายเซ็น'));
    await act(async () => { Simulate.click(applyButton); });

    const printButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('พิมพ์ / บันทึก PDF'));
    expect(printButton.disabled).toBe(true);
    expect(iframe.getAttribute('srcdoc')).toContain('Example Reporter');
    act(() => { Simulate.load(iframe); });
    expect(printButton.disabled).toBe(false);
    await act(async () => {
      Simulate.click(printButton);
      await Promise.resolve();
    });
    expect(mockRefreshPrintProfile).toHaveBeenCalledTimes(1);
    expect(iframe.contentWindow.print).toHaveBeenCalledTimes(1);
  });

  it('does not print and clears the preview when refresh reports revoked sensitive permission', async () => {
    const onClose = mockPrintDialogClose;
    renderDialog();
    await settle();
    const iframe = container.querySelector('iframe');
    iframe.contentWindow.focus = jest.fn();
    iframe.contentWindow.scrollTo = jest.fn();
    iframe.contentWindow.print = jest.fn();
    act(() => { Simulate.load(iframe); });
    mockRefreshPrintProfile.mockImplementationOnce(async () => {
      mockPrintProfileRevision += 1;
      mockPrintProfile = { id: 'synthetic-user-1', permissions: ['driver.read'] };
      return mockPrintProfile;
    });
    const printButton = container.querySelector('[aria-label="Print driver history document"]');
    await act(async () => { Simulate.click(printButton); await Promise.resolve(); });
    expect(iframe.contentWindow.print).not.toHaveBeenCalled();
    expect(iframe.getAttribute('srcdoc')).toBe('');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cancels printing when permission is revoked while refresh is pending', async () => {
    renderDialog();
    await settle();
    const iframe = container.querySelector('iframe');
    iframe.contentWindow.focus = jest.fn();
    iframe.contentWindow.scrollTo = jest.fn();
    iframe.contentWindow.print = jest.fn();
    act(() => { Simulate.load(iframe); });
    let resolveRefresh;
    mockRefreshPrintProfile.mockReturnValueOnce(new Promise((resolve) => { resolveRefresh = resolve; }));
    const printButton = container.querySelector('[aria-label="Print driver history document"]');
    await act(async () => { Simulate.click(printButton); await Promise.resolve(); });
    await act(async () => {
      mockPrintProfile = { id: 'synthetic-user-1', permissions: ['driver.read'] };
      mockPrintProfileRevision += 1;
      resolveRefresh(mockPrintProfile);
      await Promise.resolve();
    });
    expect(iframe.contentWindow.print).not.toHaveBeenCalled();
    expect(iframe.getAttribute('srcdoc')).toBe('');
    expect(mockPrintDialogClose).toHaveBeenCalledTimes(1);
  });

  it('fails closed on temporary permission refresh failure and preserves the session profile', async () => {
    renderDialog();
    await settle();
    const iframe = container.querySelector('iframe');
    iframe.contentWindow.print = jest.fn();
    act(() => { Simulate.load(iframe); });
    mockRefreshPrintProfile.mockRejectedValueOnce(new Error('synthetic network failure'));
    const printButton = container.querySelector('[aria-label="Print driver history document"]');
    await act(async () => { Simulate.click(printButton); await Promise.resolve(); });
    expect(iframe.contentWindow.print).not.toHaveBeenCalled();
    expect(iframe.getAttribute('srcdoc')).toBe('');
    expect(mockPrintProfile.permissions).toContain('driver.sensitive.read');
  });

  it('cancels a pending print if the authenticated account changes during refresh', async () => {
    renderDialog();
    await settle();
    const iframe = container.querySelector('iframe');
    iframe.contentWindow.print = jest.fn();
    act(() => { Simulate.load(iframe); });
    let resolveRefresh;
    mockRefreshPrintProfile.mockReturnValueOnce(new Promise((resolve) => { resolveRefresh = resolve; }));
    const printButton = container.querySelector('[aria-label="Print driver history document"]');
    await act(async () => { Simulate.click(printButton); await Promise.resolve(); });
    await act(async () => {
      mockPrintProfile = { id: 'synthetic-user-2', permissions: ['driver.sensitive.read'] };
      resolveRefresh(mockPrintProfile);
      await Promise.resolve();
    });
    expect(iframe.contentWindow.print).not.toHaveBeenCalled();
    expect(mockPrintDialogClose).toHaveBeenCalledTimes(1);
  });

  it('provides document zoom controls without changing the generated document data', async () => {
    renderDialog();
    await settle();
    const initialScale = buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].previewScale;
    const zoomIn = container.querySelector('button[aria-label="ขยายเอกสาร"]');
    const zoomOut = container.querySelector('button[aria-label="ย่อเอกสาร"]');
    expect(zoomIn).not.toBeNull();
    expect(zoomOut).not.toBeNull();

    act(() => { Simulate.click(zoomIn); });
    const zoomedScale = buildDriverHistoryDocumentHtml.mock.calls.slice(-1)[0][1].previewScale;
    expect(zoomedScale).toBeGreaterThan(initialScale);
    expect(container.textContent).toContain('120%');

    act(() => { Simulate.click(zoomOut); });
    expect(container.textContent).toContain('100%');
  });
});
