/* global afterEach, beforeEach, describe, expect, it, jest */
/* eslint-disable react/prop-types */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { loadImageFile, releaseImageDraft } from 'src/utils/imageProcessing/imageLoader';
import {
  processPerspectiveCrop,
  releasePerspectiveBase
} from 'src/utils/imageProcessing/perspectiveTransform';
import { createOptimizedSignatureDraft } from 'src/utils/imageProcessing/imageEnhancement';
import DocumentScannerDialog from './DocumentScannerDialog';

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
    backgroundMode: 'original', inkMode: 'original'
  },
  createOptimizedSignatureDraft: jest.fn()
}));
jest.mock('./DocumentCropEditor', () => {
  const ReactForMock = jest.requireActual('react');
  return function MockCropEditor({
    onValidationChange, onPointsChange, points, cropMode
  }) {
    ReactForMock.useEffect(() => {
      onValidationChange({ valid: true, code: '' });
    }, [onValidationChange]);
    return ReactForMock.createElement('div', {
      'data-testid': 'crop-editor',
      'data-points': JSON.stringify(points),
      'data-crop-mode': cropMode,
      onClick: () => onPointsChange([
        { x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 },
        { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }
      ])
    });
  };
});
jest.mock('./ImageEnhancementStep', () => {
  const ReactForMock = jest.requireActual('react');
  return function MockImageEnhancementStep({ onBack, onFinalize }) {
    return ReactForMock.createElement('div', { 'data-testid': 'enhancement-step' }, [
      ReactForMock.createElement('button', { key: 'back', onClick: onBack }, 'กลับไปปรับขอบ'),
      ReactForMock.createElement('button', {
        key: 'finalize',
        onClick: () => onFinalize({
          backgroundMode: 'original', inkMode: 'original'
        })
      }, 'ตรวจสอบลายเซ็น')
    ]);
  };
});
jest.mock('react-feather', () => ({
  Image: () => null,
  RefreshCw: () => null,
  RotateCcw: () => null,
  RotateCw: () => null,
}));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag) => ({ children, ...props }) => (
    ReactForMaterial.createElement(tag, props, children)
  );
  return {
    Box: ({
      children, display, flexWrap, gridGap, mt, ...props
    }) => ReactForMaterial.createElement('div', props, children),
    Button: ({ children, startIcon, ...props }) => (
      ReactForMaterial.createElement('button', props, startIcon, children)
    ),
    IconButton: ({ children, ...props }) => (
      ReactForMaterial.createElement('button', props, children)
    ),
    Dialog: ({
      open, children, onClose, fullWidth, maxWidth, ...props
    }) => (open
      ? ReactForMaterial.createElement('section', {
        ...props,
        onKeyDown: (event) => { if (event.key === 'Escape') onClose(); }
      }, children)
      : null),
    DialogActions: element('footer'),
    DialogContent: element('main'),
    DialogTitle: element('h2'),
    Typography: ({
      children, gutterBottom, variant, color, ...props
    }) => ReactForMaterial.createElement('p', props, children),
    makeStyles: () => () => ({})
  };
});
jest.mock('@material-ui/lab', () => ({
  Alert: ({ children, action, severity }) => {
    const ReactForLab = jest.requireActual('react');
    return ReactForLab.createElement('div', { role: 'alert', 'data-severity': severity }, children, action);
  }
}));

describe('reusable DocumentScannerDialog Phase 2B workflow', () => {
  let container;
  let onClose;
  let onConfirm;
  const sourceResult = () => ({
    file: { name: 'scan.png' },
    fileName: 'scan.png',
    mimeType: 'image/png',
    width: 800,
    height: 600,
    sourceBytes: 2048,
    previewUrl: 'blob:source',
    dataUri: '',
    payloadError: ''
  });
  const processedResult = (dataUri = 'data:image/png;base64,c2ln') => ({
    ...sourceResult(),
    previewUrl: 'blob:processed',
    sourceBytes: 900,
    dataUri,
    payloadError: dataUri ? '' : 'Image exceeds the 1 MiB API limit.'
  });
  const baseResult = () => ({
    canvas: { width: 800, height: 600 },
    width: 800,
    height: 600,
    mimeType: 'image/png',
    fileName: 'scan.png',
    sourceBytes: 2048,
    originalWidth: 800,
    originalHeight: 600,
    originalBytes: 2048
  });
  const render = (open = true) => {
    act(() => {
      ReactDOM.render(
        <DocumentScannerDialog open={open} onClose={onClose} onConfirm={onConfirm} />,
        container
      );
    });
  };
  const settle = async () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const chooseFile = async (file, index = 0) => {
    const input = container.querySelectorAll('input[type="file"]')[index];
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    act(() => { Simulate.change(input); });
    await settle();
  };
  const button = (label) => Array.from(container.querySelectorAll('button'))
    .find((item) => item.textContent.includes(label));
  const finalize = async () => {
    await act(async () => { Simulate.click(button('ตรวจสอบลายเซ็น')); });
    await settle();
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    onClose = jest.fn();
    onConfirm = jest.fn();
    loadImageFile.mockReset().mockResolvedValue(sourceResult());
    processPerspectiveCrop.mockReset().mockResolvedValue(baseResult());
    createOptimizedSignatureDraft.mockReset().mockResolvedValue(processedResult());
    releaseImageDraft.mockClear();
  });
  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('uses one native picker without forcing camera-only acquisition', () => {
    render();
    const inputs = container.querySelectorAll('input[type="file"]');
    expect(inputs).toHaveLength(1);
    expect(inputs[0].accept).toContain('image/png');
    expect(inputs[0].getAttribute('capture')).toBeNull();
    expect(button('เพิ่มรูปภาพลายเซ็น')).toBeTruthy();
    expect(container.textContent).toContain('50 MiB');
  });

  it('moves from capture through crop and processed preview before confirming a draft', async () => {
    render();
    const file = new File(['image'], 'scan.png', { type: 'image/png' });
    await chooseFile(file);
    expect(loadImageFile).toHaveBeenCalledWith(file, expect.objectContaining({
      signal: expect.any(Object), includeDataUri: false
    }));
    expect(container.querySelector('[data-testid="crop-editor"]')).not.toBeNull();
    expect(button('ถัดไป')).toBeTruthy();

    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    expect(processPerspectiveCrop).toHaveBeenCalledWith(
      expect.objectContaining({ previewUrl: 'blob:source' }),
      expect.any(Array), 0, expect.any(Object)
    );
    expect(container.querySelector('[data-testid="enhancement-step"]')).not.toBeNull();
    expect(createOptimizedSignatureDraft).not.toHaveBeenCalled();
    await finalize();
    expect(container.querySelector('img').getAttribute('src')).toBe('blob:processed');
    expect(container.textContent).toContain('ภาพต้นฉบับ:');
    expect(container.textContent).toContain('หลังปรับขนาด:');
    expect(onConfirm).not.toHaveBeenCalled();

    await act(async () => { Simulate.click(button('กลับไปปรับขอบ')); });
    expect(container.querySelector('[data-testid="crop-editor"]')).not.toBeNull();
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    await finalize();
    await act(async () => { Simulate.click(button('ใช้ภาพนี้')); });
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      dataUri: 'data:image/png;base64,c2ln', mimeType: 'image/png'
    }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts with a valid manual crop and exposes no automatic detection UI', async () => {
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    expect(container.querySelector('[data-testid="crop-editor"]').getAttribute('data-points'))
      .toBe(JSON.stringify([
        { x: 0.035, y: 0.035 }, { x: 0.965, y: 0.035 },
        { x: 0.965, y: 0.965 }, { x: 0.035, y: 0.965 }
      ]));
    expect(container.querySelector('[data-testid="crop-tools"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="ตรวจจับขอบเอกสารอีกครั้ง"]')).toBeNull();
    expect(button('ถัดไป').disabled).toBe(false);
  });

  it('keeps three crop tools, resets the crop in the current orientation and retains crop mode', async () => {
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    const toolGroup = container.querySelector('[data-testid="crop-tools"]');
    expect(Array.from(toolGroup.querySelectorAll('button')).map((item) => item.textContent))
      .toEqual(['หมุนซ้าย', 'หมุนขวา', 'รีเซ็ต']);
    await act(async () => { Simulate.click(toolGroup.querySelectorAll('button')[1]); });
    await act(async () => { Simulate.click(container.querySelectorAll('[aria-pressed]')[1]); });
    await act(async () => { Simulate.click(container.querySelector('[data-testid="crop-editor"]')); });
    await act(async () => { Simulate.click(toolGroup.querySelectorAll('button')[2]); });
    const editor = container.querySelector('[data-testid="crop-editor"]');
    expect(editor.getAttribute('data-points')).toBe(JSON.stringify([
      { x: 0.035, y: 0.035 }, { x: 0.965, y: 0.035 },
      { x: 0.965, y: 0.965 }, { x: 0.035, y: 0.965 }
    ]));
    expect(editor.getAttribute('data-crop-mode')).toBe('rectangle');
    expect(container.querySelector('[data-testid="crop-mode-descriptions"]')
      .textContent).toBe('ครอปสี่เหลี่ยม: ใช้ตัดภาพให้ได้ขอบตรงปรับมุมอิสระ: ใช้แก้ภาพที่ถ่ายเอียง');
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    expect(processPerspectiveCrop).toHaveBeenLastCalledWith(
      expect.any(Object), expect.any(Array), 90, expect.any(Object)
    );
  });

  it('blocks an oversized processed result and permits returning to crop editing', async () => {
    createOptimizedSignatureDraft.mockResolvedValueOnce(processedResult(''));
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    await finalize();
    expect(container.textContent).toContain('1 MiB');
    expect(button('ใช้ภาพนี้').disabled).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
    await act(async () => { Simulate.click(button('ปรับภาพอีกครั้ง')); });
    expect(container.querySelector('[data-testid="enhancement-step"]')).not.toBeNull();
  });

  it('keeps errors retryable without replacing the source image', async () => {
    processPerspectiveCrop.mockRejectedValueOnce(new Error('Transform failed'));
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    expect(container.textContent).toContain('Transform failed');
    expect(container.querySelector('[data-testid="crop-editor"]')).not.toBeNull();
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    await finalize();
    expect(container.querySelector('img')).not.toBeNull();
  });

  it('cancels without confirming and releases both source and processed resources', async () => {
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    await finalize();
    await act(async () => { Simulate.click(button('ยกเลิก')); });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    render(false);
    await settle();
    expect(releaseImageDraft).toHaveBeenCalledWith(
      expect.objectContaining({ previewUrl: 'blob:source' })
    );
    expect(releaseImageDraft).toHaveBeenCalledWith(
      expect.objectContaining({ previewUrl: 'blob:processed' })
    );
    expect(releasePerspectiveBase).toHaveBeenCalledWith(
      expect.objectContaining({ canvas: expect.any(Object) })
    );
  });

  it('ignores a late optimized result after cancellation without confirming the draft', async () => {
    let resolveEncoding;
    createOptimizedSignatureDraft.mockImplementationOnce(() => new Promise((resolve) => {
      resolveEncoding = resolve;
    }));
    render();
    await chooseFile(new File(['image'], 'scan.png', { type: 'image/png' }));
    await act(async () => { Simulate.click(button('ถัดไป')); });
    await settle();
    await act(async () => { Simulate.click(button('ตรวจสอบลายเซ็น')); });
    await settle();
    expect(container.textContent).toContain('กำลังปรับปรุงและบันทึกภาพลายเซ็น');
    await act(async () => { Simulate.click(button('ยกเลิก')); });
    await act(async () => {
      resolveEncoding(processedResult());
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(releaseImageDraft).toHaveBeenCalledWith(
      expect.objectContaining({ previewUrl: 'blob:processed' })
    );
  });

  it('releases stale image results after cancellation', async () => {
    let resolveSource;
    loadImageFile.mockImplementationOnce(() => new Promise((resolve) => {
      resolveSource = resolve;
    }));
    render();
    const file = new File(['image'], 'scan.png', { type: 'image/png' });
    const input = container.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    act(() => { Simulate.change(input); });
    act(() => { Simulate.click(button('ยกเลิก')); });
    await act(async () => { resolveSource(sourceResult()); });
    expect(releaseImageDraft).toHaveBeenCalledWith(
      expect.objectContaining({ previewUrl: 'blob:source' })
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
