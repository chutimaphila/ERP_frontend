/* global describe, expect, it, jest */
import {
  detectDocumentBoundary,
  mapDetectionCornersToWorkingImage,
  MAX_DETECTION_IMAGE_EDGE,
  prepareDetectionImage
} from './documentEdgeDetection';

const WIDTH = 320;
const HEIGHT = 240;

function pointInsidePolygon(x, y, points) {
  let inside = false;
  for (
    let index = 0, previous = points.length - 1;
    index < points.length;
    previous = index, index += 1
  ) {
    const current = points[index];
    const prior = points[previous];
    const intersects = ((current.y > y) !== (prior.y > y))
      && (x < (((prior.x - current.x) * (y - current.y)) / (prior.y - current.y)) + current.x);
    if (intersects) inside = !inside;
  }
  return inside;
}

function makeDocument(points, options = {}) {
  const {
    background = 28, paper = 245, noise = 0, shadow = false, signature = false
  } = options;
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  let seed = 7919;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const isPaper = pointInsidePolygon(x + 0.5, y + 0.5, points);
      let value = isPaper ? paper : background;
      if (isPaper && shadow) value -= Math.round((x / WIDTH) * 35);
      const hasSignatureInk = Math.abs(y - (100 + ((x % 70) / 5))) < 1
        || (Math.abs(y - 145) < 1 && x > 100 && x < 200);
      if (isPaper && signature && hasSignatureInk) value = 35;
      if (noise) {
        seed = ((seed * 48271) % 2147483647);
        value += ((seed % (noise * 2 + 1)) - noise);
      }
      const offset = ((y * WIDTH) + x) * 4;
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
      data[offset + 3] = 255;
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
}

function paintPolygon(imageData, points, color) {
  const pixels = imageData.data;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (pointInsidePolygon(x + 0.5, y + 0.5, points)) {
        const offset = ((y * WIDTH) + x) * 4;
        pixels[offset] = color;
        pixels[offset + 1] = color;
        pixels[offset + 2] = color;
      }
    }
  }
}

function expectCornersNear(result, expectedPoints, tolerance = 0.04) {
  expect(result.success).toBe(true);
  expect(result.corners).toHaveLength(4);
  const expected = expectedPoints.map((point) => ({
    x: point.x / WIDTH,
    y: point.y / HEIGHT
  }));
  const actual = result.corners;
  const rotations = [0, 1, 2, 3].map((start) => expected.map((_, index) => (
    expected[(index + start) % 4]
  )));
  const bestError = rotations.reduce((best, ordered) => Math.min(best,
    ordered.reduce((sum, point, index) => sum + Math.hypot(
      actual[index].x - point.x, actual[index].y - point.y
    ), 0) / 4), Infinity);
  expect(bestError).toBeLessThanOrEqual(tolerance);
  expect(result.heuristicScore).toBeGreaterThanOrEqual(0.5);
  expect(result.heuristicScore).toBeLessThanOrEqual(1);
}

describe('automatic document boundary detection', () => {
  it('finds an axis-aligned paper sheet on a dark background', () => {
    const expected = [
      { x: 48, y: 30 }, { x: 270, y: 34 },
      { x: 266, y: 210 }, { x: 45, y: 205 }
    ];
    expectCornersNear(detectDocumentBoundary(makeDocument(expected)), expected);
  });

  it('finds a rotated document under mild noise, shadow and synthetic handwriting', () => {
    const expected = [
      { x: 74, y: 27 }, { x: 285, y: 75 },
      { x: 245, y: 215 }, { x: 40, y: 165 }
    ];
    expectCornersNear(detectDocumentBoundary(makeDocument(expected, {
      background: 190, paper: 245, noise: 5, shadow: true, signature: true
    })), expected, 0.05);
  });

  it('finds a perspective distorted boundary without assuming a fixed aspect ratio', () => {
    const expected = [
      { x: 75, y: 42 }, { x: 251, y: 25 },
      { x: 277, y: 187 }, { x: 53, y: 211 }
    ];
    expectCornersNear(detectDocumentBoundary(makeDocument(expected)), expected, 0.05);
  });

  it('evaluates a low-contrast sheet without forcing an unreliable result', () => {
    const expected = [
      { x: 48, y: 30 }, { x: 270, y: 34 },
      { x: 266, y: 210 }, { x: 45, y: 205 }
    ];
    const result = detectDocumentBoundary(makeDocument(expected, {
      background: 235, paper: 245
    }));
    if (result.success) expectCornersNear(result, expected, 0.06);
    else expect(['no-boundary', 'low-confidence', 'ambiguous-boundary']).toContain(result.reason);
  });

  it('does not combine two competing paper rectangles into one boundary', () => {
    const first = [
      { x: 28, y: 44 }, { x: 136, y: 47 },
      { x: 132, y: 194 }, { x: 25, y: 190 }
    ];
    const second = [
      { x: 184, y: 46 }, { x: 292, y: 43 },
      { x: 296, y: 191 }, { x: 188, y: 195 }
    ];
    const image = makeDocument(first, { background: 28, paper: 245 });
    paintPolygon(image, second, 245);
    const result = detectDocumentBoundary(image);
    if (result.success) {
      const firstDistance = result.corners.reduce((sum, point, index) => sum + Math.hypot(
        point.x - (first[index].x / WIDTH), point.y - (first[index].y / HEIGHT)
      ), 0);
      const secondDistance = result.corners.reduce((sum, point, index) => sum + Math.hypot(
        point.x - (second[index].x / WIDTH), point.y - (second[index].y / HEIGHT)
      ), 0);
      expect(Math.min(firstDistance, secondDistance)).toBeLessThan(0.2);
    } else {
      expect(['no-boundary', 'low-confidence', 'ambiguous-boundary']).toContain(result.reason);
    }
  });

  it('returns a non-blocking no-boundary result for blank and transparent signature images', () => {
    const blank = makeDocument([], { background: 255 });
    const blankResult = detectDocumentBoundary(blank);
    expect(blankResult).toMatchObject({ success: false, corners: null, reason: 'no-boundary' });
    const signature = makeDocument([], { background: 255 });
    for (let index = 3; index < signature.data.length; index += 4) signature.data[index] = 0;
    for (let y = 100; y < 145; y += 1) {
      for (let x = 45; x < 270; x += 1) {
        if ((x + y) % 12 === 0) {
          const offset = ((y * WIDTH) + x) * 4;
          signature.data[offset] = 20;
          signature.data[offset + 1] = 20;
          signature.data[offset + 2] = 20;
          signature.data[offset + 3] = 255;
        }
      }
    }
    expect(detectDocumentBoundary(signature).success).toBe(false);
  });

  it('rejects invalid pixel buffers and out-of-bounds geometry', () => {
    expect(detectDocumentBoundary({ width: 30, height: 40, data: new Uint8ClampedArray(1) }))
      .toMatchObject({ success: false, reason: 'invalid-image' });
    expect(mapDetectionCornersToWorkingImage([
      { x: 0.2, y: 0.2 }, { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.8 }, { x: 0.2, y: 0.8 }
    ], 800, 600, 1600, 1200)).toEqual([
      { x: 0.1, y: 0.1 }, { x: 0.4, y: 0.1 },
      { x: 0.4, y: 0.4 }, { x: 0.1, y: 0.4 }
    ]);
    expect(mapDetectionCornersToWorkingImage([
      { x: 0.1, y: 0.1 }, { x: 0.8, y: 0.8 },
      { x: 0.8, y: 0.1 }, { x: 0.1, y: 0.8 }
    ], 800, 600, 1600, 1200)).toBeNull();
  });

  it('bounds detection preparation without upscaling and releases temporary bitmaps', async () => {
    const originalCreateImageBitmap = global.createImageBitmap;
    const originalCreateElement = document.createElement;
    const bitmap = { width: 2560, height: 1920, close: jest.fn() };
    global.createImageBitmap = jest.fn(async () => bitmap);
    const context = {
      drawImage: jest.fn(),
      getImageData: jest.fn((x, y, width, height) => ({
        width, height, data: new Uint8ClampedArray(width * height * 4)
      }))
    };
    document.createElement = jest.fn(() => ({
      width: 0, height: 0, getContext: () => context
    }));
    try {
      const detection = await prepareDetectionImage({
        file: {}, previewUrl: 'blob:working', width: 2560, height: 1920
      });
      expect(Math.max(detection.width, detection.height)).toBe(MAX_DETECTION_IMAGE_EDGE);
      expect(detection).toMatchObject({ workingWidth: 2560, workingHeight: 1920 });
      expect(global.createImageBitmap).toHaveBeenCalledWith({}, expect.objectContaining({
        resizeWidth: 640, resizeQuality: 'medium'
      }));
      expect(bitmap.close).toHaveBeenCalledTimes(1);
    } finally {
      global.createImageBitmap = originalCreateImageBitmap;
      document.createElement = originalCreateElement;
    }
  });
});
