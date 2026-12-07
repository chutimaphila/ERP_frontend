import { validateQuadrilateral } from './documentGeometry';

export const MAX_DETECTION_IMAGE_EDGE = 640;
export const MAX_DETECTION_IMAGE_PIXELS = 640 * 640;
const MAX_LINE_CANDIDATES = 20;
const RHO_STEP = 2;

function abortError() {
  const error = new Error('Document edge detection was cancelled.');
  error.name = 'AbortError';
  return error;
}

function ensureNotAborted(signal) {
  if (signal && signal.aborted) throw abortError();
}

function boundedDimensions(width, height, maxEdge = MAX_DETECTION_IMAGE_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function decodeImage(url, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    let handleAbort = () => {};
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      if (signal) signal.removeEventListener('abort', handleAbort);
    };
    handleAbort = () => {
      cleanup();
      image.src = '';
      reject(abortError());
    };
    image.onload = () => {
      cleanup();
      resolve(image);
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Unable to prepare the document detection image.'));
    };
    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }
    image.src = url;
  });
}

export async function prepareDetectionImage(sourceImage, options = {}) {
  const { signal } = options;
  const maxEdge = Math.min(
    MAX_DETECTION_IMAGE_EDGE,
    Math.max(1, Number(options.maxEdge) || MAX_DETECTION_IMAGE_EDGE)
  );
  ensureNotAborted(signal);
  if (!sourceImage || !sourceImage.file || !sourceImage.previewUrl
    || !Number.isFinite(sourceImage.width) || !Number.isFinite(sourceImage.height)
    || sourceImage.width < 1 || sourceImage.height < 1) {
    throw new Error('Source image is not available for edge detection.');
  }
  const bounded = boundedDimensions(sourceImage.width, sourceImage.height, maxEdge);

  let drawable;
  let bitmap;
  let image;
  let canvas;
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmapOptions = { imageOrientation: 'from-image' };
        if (Math.max(sourceImage.width, sourceImage.height) > maxEdge) {
          bitmapOptions.resizeWidth = bounded.width;
          bitmapOptions.resizeQuality = 'medium';
        }
        bitmap = await createImageBitmap(sourceImage.file, bitmapOptions);
        drawable = bitmap;
      } catch (error) {
        ensureNotAborted(signal);
        image = await decodeImage(sourceImage.previewUrl, signal);
        drawable = image;
      }
    } else {
      image = await decodeImage(sourceImage.previewUrl, signal);
      drawable = image;
    }
    ensureNotAborted(signal);
    const detectionSize = boundedDimensions(drawable.width, drawable.height, maxEdge);
    if (detectionSize.width * detectionSize.height > MAX_DETECTION_IMAGE_PIXELS) {
      throw new Error('Detection image exceeds the supported pixel limit.');
    }
    canvas = document.createElement('canvas');
    canvas.width = detectionSize.width;
    canvas.height = detectionSize.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('This browser cannot prepare the detection image.');
    context.drawImage(drawable, 0, 0, detectionSize.width, detectionSize.height);
    ensureNotAborted(signal);
    const pixels = context.getImageData(0, 0, detectionSize.width, detectionSize.height);
    return {
      imageData: pixels,
      width: detectionSize.width,
      height: detectionSize.height,
      workingWidth: sourceImage.width,
      workingHeight: sourceImage.height
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (image) image.src = '';
  }
}

function makeGrayAndGradient(imageData, width, height) {
  const gray = new Uint8Array(width * height);
  const pixels = imageData.data;
  for (let index = 0, pixel = 0; pixel < gray.length; pixel += 1, index += 4) {
    const alpha = pixels[index + 3] / 255;
    gray[pixel] = Math.round(
      ((pixels[index] * 0.299) + (pixels[index + 1] * 0.587)
        + (pixels[index + 2] * 0.114)) * alpha + (255 * (1 - alpha))
    );
  }

  const smoothed = new Uint8Array(width * height);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const offset = (y * width) + x;
      smoothed[offset] = Math.round((
        gray[offset - width - 1] + gray[offset - width] + gray[offset - width + 1]
        + gray[offset - 1] + (2 * gray[offset]) + gray[offset + 1]
        + gray[offset + width - 1] + gray[offset + width] + gray[offset + width + 1]
      ) / 10);
    }
  }

  const magnitude = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  let edgePixels = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const offset = (y * width) + x;
      const topLeft = smoothed[offset - width - 1];
      const top = smoothed[offset - width];
      const topRight = smoothed[offset - width + 1];
      const left = smoothed[offset - 1];
      const right = smoothed[offset + 1];
      const bottomLeft = smoothed[offset + width - 1];
      const bottom = smoothed[offset + width];
      const bottomRight = smoothed[offset + width + 1];
      const gradientX = -topLeft + topRight - (2 * left) + (2 * right) - bottomLeft + bottomRight;
      const gradientY = -topLeft - (2 * top) - topRight + bottomLeft + (2 * bottom) + bottomRight;
      const value = Math.min(255, Math.round(Math.hypot(gradientX, gradientY) / 4));
      magnitude[offset] = value;
      if (value > 0) {
        histogram[value] += 1;
        edgePixels += 1;
      }
    }
  }

  let threshold = 255;
  if (edgePixels) {
    const target = Math.ceil(edgePixels * 0.58);
    let count = 0;
    for (let value = 1; value < histogram.length; value += 1) {
      count += histogram[value];
      if (count >= target) {
        threshold = Math.max(8, value);
        break;
      }
    }
  }
  return { magnitude, threshold };
}

function collectEdgePoints(magnitude, width, height, threshold) {
  const maxPoints = Math.ceil(width / 2) * Math.ceil(height / 2);
  const xPoints = new Uint16Array(maxPoints);
  const yPoints = new Uint16Array(maxPoints);
  let count = 0;
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (magnitude[(y * width) + x] >= threshold) {
        xPoints[count] = x;
        yPoints[count] = y;
        count += 1;
      }
    }
  }
  return { xPoints, yPoints, count };
}

function extractLines(edgePoints, width, height) {
  const diagonal = Math.hypot(width, height);
  const rhoLimit = Math.ceil(diagonal / RHO_STEP);
  const rhoCount = (rhoLimit * 2) + 1;
  const accumulator = new Uint32Array(180 * rhoCount);
  const cosines = new Float32Array(180);
  const sines = new Float32Array(180);
  for (let theta = 0; theta < 180; theta += 1) {
    const radians = (theta * Math.PI) / 180;
    cosines[theta] = Math.cos(radians);
    sines[theta] = Math.sin(radians);
  }

  for (let point = 0; point < edgePoints.count; point += 1) {
    const x = edgePoints.xPoints[point];
    const y = edgePoints.yPoints[point];
    for (let theta = 0; theta < 180; theta += 1) {
      const rho = Math.round(((x * cosines[theta]) + (y * sines[theta])) / RHO_STEP)
        + rhoLimit;
      accumulator[(theta * rhoCount) + rho] += 1;
    }
  }

  let maxVotes = 0;
  for (let index = 0; index < accumulator.length; index += 1) {
    if (accumulator[index] > maxVotes) maxVotes = accumulator[index];
  }
  const minimumVotes = Math.max(12, Math.floor(Math.min(width, height) * 0.045));
  const peaks = [];
  for (let theta = 0; theta < 180; theta += 1) {
    const rowOffset = theta * rhoCount;
    for (let rhoIndex = 1; rhoIndex < rhoCount - 1; rhoIndex += 1) {
      const votes = accumulator[rowOffset + rhoIndex];
      if (votes >= minimumVotes) {
        let isPeak = true;
        for (let angleOffset = -2; angleOffset <= 2 && isPeak; angleOffset += 1) {
          const neighborTheta = theta + angleOffset;
          if (neighborTheta >= 0 && neighborTheta < 180) {
            const neighborOffset = neighborTheta * rhoCount;
            for (let rhoOffset = -4; rhoOffset <= 4; rhoOffset += 1) {
              const isSameCell = angleOffset === 0 && rhoOffset === 0;
              const neighborRho = rhoIndex + rhoOffset;
              if (!isSameCell && neighborRho >= 0 && neighborRho < rhoCount
                && accumulator[neighborOffset + neighborRho] > votes) {
                isPeak = false;
                break;
              }
            }
          }
        }
        if (isPeak) {
          peaks.push({
            theta,
            rho: (rhoIndex - rhoLimit) * RHO_STEP,
            votes
          });
        }
      }
    }
  }
  peaks.sort((first, second) => second.votes - first.votes);
  const selected = [];
  peaks.forEach((peak) => {
    if (selected.length >= MAX_LINE_CANDIDATES) return;
    const duplicate = selected.some((line) => {
      const angleDifference = Math.abs(peak.theta - line.theta);
      if (angleDifference < 5) return Math.abs(peak.rho - line.rho) < 12;
      if (angleDifference > 175) return Math.abs(peak.rho + line.rho) < 12;
      return false;
    });
    if (!duplicate) selected.push(peak);
  });
  return { lines: selected, maxVotes };
}

function angleDistance(first, second) {
  const difference = Math.abs(first - second) % 180;
  return Math.min(difference, 180 - difference);
}

function meanLineAngle(first, second) {
  const difference = ((second - first + 90) % 180) - 90;
  return (first + (difference / 2) + 180) % 180;
}

function intersectLines(first, second) {
  const firstRadians = (first.theta * Math.PI) / 180;
  const secondRadians = (second.theta * Math.PI) / 180;
  const firstCos = Math.cos(firstRadians);
  const firstSin = Math.sin(firstRadians);
  const secondCos = Math.cos(secondRadians);
  const secondSin = Math.sin(secondRadians);
  const determinant = (firstCos * secondSin) - (secondCos * firstSin);
  if (Math.abs(determinant) < 0.2) return null;
  const x = ((first.rho * secondSin) - (second.rho * firstSin)) / determinant;
  const y = ((firstCos * second.rho) - (secondCos * first.rho)) / determinant;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function orderCorners(corners) {
  const center = corners.reduce((sum, point) => ({
    x: sum.x + (point.x / corners.length),
    y: sum.y + (point.y / corners.length)
  }), { x: 0, y: 0 });
  const ordered = corners.slice().sort((first, second) => (
    Math.atan2(first.y - center.y, first.x - center.x)
      - Math.atan2(second.y - center.y, second.x - center.x)
  ));
  let startIndex = 0;
  for (let index = 1; index < ordered.length; index += 1) {
    if (ordered[index].y < ordered[startIndex].y
      || (ordered[index].y === ordered[startIndex].y
        && ordered[index].x < ordered[startIndex].x)) startIndex = index;
  }
  return ordered.slice(startIndex).concat(ordered.slice(0, startIndex));
}

function linePairIsParallel(first, second, minSeparation) {
  return angleDistance(first.theta, second.theta) <= 24
    && Math.abs(first.rho - second.rho) >= minSeparation;
}

function edgeSupport(corners, magnitude, width, height, threshold) {
  let hits = 0;
  let samples = 0;
  corners.forEach((start, index) => {
    const end = corners[(index + 1) % corners.length];
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const steps = Math.max(1, Math.ceil(length / 4));
    for (let step = 1; step < steps; step += 1) {
      const ratio = step / steps;
      const x = Math.round(start.x + ((end.x - start.x) * ratio));
      const y = Math.round(start.y + ((end.y - start.y) * ratio));
      let supported = false;
      for (let dy = -2; dy <= 2 && !supported; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const sampleX = x + dx;
          const sampleY = y + dy;
          if (sampleX >= 0 && sampleX < width && sampleY >= 0 && sampleY < height
            && magnitude[(sampleY * width) + sampleX] >= threshold) {
            supported = true;
            break;
          }
        }
      }
      samples += 1;
      if (supported) hits += 1;
    }
  });
  return samples ? hits / samples : 0;
}

function candidateFromPartition(firstPair, secondPair, context) {
  const minSeparation = Math.min(context.width, context.height) * 0.18;
  if (!linePairIsParallel(firstPair[0], firstPair[1], minSeparation)
    || !linePairIsParallel(secondPair[0], secondPair[1], minSeparation)) return null;
  const familyAngle = angleDistance(
    meanLineAngle(firstPair[0].theta, firstPair[1].theta),
    meanLineAngle(secondPair[0].theta, secondPair[1].theta)
  );
  if (familyAngle < 52 || familyAngle > 128) return null;
  const corners = orderCorners([
    intersectLines(firstPair[0], secondPair[0]),
    intersectLines(firstPair[0], secondPair[1]),
    intersectLines(firstPair[1], secondPair[0]),
    intersectLines(firstPair[1], secondPair[1])
  ].filter(Boolean));
  if (corners.length !== 4) return null;
  const points = corners.map((point) => ({
    x: point.x / context.width,
    y: point.y / context.height
  }));
  const validation = validateQuadrilateral(points, context.width, context.height, {
    minEdgePixels: 24,
    minAreaPixels: 256,
    minAreaFraction: 0.12
  });
  if (!validation.valid) return null;
  const areaRatio = validation.area / (context.width * context.height);
  if (areaRatio > 0.97) return null;
  const support = edgeSupport(
    corners, context.magnitude, context.width, context.height, context.threshold
  );
  if (support < 0.3) return null;
  const lineSupport = [firstPair[0], firstPair[1], secondPair[0], secondPair[1]]
    .reduce((total, line) => {
      const dimension = Math.min(context.width, context.height);
      return total + Math.min(1, line.votes / (dimension * 0.15));
    }, 0) / 4;
  const areaPlausibility = Math.min(1, areaRatio / 0.6);
  const score = (support * 0.57) + (lineSupport * 0.18) + (areaPlausibility * 0.25);
  return {
    points, score, support, areaRatio
  };
}

function sameCandidate(first, second) {
  return first.points.every((point, index) => {
    const other = second.points[index];
    return Math.hypot(point.x - other.x, point.y - other.y) < 0.06;
  });
}

function findCandidates(lines, context) {
  const candidates = [];
  const partitions = [
    [[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]
  ];
  for (let a = 0; a < lines.length - 3; a += 1) {
    for (let b = a + 1; b < lines.length - 2; b += 1) {
      for (let c = b + 1; c < lines.length - 1; c += 1) {
        for (let d = c + 1; d < lines.length; d += 1) {
          const four = [lines[a], lines[b], lines[c], lines[d]];
          partitions.forEach((partition) => {
            const candidate = candidateFromPartition(
              partition[0].map((index) => four[index]),
              partition[1].map((index) => four[index]),
              context
            );
            if (!candidate || candidate.score < 0.42) return;
            if (!candidates.some((existing) => sameCandidate(existing, candidate))) {
              candidates.push(candidate);
            }
          });
        }
      }
    }
  }
  candidates.sort((first, second) => second.score - first.score);
  return candidates;
}

export function detectDocumentBoundary(imageData, options = {}) {
  const { width, height } = imageData || {};
  const pixels = imageData && imageData.data;
  const maxPixels = options.maxPixels || MAX_DETECTION_IMAGE_PIXELS;
  if (!pixels || !(pixels instanceof Uint8ClampedArray)
    || !Number.isInteger(width) || !Number.isInteger(height)
    || width < 32 || height < 32 || width * height > maxPixels
    || pixels.length < width * height * 4) {
    return {
      success: false, corners: null, heuristicScore: 0, reason: 'invalid-image'
    };
  }

  const { magnitude, threshold } = makeGrayAndGradient(imageData, width, height);
  const edgePoints = collectEdgePoints(magnitude, width, height, threshold);
  if (edgePoints.count < 20) {
    return {
      success: false, corners: null, heuristicScore: 0, reason: 'no-boundary'
    };
  }
  const { lines } = extractLines(edgePoints, width, height);
  if (lines.length < 4) {
    return {
      success: false, corners: null, heuristicScore: 0, reason: 'no-boundary'
    };
  }
  const candidates = findCandidates(lines, {
    width, height, magnitude, threshold
  });
  if (!candidates.length) {
    return {
      success: false, corners: null, heuristicScore: 0, reason: 'no-boundary'
    };
  }
  const best = candidates[0];
  const competing = candidates.find((candidate) => !sameCandidate(best, candidate));
  if (best.score < 0.5) {
    return {
      success: false, corners: null, heuristicScore: best.score, reason: 'low-confidence'
    };
  }
  if (competing && best.score - competing.score < 0.025
    && Math.abs(best.areaRatio - competing.areaRatio) < 0.12) {
    return {
      success: false, corners: null, heuristicScore: best.score, reason: 'ambiguous-boundary'
    };
  }
  return {
    success: true,
    corners: best.points,
    heuristicScore: best.score,
    reason: ''
  };
}

export function mapDetectionCornersToWorkingImage(corners, detectionWidth, detectionHeight,
  workingWidth, workingHeight) {
  if (!Array.isArray(corners) || corners.length !== 4
    || [detectionWidth, detectionHeight, workingWidth, workingHeight]
      .some((value) => !Number.isFinite(value) || value <= 0)) return null;
  const mapped = corners.map((point) => ({
    x: Math.max(0, Math.min(1, (point.x * detectionWidth) / workingWidth)),
    y: Math.max(0, Math.min(1, (point.y * detectionHeight) / workingHeight))
  }));
  const validation = validateQuadrilateral(mapped, workingWidth, workingHeight);
  return validation.valid ? mapped : null;
}
