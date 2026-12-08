/* global afterEach, beforeEach, describe, expect, it, jest */
import {
  createOptimizedSignatureDraft,
  enhanceSignatureImageData
} from './imageEnhancement';
import { loadImageFile } from './imageLoader';
import { MAX_INTERACTIVE_IMAGE_EDGE, optimizeOutputCanvas } from './perspectiveTransform';

jest.mock('./imageLoader', () => ({ loadImageFile: jest.fn() }));
jest.mock('./perspectiveTransform', () => ({
  MAX_INTERACTIVE_IMAGE_EDGE: 1200,
  optimizeOutputCanvas: jest.fn()
}));

function imageData(pixels, width = pixels.length / 4, height = 1) {
  return { data: new Uint8ClampedArray(pixels), width, height };
}

function pixel(result, index = 0) {
  const offset = index * 4;
  return Array.from(result.data.slice(offset, offset + 4));
}

function coloredPaperFixture(paper, ink) {
  const [paperRed, paperGreen, paperBlue] = paper;
  const [inkRed, inkGreen, inkBlue] = ink;
  const width = 64;
  const height = 64;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = ((y * width) + x) * 4;
      const shade = Math.floor((y / (height - 1)) * 10);
      data[offset] = Math.max(0, paperRed - shade);
      data[offset + 1] = Math.max(0, paperGreen - shade);
      data[offset + 2] = Math.max(0, paperBlue - shade);
      data[offset + 3] = 255;
    }
  }
  for (let y = 8; y < 56; y += 1) {
    const offset = ((y * width) + 20) * 4;
    data[offset] = inkRed;
    data[offset + 1] = inkGreen;
    data[offset + 2] = inkBlue;
  }
  const faintOffset = ((32 * width) + 40) * 4;
  data[faintOffset] = Math.round((paperRed * 0.8) + (inkRed * 0.2));
  data[faintOffset + 1] = Math.round((paperGreen * 0.8) + (inkGreen * 0.2));
  data[faintOffset + 2] = Math.round((paperBlue * 0.8) + (inkBlue * 0.2));
  return {
    data, width, height, strokeOffset: ((32 * width) + 20)
  };
}

describe('signature image enhancement combinations', () => {
  it('preserves the perspective-corrected image and its colors by default', () => {
    const source = imageData([30, 90, 180, 255, 240, 230, 200, 255]);
    const result = enhanceSignatureImageData(source);
    expect(pixel(result, 0)).toEqual([30, 90, 180, 255]);
    expect(pixel(result, 1)).toEqual([240, 230, 200, 255]);
    expect(result.data).not.toBe(source.data);
    expect(result.hasTransparency).toBe(false);
    expect(MAX_INTERACTIVE_IMAGE_EDGE).toBe(1200);
  });

  it.each([
    ['white paper', [245, 245, 245]],
    ['green paper', [130, 180, 130]],
    ['yellow paper', [235, 220, 180]]
  ])('keeps the original background and creates opaque black-and-white ink on %s',
    (name, paper) => {
      const source = coloredPaperFixture(paper, [28, 65, 180]);
      const result = enhanceSignatureImageData(source, { inkMode: 'blackWhite' });
      const paperPixel = pixel(result, (4 * source.width) + 4);
      expect(paperPixel.slice(0, 3).every((channel) => channel === 255)).toBe(true);
      expect(paperPixel[3]).toBe(255);
      expect(pixel(result, source.strokeOffset)).toEqual([0, 0, 0, 255]);
      expect(result.hasTransparency).toBe(false);
    });

  it.each([
    ['white paper', [245, 245, 245]],
    ['green paper', [130, 180, 130]],
    ['yellow paper', [235, 220, 180]]
  ])('removes %s while preserving blue ink RGB and retaining faint strokes',
    (name, paper) => {
      const source = coloredPaperFixture(paper, [28, 65, 180]);
      const result = enhanceSignatureImageData(source, { backgroundMode: 'transparent' });
      expect(pixel(result, (4 * source.width) + 4)[3]).toBe(0);
      expect(pixel(result, source.strokeOffset)).toEqual([28, 65, 180, 255]);
      expect(pixel(result, (32 * source.width) + 40)[3]).toBeGreaterThan(0);
      expect(pixel(result, (32 * source.width) + 40)[3]).toBeLessThan(255);
      expect(result.hasTransparency).toBe(true);
    });

  it('makes black transparent output from green paper without flattening alpha', () => {
    const source = coloredPaperFixture([130, 180, 130], [28, 65, 180]);
    const result = enhanceSignatureImageData(source, {
      backgroundMode: 'transparent', inkMode: 'blackWhite'
    });
    expect(pixel(result, (4 * source.width) + 4)).toEqual([255, 255, 255, 0]);
    expect(pixel(result, source.strokeOffset)).toEqual([0, 0, 0, 255]);
    expect(pixel(result, (32 * source.width) + 40)[3]).toBeGreaterThan(0);
    expect(result.hasTransparency).toBe(true);
  });

  it('supports black ink, blue ink, thin strokes, and preserves faint transparent pixels', () => {
    [[20, 20, 20], [30, 70, 190]].forEach((ink) => {
      const source = coloredPaperFixture([235, 220, 180], ink);
      const result = enhanceSignatureImageData(source, {
        backgroundMode: 'transparent', inkMode: 'blackWhite'
      });
      expect(pixel(result, source.strokeOffset).slice(0, 3)).toEqual([0, 0, 0]);
      expect(pixel(result, source.strokeOffset)[3]).toBeGreaterThan(0);
      expect(pixel(result, (32 * source.width) + 40)[3]).toBeGreaterThan(0);
    });

    const existingPng = imageData([0, 0, 0, 0, 32, 75, 190, 92], 2, 1);
    const preservedOriginalPng = enhanceSignatureImageData(existingPng, {
      backgroundMode: 'original'
    });
    expect(pixel(preservedOriginalPng, 1)).toEqual([32, 75, 190, 92]);
    expect(preservedOriginalPng.hasTransparency).toBe(true);

    const existingResult = enhanceSignatureImageData(existingPng, {
      backgroundMode: 'transparent'
    });
    expect(pixel(existingResult, 1)).toEqual([32, 75, 190, 92]);
    expect(existingResult.hasTransparency).toBe(true);
  });

  it('rejects invalid pixel data', () => {
    expect(() => enhanceSignatureImageData({ data: [1], width: 1, height: 1 }))
      .toThrow('Signature image pixels are invalid.');
    expect(() => enhanceSignatureImageData({
      data: new Uint8ClampedArray(8), width: 1, height: 1
    })).toThrow('Signature image pixels are invalid.');
  });
});

describe('final signature encoding', () => {
  const originalCreateElement = document.createElement;
  let canvas;
  let context;

  beforeEach(() => {
    context = {
      createImageData: jest.fn((width, height) => ({
        data: new Uint8ClampedArray(width * height * 4), width, height
      })),
      putImageData: jest.fn(),
      getImageData: jest.fn(() => imageData([
        240, 240, 240, 255,
        28, 65, 180, 255
      ], 2, 1))
    };
    canvas = { width: 2, height: 1, getContext: jest.fn(() => context) };
    document.createElement = jest.fn(() => canvas);
    optimizeOutputCanvas.mockReset().mockImplementation(async (target, mimeType) => ({
      blob: new Blob(['encoded'], { type: mimeType }),
      width: target.width,
      height: target.height
    }));
    loadImageFile.mockReset().mockResolvedValue({ previewUrl: 'blob:encoded' });
  });

  afterEach(() => {
    document.createElement = originalCreateElement;
  });

  it.each([
    ['transparent background with original ink', { backgroundMode: 'transparent', inkMode: 'original' }],
    ['transparent background with black ink', { backgroundMode: 'transparent', inkMode: 'blackWhite' }]
  ])('encodes %s as PNG through the shared optimizer', async (name, settings) => {
    await createOptimizedSignatureDraft({
      canvas, mimeType: 'image/jpeg', width: 2, height: 1
    }, settings);
    expect(optimizeOutputCanvas).toHaveBeenCalledWith(canvas, 'image/png', undefined);
    expect(loadImageFile).toHaveBeenCalledWith(expect.any(Blob), { signal: undefined });
    const encodedPixels = context.putImageData.mock.calls.slice(-1)[0][0].data;
    expect(Array.from(encodedPixels.slice(0, 4))).toEqual(settings.inkMode === 'blackWhite'
      ? [255, 255, 255, 0]
      : [240, 240, 240, 0]);
    expect(Array.from(encodedPixels.slice(4, 8))).toEqual(settings.inkMode === 'blackWhite'
      ? [0, 0, 0, 255]
      : [28, 65, 180, 255]);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('keeps opaque original-color results in the source JPEG format', async () => {
    await createOptimizedSignatureDraft({
      canvas, mimeType: 'image/jpeg', width: 2, height: 1
    }, { backgroundMode: 'original', inkMode: 'original' });
    expect(optimizeOutputCanvas).toHaveBeenCalledWith(canvas, 'image/jpeg', undefined);
  });

  it('encodes opaque black-and-white output as lossless PNG', async () => {
    await createOptimizedSignatureDraft({
      canvas, mimeType: 'image/jpeg', width: 2, height: 1
    }, { backgroundMode: 'original', inkMode: 'blackWhite' });
    expect(optimizeOutputCanvas).toHaveBeenCalledWith(canvas, 'image/png', undefined);
  });

  it('preserves opaque original-color PNG input as PNG', async () => {
    await createOptimizedSignatureDraft({
      canvas, mimeType: 'image/png', width: 2, height: 1
    }, { backgroundMode: 'original', inkMode: 'original' });
    expect(optimizeOutputCanvas).toHaveBeenCalledWith(canvas, 'image/png', undefined);
  });

  it('does not encode when cancelled before processing starts', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(createOptimizedSignatureDraft({
      canvas, mimeType: 'image/png', width: 1, height: 1
    }, { backgroundMode: 'original', inkMode: 'original' }, { signal: controller.signal }))
      .rejects.toMatchObject({ name: 'AbortError' });
    expect(optimizeOutputCanvas).not.toHaveBeenCalled();
  });
});
