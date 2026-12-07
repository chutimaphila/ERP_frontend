/* global describe, expect, it, jest */
import {
  bilinearSample,
  calculateInteractiveDimensions,
  drawRotatedSource,
  MAX_INTERACTIVE_IMAGE_EDGE,
  optimizeOutputCanvas,
  warpImageData
} from './perspectiveTransform';
import {
  calculateOutputDimensions,
  createDefaultCrop,
  createInverseHomography,
  mapPointThroughHomography
} from './documentGeometry';

function makeGradient(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = ((y * width) + x) * 4;
      data[offset] = x * 10;
      data[offset + 1] = y * 10;
      data[offset + 2] = 60;
      data[offset + 3] = 255;
    }
  }
  return data;
}

describe('perspective correction sampling', () => {
  it('bounds the editable perspective-corrected base to 1200 pixels without upscaling', () => {
    expect(calculateInteractiveDimensions(4000, 2000)).toEqual({ width: 1200, height: 600 });
    expect(calculateInteractiveDimensions(800, 400)).toEqual({ width: 800, height: 400 });
    expect(MAX_INTERACTIVE_IMAGE_EDGE).toBe(1200);
    expect(() => calculateInteractiveDimensions(0, 1)).toThrow(
      'Interactive image dimensions are invalid.'
    );
  });

  it('preserves pixels for an identity rectangular transform', async () => {
    const source = makeGradient(2, 2);
    const result = await warpImageData(source, 2, 2, createDefaultCrop(0), 2, 2);
    expect(Array.from(result.data)).toEqual(Array.from(source));
  });

  it('maps a deterministic perspective trapezoid into a rectangular output', async () => {
    const source = makeGradient(10, 10);
    const trapezoid = [
      { x: 0.2, y: 0.1 }, { x: 0.8, y: 0.2 },
      { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.8 }
    ];
    const output = await warpImageData(source, 10, 10, trapezoid, 4, 4);
    const centerOffset = ((1 * 4) + 1) * 4;
    const inverse = createInverseHomography(trapezoid);
    const sourcePoint = mapPointThroughHomography(inverse, { x: 0.375, y: 0.375 });
    const expectedPixel = bilinearSample(
      source,
      10,
      10,
      (sourcePoint.x * 10) - 0.5,
      (sourcePoint.y * 10) - 0.5
    );
    expect(output.width).toBe(4);
    expect(output.height).toBe(4);
    expect(Math.abs(output.data[centerOffset] - expectedPixel[0])).toBeLessThan(1);
    expect(Math.abs(output.data[centerOffset + 1] - expectedPixel[1])).toBeLessThan(1);
  });

  it('uses premultiplied alpha to avoid color fringes near transparent pixels', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 0,
      0, 0, 255, 255
    ]);
    expect(bilinearSample(pixels, 2, 1, 0.5, 0)).toEqual([0, 0, 255, 127.5]);
  });

  it('honors chunk cancellation and reports progress', async () => {
    const controller = new AbortController();
    const progress = jest.fn(() => controller.abort());
    await expect(warpImageData(
      makeGradient(10, 10), 10, 10, createDefaultCrop(), 10, 10,
      { signal: controller.signal, rowsPerChunk: 1, onProgress: progress }
    )).rejects.toMatchObject({ name: 'AbortError' });
    expect(progress).toHaveBeenCalledTimes(1);
  });

  it('rotates from the original pixels in quarter-turn increments', () => {
    const originalCreateElement = document.createElement;
    const context = {
      translate: jest.fn(),
      rotate: jest.fn(),
      drawImage: jest.fn()
    };
    document.createElement = jest.fn(() => ({
      getContext: () => context
    }));
    try {
      const clockwise = drawRotatedSource({}, 2, 3, 90);
      expect(clockwise.width).toBe(3);
      expect(clockwise.height).toBe(2);
      expect(context.translate).toHaveBeenCalledWith(3, 0);
      expect(context.rotate).toHaveBeenCalledWith(Math.PI / 2);
      const counterClockwise = drawRotatedSource({}, 2, 3, 270);
      expect(counterClockwise.width).toBe(3);
      expect(counterClockwise.height).toBe(2);
      expect(context.translate).toHaveBeenLastCalledWith(0, 2);
      expect(context.rotate).toHaveBeenLastCalledWith(-Math.PI / 2);
      expect(context.drawImage).toHaveBeenCalledTimes(2);
    } finally {
      document.createElement = originalCreateElement;
    }
  });

  it('caps transformed image dimensions to the existing backend limits', () => {
    const output = calculateOutputDimensions(createDefaultCrop(0), 12000, 12000);
    expect(output.width).toBeLessThanOrEqual(12000);
    expect(output.height).toBeLessThanOrEqual(12000);
    expect(output.width * output.height).toBeLessThanOrEqual(8000000);
  });

  it('optimizes JPEG output to the target size while preserving bounded dimensions', async () => {
    const originalCreateElement = document.createElement;
    document.createElement = jest.fn(() => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: jest.fn() }),
      toBlob(callback, type, quality) {
        const bytes = Math.round(42 * 1024 + ((0.9 - (quality || 0.9)) * 1000));
        callback(new Blob([new Uint8Array(bytes)], { type }));
      }
    }));
    try {
      const optimized = await optimizeOutputCanvas({
        width: 2000,
        height: 1000,
        toBlob: (callback, type) => callback(new Blob([
          new Uint8Array(1500 * 1024)
        ], { type }))
      }, 'image/jpeg');
      expect(optimized.width).toBe(1200);
      expect(optimized.height).toBe(600);
      expect(optimized.blob.type).toBe('image/jpeg');
      expect(optimized.blob.size).toBeLessThanOrEqual(50 * 1024);
    } finally {
      document.createElement = originalCreateElement;
    }
  });

  it('keeps transparent output in PNG format during size optimization', async () => {
    const originalCreateElement = document.createElement;
    document.createElement = jest.fn(() => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: jest.fn() }),
      toBlob(callback, type) {
        callback(new Blob([new Uint8Array(44 * 1024)], { type }));
      }
    }));
    try {
      const optimized = await optimizeOutputCanvas({
        width: 1800,
        height: 1200,
        toBlob: (callback, type) => callback(new Blob([
          new Uint8Array(2 * 1024 * 1024)
        ], { type }))
      }, 'image/png');
      expect(optimized.blob.type).toBe('image/png');
      expect(optimized.blob.size).toBe(44 * 1024);
      expect(optimized.width).toBe(1200);
      expect(optimized.height).toBe(800);
    } finally {
      document.createElement = originalCreateElement;
    }
  });

  it('does not re-encode an image that is already below the size target', async () => {
    const originalCreateElement = document.createElement;
    document.createElement = jest.fn(() => {
      throw new Error('Small files should not be resized.');
    });
    try {
      const optimized = await optimizeOutputCanvas({
        width: 2000,
        height: 1000,
        toBlob: (callback, type) => callback(new Blob([
          new Uint8Array(40 * 1024)
        ], { type }))
      }, 'image/jpeg');
      expect(optimized.blob.size).toBe(40 * 1024);
      expect(optimized.width).toBe(2000);
      expect(document.createElement).not.toHaveBeenCalled();
    } finally {
      document.createElement = originalCreateElement;
    }
  });
});
