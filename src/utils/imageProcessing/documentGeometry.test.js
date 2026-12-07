/* global describe, expect, it */
import {
  calculateOutputDimensions,
  createDefaultCrop,
  createInverseHomography,
  getContainedImageRect,
  getRotatedDimensions,
  mapDisplayPointToNormalizedImage,
  mapNormalizedPointToDisplay,
  mapPointThroughHomography,
  rotateNormalizedPoint,
  rotateQuadrilateral,
  validateQuadrilateral
} from './documentGeometry';

const rectangle = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
];

describe('document crop geometry', () => {
  it('accepts an ordered, convex crop and calculates resolution from its edges', () => {
    const points = createDefaultCrop();
    expect(validateQuadrilateral(points, 1200, 1600).valid).toBe(true);
    expect(calculateOutputDimensions(points, 1200, 1600)).toMatchObject({
      width: 1116,
      height: 1488
    });
  });

  it('rejects malformed, non-finite, out-of-bounds and duplicate corners', () => {
    expect(validateQuadrilateral([{ x: 0, y: 0 }], 100, 100).code).toBe('point-count');
    expect(validateQuadrilateral([
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: NaN }
    ], 100, 100).code).toBe('non-finite');
    expect(validateQuadrilateral([
      { x: -0.1, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
    ], 100, 100).code).toBe('out-of-bounds');
    expect(validateQuadrilateral([
      { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
    ], 100, 100).valid).toBe(false);
  });

  it('rejects crossed, concave, wrong-order and degenerate polygons', () => {
    const crossed = [rectangle[0], rectangle[2], rectangle[1], rectangle[3]];
    const concave = [
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.35, y: 0.35 }, { x: 0, y: 1 }
    ];
    const reverse = rectangle.slice().reverse();
    const thin = [
      { x: 0, y: 0.5 }, { x: 1, y: 0.5 }, { x: 1, y: 0.505 }, { x: 0, y: 0.505 }
    ];
    expect(validateQuadrilateral(crossed, 100, 100).valid).toBe(false);
    expect(validateQuadrilateral(concave, 100, 100).valid).toBe(false);
    expect(validateQuadrilateral(reverse, 100, 100).valid).toBe(false);
    expect(validateQuadrilateral(thin, 1000, 1000, {
      minEdgePixels: 1
    }).code).toBe('area-too-small');
    expect(() => calculateOutputDimensions(crossed, 100, 100)).toThrow('Invalid crop geometry');
  });

  it('maps between source and displayed coordinates with letterboxing and clamps boundaries', () => {
    const rect = {
      left: 100, top: 50, width: 400, height: 400
    };
    expect(getContainedImageRect(400, 400, 200, 100)).toMatchObject({
      x: 0, y: 100, width: 400, height: 200
    });
    const point = mapDisplayPointToNormalizedImage({ x: 300, y: 250 }, rect, 200, 100);
    expect(point).toEqual({ x: 0.5, y: 0.5 });
    expect(mapNormalizedPointToDisplay(point, rect, 200, 100))
      .toEqual({ x: 300, y: 250 });
    expect(mapDisplayPointToNormalizedImage({ x: 50, y: 200 }, rect, 200, 100).x).toBe(0);
  });

  it('rotates normalized corners without accumulating drift and swaps image dimensions', () => {
    const point = { x: 0.2, y: 0.35 };
    expect(rotateNormalizedPoint(point, 90)).toEqual({ x: 0.65, y: 0.2 });
    expect(getRotatedDimensions(1200, 800, 90)).toEqual({ width: 800, height: 1200 });
    expect(getRotatedDimensions(1200, 800, 180)).toEqual({ width: 1200, height: 800 });
    const rotated = rotateQuadrilateral(createDefaultCrop(), 90);
    expect(rotateQuadrilateral(rotated, 270)).toEqual(createDefaultCrop());
    let fourTurns = point;
    [90, 90, 90, 90].forEach((angle) => {
      fourTurns = rotateNormalizedPoint(fourTurns, angle);
    });
    expect(fourTurns).toEqual(point);
    expect(() => getRotatedDimensions(1, 1, 45)).toThrow('multiple of 90');
  });

  it('limits output dimensions while preserving the measured crop ratio', () => {
    const dimensions = calculateOutputDimensions(rectangle, 1000, 1000, {
      minEdgePixels: 1,
      minAreaPixels: 1,
      minAreaFraction: 0,
      maxPixels: 1000
    });
    expect(dimensions.width * dimensions.height).toBeLessThanOrEqual(1000);
    expect(dimensions.width / dimensions.height).toBeCloseTo(1, 1);
  });
});

describe('inverse projective homography', () => {
  it('produces an identity map for a rectangular crop', () => {
    const homography = createInverseHomography(rectangle);
    expect(homography).not.toBeNull();
    expect(mapPointThroughHomography(homography, { x: 0.31, y: 0.72 }))
      .toEqual({ x: 0.31, y: 0.72 });
  });

  it('maps destination corners to a known trapezoid and matches an interior projective point', () => {
    const forward = [0.8, 0.1, 0.1, 0.05, 0.9, 0.05, 0.1, 0.05, 1];
    const destination = [
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
    ];
    const trapezoid = destination.map((point) => mapPointThroughHomography(forward, point));
    const inverse = createInverseHomography(trapezoid);
    destination.forEach((point, index) => {
      const mapped = mapPointThroughHomography(inverse, point);
      expect(mapped.x).toBeCloseTo(trapezoid[index].x, 9);
      expect(mapped.y).toBeCloseTo(trapezoid[index].y, 9);
    });
    const interior = { x: 0.5, y: 0.5 };
    const expected = mapPointThroughHomography(forward, interior);
    const actual = mapPointThroughHomography(inverse, interior);
    expect(actual.x).toBeCloseTo(expected.x, 9);
    expect(actual.y).toBeCloseTo(expected.y, 9);
  });

  it('rejects singular or numerically invalid transforms', () => {
    expect(createInverseHomography([
      { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }
    ])).toBeNull();
    expect(mapPointThroughHomography([1, 0, 0, 0, 1, 0, 0, 0, 0], { x: 0, y: 0 }))
      .toBeNull();
    expect(createInverseHomography([null, ...rectangle.slice(1)])).toBeNull();
  });
});
