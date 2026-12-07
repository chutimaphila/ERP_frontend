/* global afterEach, beforeEach, describe, expect, it, jest */
import {
  loadImageFile,
  MAX_SIGNATURE_IMAGE_BYTES,
  MAX_SOURCE_IMAGE_BYTES,
  releaseImageDraft
} from './imageLoader';

function pngBytes(width = 640, height = 480, length = 36) {
  const bytes = new Uint8Array(length);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(bytes.buffer);
  view.setUint32(12, 0x49484452);
  view.setUint32(16, width);
  view.setUint32(20, height);
  bytes.set([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130], length - 12);
  return bytes;
}

function jpegBytes(width = 640, height = 480) {
  return new Uint8Array([
    255, 216, 255, 192, 0, 17, 8,
    Math.floor(height / 256), height % 256,
    Math.floor(width / 256), width % 256,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 217
  ]);
}

function makeFile(bytes = pngBytes(), name = 'scan.png', type = 'image/png') {
  return new File([bytes], name, { type });
}

describe('safe document image loading', () => {
  let originalCreateImageBitmap;
  let originalCreateObjectURL;
  let originalRevokeObjectURL;

  beforeEach(() => {
    originalCreateImageBitmap = global.createImageBitmap;
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    global.createImageBitmap = jest.fn(async (file, options) => {
      let width = 640;
      let height = 480;
      if (options.resizeWidth && options.resizeWidth < width) {
        height = Math.round((height * options.resizeWidth) / width);
        width = options.resizeWidth;
      }
      if (file.name === 'camera.png') {
        width = options.resizeWidth || 8000;
        height = options.resizeWidth ? 1920 : 6000;
      }
      return { width, height, close: jest.fn() };
    });
    URL.createObjectURL = jest.fn(() => 'blob:document-scan');
    URL.revokeObjectURL = jest.fn();
  });

  afterEach(() => {
    if (originalCreateImageBitmap === undefined) delete global.createImageBitmap;
    else global.createImageBitmap = originalCreateImageBitmap;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('validates PNG, reads it once, and releases its temporary object URL', async () => {
    const result = await loadImageFile(makeFile());
    expect(result).toMatchObject({
      mimeType: 'image/png',
      width: 640,
      height: 480,
      previewUrl: 'blob:document-scan',
      payloadError: ''
    });
    expect(result.dataUri).toMatch(/^data:image\/png;base64,/);
    expect(global.createImageBitmap).toHaveBeenCalledWith(
      expect.any(File), { imageOrientation: 'from-image' }
    );
    releaseImageDraft(result);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:document-scan');
  });

  it('supports JPEG and source-only loading without Base64 allocation', async () => {
    const jpeg = await loadImageFile(makeFile(jpegBytes(), 'scan.jpg', 'image/jpeg'));
    expect(jpeg.mimeType).toBe('image/jpeg');
    expect(jpeg.dataUri).toMatch(/^data:image\/jpeg;base64,/);
    const source = await loadImageFile(makeFile(), { includeDataUri: false });
    expect(source.dataUri).toBe('');
    expect(source.payloadError).toBe('');
    expect(source.file).toBeInstanceOf(File);
  });

  it('rejects unsupported or mismatched image data before creating a preview', async () => {
    await expect(loadImageFile(makeFile(pngBytes(), 'bad.svg', 'image/svg+xml')))
      .rejects.toThrow();
    await expect(loadImageFile(makeFile(new Uint8Array(32))))
      .rejects.toThrow('The file is not a valid PNG or JPEG image.');
    await expect(loadImageFile(makeFile(jpegBytes(), 'bad.png', 'image/png')))
      .rejects.toThrow('The file is not a valid PNG or JPEG image.');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('enforces source dimensions, byte limits, and complete image endings', async () => {
    await expect(loadImageFile(makeFile(pngBytes(8000, 7000))))
      .rejects.toThrow('Source image exceeds the 48 million pixel safety limit.');
    await expect(loadImageFile(makeFile(pngBytes(30001, 1))))
      .rejects.toThrow('Source image dimension exceeds the 30000 pixel safety limit.');
    await expect(loadImageFile(makeFile(new Uint8Array(4))))
      .rejects.toThrow('The file is not a valid PNG or JPEG image.');
    const truncated = pngBytes();
    truncated[35] = 0;
    await expect(loadImageFile(makeFile(truncated)))
      .rejects.toThrow('The image file is incomplete or damaged.');
    await expect(loadImageFile({
      name: 'large.png',
      type: 'image/png',
      size: MAX_SOURCE_IMAGE_BYTES + 1,
      slice: jest.fn()
    })).rejects.toThrow('Source image exceeds the 50 MiB safety limit.');
  });

  it('reports oversized API payloads but still allows source preview', async () => {
    const largeBytes = pngBytes(640, 480, MAX_SIGNATURE_IMAGE_BYTES + 1);
    const result = await loadImageFile(makeFile(largeBytes));
    expect(result.dataUri).toBe('');
    expect(result.payloadError).toContain('1 MiB');
    expect(result.previewUrl).toBe('blob:document-scan');
  });

  it('does not leak a preview URL when a request is cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(loadImageFile(makeFile(), { signal: controller.signal }))
      .rejects.toMatchObject({ name: 'AbortError' });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('accepts a 48 MP source and downsamples it for the crop editor', async () => {
    const originalCreateElement = document.createElement;
    const context = { drawImage: jest.fn() };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toBlob: (callback, type) => callback(new Blob([new Uint8Array(40 * 1024)], { type }))
    };
    document.createElement = jest.fn(() => canvas);
    try {
      const originalBytes = 24 * 1024 * 1024;
      const cameraBytes = new Uint8Array(originalBytes);
      cameraBytes.set(pngBytes(8000, 6000).slice(0, 24));
      cameraBytes.set([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130], originalBytes - 12);
      const result = await loadImageFile(
        makeFile(cameraBytes, 'camera.png'), { includeDataUri: false }
      );
      expect(result).toMatchObject({
        originalWidth: 8000,
        originalHeight: 6000,
        width: 2560,
        height: 1920,
        sourceBytes: 40 * 1024
      });
      expect(result.originalBytes).toBe(originalBytes);
      expect(result.originalBytes).toBeGreaterThan(20 * 1024 * 1024);
      expect(result.file.size).toBe(40 * 1024);
      expect(global.createImageBitmap).toHaveBeenCalledWith(
        expect.any(File), expect.objectContaining({ resizeWidth: 2560, resizeQuality: 'high' })
      );
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:document-scan');
      releaseImageDraft(result);
    } finally {
      document.createElement = originalCreateElement;
    }
  });
});
