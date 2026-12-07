import {
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_PIXELS
} from './imageLoader';

export const DEFAULT_CROP_INSET = 0.035;
export const MIN_CROP_EDGE_PIXELS = 24;

function normalizeRotation(rotation) {
  const normalized = ((rotation % 360) + 360) % 360;
  if (![0, 90, 180, 270].includes(normalized)) {
    throw new Error('Rotation must be a multiple of 90 degrees.');
  }
  return normalized;
}

function crossProduct(a, b, c) {
  return ((b.x - a.x) * (c.y - a.y)) - ((b.y - a.y) * (c.x - a.x));
}

function normalizedCoordinate(value) {
  return Math.max(0, Math.min(1, Math.round(value * 1e12) / 1e12));
}

function polygonArea(points, width, height) {
  let area = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    area += (point.x * width * next.y * height)
      - (next.x * width * point.y * height);
  });
  return Math.abs(area) / 2;
}

function segmentsIntersect(a, b, c, d) {
  const first = crossProduct(a, b, c);
  const second = crossProduct(a, b, d);
  const third = crossProduct(c, d, a);
  const fourth = crossProduct(c, d, b);
  return first * second < 0 && third * fourth < 0;
}

export function getRotatedDimensions(width, height, rotation) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Image dimensions must be finite and positive.');
  }
  const angle = normalizeRotation(rotation);
  return angle % 180 === 0 ? { width, height } : { width: height, height: width };
}

export function rotateNormalizedPoint(point, rotation) {
  const angle = normalizeRotation(rotation);
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error('Point coordinates must be finite.');
  }
  if (angle === 90) {
    return { x: normalizedCoordinate(1 - point.y), y: normalizedCoordinate(point.x) };
  }
  if (angle === 180) {
    return {
      x: normalizedCoordinate(1 - point.x),
      y: normalizedCoordinate(1 - point.y)
    };
  }
  if (angle === 270) {
    return { x: normalizedCoordinate(point.y), y: normalizedCoordinate(1 - point.x) };
  }
  return { x: normalizedCoordinate(point.x), y: normalizedCoordinate(point.y) };
}

export function rotateQuadrilateral(points, rotation) {
  if (!Array.isArray(points) || points.length !== 4) {
    throw new Error('Exactly four crop corners are required.');
  }
  const angle = normalizeRotation(rotation);
  const rotated = points.map((point) => rotateNormalizedPoint(point, angle));
  if (angle === 90) return [rotated[3], rotated[0], rotated[1], rotated[2]];
  if (angle === 180) return [rotated[2], rotated[3], rotated[0], rotated[1]];
  if (angle === 270) return [rotated[1], rotated[2], rotated[3], rotated[0]];
  return rotated;
}

export function createDefaultCrop(inset = DEFAULT_CROP_INSET) {
  const safeInset = Math.max(0, Math.min(0.45, Number(inset) || 0));
  return [
    { x: safeInset, y: safeInset },
    { x: 1 - safeInset, y: safeInset },
    { x: 1 - safeInset, y: 1 - safeInset },
    { x: safeInset, y: 1 - safeInset }
  ];
}

export function getContainedImageRect(containerWidth, containerHeight, imageWidth, imageHeight) {
  if ([containerWidth, containerHeight, imageWidth, imageHeight]
    .some((value) => !Number.isFinite(value) || value <= 0)) return null;
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    x: (containerWidth - width) / 2,
    y: (containerHeight - height) / 2,
    width,
    height,
    scale
  };
}

export function mapDisplayPointToNormalizedImage(clientPoint, rect, imageWidth, imageHeight) {
  if (!clientPoint || !rect || rect.width <= 0 || rect.height <= 0
    || imageWidth <= 0 || imageHeight <= 0) return null;
  const content = getContainedImageRect(rect.width, rect.height, imageWidth, imageHeight);
  if (!content) return null;
  const x = (clientPoint.x - rect.left - content.x) / content.width;
  const y = (clientPoint.y - rect.top - content.y) / content.height;
  return {
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y))
  };
}

export function mapNormalizedPointToDisplay(point, rect, imageWidth, imageHeight) {
  if (!point || !rect) return null;
  const content = getContainedImageRect(rect.width, rect.height, imageWidth, imageHeight);
  if (!content) return null;
  return {
    x: rect.left + content.x + (point.x * content.width),
    y: rect.top + content.y + (point.y * content.height)
  };
}

export function validateQuadrilateral(points, imageWidth, imageHeight, options = {}) {
  const {
    minEdgePixels = MIN_CROP_EDGE_PIXELS,
    minAreaPixels = 1024,
    minAreaFraction = 0.01
  } = options;
  if (!Array.isArray(points) || points.length !== 4) {
    return { valid: false, code: 'point-count', area: 0 };
  }
  if (!Number.isFinite(imageWidth) || !Number.isFinite(imageHeight)
    || imageWidth <= 0 || imageHeight <= 0
    || points.some((point) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
    return { valid: false, code: 'non-finite', area: 0 };
  }
  if (points.some((point) => point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)) {
    return { valid: false, code: 'out-of-bounds', area: 0 };
  }

  const pixelPoints = points.map((point) => ({
    x: point.x * imageWidth,
    y: point.y * imageHeight
  }));
  const edgeLengths = pixelPoints.map((point, index) => {
    const next = pixelPoints[(index + 1) % 4];
    return Math.hypot(next.x - point.x, next.y - point.y);
  });
  if (edgeLengths.some((length) => length < minEdgePixels)) {
    return { valid: false, code: 'edge-too-short', area: 0 };
  }
  if (segmentsIntersect(pixelPoints[0], pixelPoints[1], pixelPoints[2], pixelPoints[3])
    || segmentsIntersect(pixelPoints[1], pixelPoints[2], pixelPoints[3], pixelPoints[0])) {
    return { valid: false, code: 'self-intersection', area: 0 };
  }

  const turns = pixelPoints.map((point, index) => crossProduct(
    point,
    pixelPoints[(index + 1) % 4],
    pixelPoints[(index + 2) % 4]
  ));
  if (turns.some((turn) => turn <= 1e-6)) {
    return { valid: false, code: 'point-order', area: 0 };
  }

  const area = polygonArea(points, imageWidth, imageHeight);
  const minimumArea = Math.max(minAreaPixels, imageWidth * imageHeight * minAreaFraction);
  if (!Number.isFinite(area) || area < minimumArea) {
    return { valid: false, code: 'area-too-small', area };
  }
  return {
    valid: true, code: '', area, edgeLengths
  };
}

export function calculateOutputDimensions(points, imageWidth, imageHeight, options = {}) {
  const validation = validateQuadrilateral(points, imageWidth, imageHeight, options);
  if (!validation.valid) {
    const error = new Error(`Invalid crop geometry: ${validation.code}`);
    error.code = validation.code;
    throw error;
  }
  const width = Math.max(
    1,
    Math.round((validation.edgeLengths[0] + validation.edgeLengths[2]) / 2)
  );
  const height = Math.max(
    1,
    Math.round((validation.edgeLengths[1] + validation.edgeLengths[3]) / 2)
  );
  const maxDimension = options.maxDimension || MAX_IMAGE_DIMENSION;
  const maxPixels = options.maxPixels || MAX_IMAGE_PIXELS;
  const scale = Math.min(
    1,
    maxDimension / Math.max(width, height),
    Math.sqrt(maxPixels / (width * height))
  );
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale))
  };
}

function solveLinearSystem(matrix, values) {
  const size = values.length;
  const augmented = matrix.map((row, index) => [...row, values[index]]);
  for (let column = 0; column < size; column += 1) {
    let pivotRow = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivotRow][column])) {
        pivotRow = row;
      }
    }
    const pivot = augmented[pivotRow][column];
    if (!Number.isFinite(pivot) || Math.abs(pivot) < 1e-10) return null;
    [augmented[column], augmented[pivotRow]] = [augmented[pivotRow], augmented[column]];
    const pivotValue = augmented[column][column];
    for (let index = column; index <= size; index += 1) {
      augmented[column][index] /= pivotValue;
    }
    for (let row = 0; row < size; row += 1) {
      if (row !== column) {
        const factor = augmented[row][column];
        for (let index = column; index <= size; index += 1) {
          augmented[row][index] -= factor * augmented[column][index];
        }
      }
    }
  }
  return augmented.map((row) => row[size]);
}

export function mapPointThroughHomography(matrix, point) {
  if (!Array.isArray(matrix) || matrix.length !== 9 || !point
    || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const denominator = (matrix[6] * point.x) + (matrix[7] * point.y) + matrix[8];
  if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-10) return null;
  const x = ((matrix[0] * point.x) + (matrix[1] * point.y) + matrix[2]) / denominator;
  const y = ((matrix[3] * point.x) + (matrix[4] * point.y) + matrix[5]) / denominator;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

export function createInverseHomography(sourceQuadrilateral) {
  if (!Array.isArray(sourceQuadrilateral) || sourceQuadrilateral.length !== 4
    || sourceQuadrilateral.some((point) => !point
      || !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null;
  const destination = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
  ];
  const matrix = [];
  const values = [];
  destination.forEach((point, index) => {
    const { x, y } = point;
    const source = sourceQuadrilateral[index];
    matrix.push([x, y, 1, 0, 0, 0, -source.x * x, -source.x * y]);
    values.push(source.x);
    matrix.push([0, 0, 0, x, y, 1, -source.y * x, -source.y * y]);
    values.push(source.y);
  });
  const result = solveLinearSystem(matrix, values);
  if (!result || result.some((value) => !Number.isFinite(value))) return null;
  return [...result, 1];
}
