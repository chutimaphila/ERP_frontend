/* global afterEach, describe, expect, it, jest */
import {
  calculateImageDimensions,
  compressInspectionImage,
  IMAGE_COMPRESSION_DEFAULTS,
  validateImageFile
} from './imageCompression';

const originalCreateImageBitmap = window.createImageBitmap;

describe('inspection image compression', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    if (originalCreateImageBitmap === undefined) delete window.createImageBitmap;
    else window.createImageBitmap = originalCreateImageBitmap;
  });

  it('validates non-empty supported images and enforces the input size limit', () => {
    expect(validateImageFile({ size: 100, type: 'image/png' })).toBe(true);
    expect(() => validateImageFile({ size: 0, type: 'image/png' }))
      .toThrow(expect.objectContaining({ code: 'EMPTY_IMAGE' }));
    expect(() => validateImageFile({ size: 100, type: 'application/pdf' }))
      .toThrow(expect.objectContaining({ code: 'UNSUPPORTED_IMAGE_TYPE' }));
    expect(() => validateImageFile({ size: 11, type: 'image/jpeg' }, 10))
      .toThrow(expect.objectContaining({ code: 'IMAGE_TOO_LARGE' }));
  });

  it('preserves aspect ratio, constrains the longest edge and does not upscale', () => {
    expect(calculateImageDimensions(4000, 2000, 1280)).toEqual({ width: 1280, height: 640 });
    expect(calculateImageDimensions(640, 480, 1280)).toEqual({ width: 640, height: 480 });
  });

  it('re-encodes a decoded image and returns compressed JPEG metadata', async () => {
    const close = jest.fn();
    window.createImageBitmap = jest.fn().mockResolvedValue({ width: 2400, height: 1200, close });
    const context = { fillRect: jest.fn(), drawImage: jest.fn(), fillStyle: '' };
    const canvas = {
      width: 0,
      height: 0,
      getContext: jest.fn(() => context),
      toBlob: jest.fn((callback) => callback(new Blob([new Uint8Array(100)])))
    };
    const createElement = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag) => (
      tag === 'canvas' ? canvas : createElement(tag)
    ));

    const result = await compressInspectionImage({
      name: 'evidence.png', size: 2000, type: 'image/png'
    });

    expect(result).toMatchObject({
      fileName: 'evidence.jpg', mimeType: 'image/jpeg', size: 100, width: 1280, height: 640
    });
    expect(window.createImageBitmap).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'evidence.png' }), { imageOrientation: 'from-image' }
    );
    expect(context.drawImage).toHaveBeenCalledTimes(1);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.75);
    expect(close).toHaveBeenCalledTimes(1);
    expect(IMAGE_COMPRESSION_DEFAULTS.maxLongestEdge).toBe(1280);
  });

  it('reports failed canvas compression without returning the original file as success', async () => {
    window.createImageBitmap = jest.fn().mockResolvedValue({ width: 800, height: 600 });
    const canvas = {
      getContext: jest.fn(() => ({ fillRect: jest.fn(), drawImage: jest.fn() })),
      toBlob: jest.fn((callback) => callback(null))
    };
    const createElement = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tag) => (
      tag === 'canvas' ? canvas : createElement(tag)
    ));
    await expect(compressInspectionImage({
      name: 'evidence.jpg', size: 2000, type: 'image/jpeg'
    })).rejects.toMatchObject({ code: 'CANVAS_COMPRESSION_FAILED' });
  });
});
