import {
  calculateOutputDimensions,
  createInverseHomography,
  getRotatedDimensions
} from './documentGeometry';
import {
  releaseImageDraft,
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_PIXELS
} from './imageLoader';

export const MAX_INTERACTIVE_IMAGE_EDGE = 1200;

export function calculateInteractiveDimensions(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error('Interactive image dimensions are invalid.');
  }
  const scale = Math.min(1, MAX_INTERACTIVE_IMAGE_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function createAbortError() {
  const error = new Error('Image processing was cancelled.');
  error.name = 'AbortError';
  return error;
}

function checkCancelled(signal) {
  if (signal && signal.aborted) throw createAbortError();
}

function yieldToBrowser() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function readPixel(data, width, height, x, y) {
  const safeX = Math.max(0, Math.min(width - 1, x));
  const safeY = Math.max(0, Math.min(height - 1, y));
  const offset = ((safeY * width) + safeX) * 4;
  return [data[offset], data[offset + 1], data[offset + 2], data[offset + 3]];
}

export function bilinearSample(data, width, height, x, y) {
  if (!(data instanceof Uint8ClampedArray) || width < 1 || height < 1
    || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const dx = x - x0;
  const dy = y - y0;
  const samples = [
    { pixel: readPixel(data, width, height, x0, y0), weight: (1 - dx) * (1 - dy) },
    { pixel: readPixel(data, width, height, x0 + 1, y0), weight: dx * (1 - dy) },
    { pixel: readPixel(data, width, height, x0, y0 + 1), weight: (1 - dx) * dy },
    { pixel: readPixel(data, width, height, x0 + 1, y0 + 1), weight: dx * dy }
  ];
  let alpha = 0;
  let red = 0;
  let green = 0;
  let blue = 0;
  samples.forEach(({ pixel, weight }) => {
    const opacity = pixel[3] / 255;
    alpha += opacity * weight;
    red += pixel[0] * opacity * weight;
    green += pixel[1] * opacity * weight;
    blue += pixel[2] * opacity * weight;
  });
  if (alpha <= 1e-8) return [0, 0, 0, 0];
  return [red / alpha, green / alpha, blue / alpha, alpha * 255];
}

function writeBilinearSample(data, width, height, x, y, output, outputOffset) {
  const target = output;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const dx = x - x0;
  const dy = y - y0;
  const xA = Math.max(0, Math.min(width - 1, x0));
  const xB = Math.max(0, Math.min(width - 1, x0 + 1));
  const yA = Math.max(0, Math.min(height - 1, y0));
  const yB = Math.max(0, Math.min(height - 1, y0 + 1));
  const offsetAA = ((yA * width) + xA) * 4;
  const offsetBA = ((yA * width) + xB) * 4;
  const offsetAB = ((yB * width) + xA) * 4;
  const offsetBB = ((yB * width) + xB) * 4;
  const weightAA = (1 - dx) * (1 - dy);
  const weightBA = dx * (1 - dy);
  const weightAB = (1 - dx) * dy;
  const weightBB = dx * dy;
  const alphaAA = data[offsetAA + 3] / 255;
  const alphaBA = data[offsetBA + 3] / 255;
  const alphaAB = data[offsetAB + 3] / 255;
  const alphaBB = data[offsetBB + 3] / 255;
  const alpha = (alphaAA * weightAA) + (alphaBA * weightBA)
    + (alphaAB * weightAB) + (alphaBB * weightBB);
  if (alpha <= 1e-8) {
    target[outputOffset] = 0;
    target[outputOffset + 1] = 0;
    target[outputOffset + 2] = 0;
    target[outputOffset + 3] = 0;
    return;
  }
  for (let channel = 0; channel < 3; channel += 1) {
    const value = (data[offsetAA + channel] * alphaAA * weightAA)
      + (data[offsetBA + channel] * alphaBA * weightBA)
      + (data[offsetAB + channel] * alphaAB * weightAB)
      + (data[offsetBB + channel] * alphaBB * weightBB);
    target[outputOffset + channel] = value / alpha;
  }
  target[outputOffset + 3] = alpha * 255;
}

export async function warpImageData(
  sourceData, sourceWidth, sourceHeight, points, outputWidth, outputHeight, options = {}
) {
  const {
    signal, onProgress, rowsPerChunk = 8, outputBuffer
  } = options;
  if (!(sourceData instanceof Uint8ClampedArray)
    || sourceData.length !== sourceWidth * sourceHeight * 4
    || !Number.isInteger(outputWidth) || !Number.isInteger(outputHeight)
    || outputWidth < 1 || outputHeight < 1
    || outputWidth > MAX_IMAGE_DIMENSION || outputHeight > MAX_IMAGE_DIMENSION
    || outputWidth * outputHeight > MAX_IMAGE_PIXELS
    || (outputBuffer && (!(outputBuffer instanceof Uint8ClampedArray)
      || outputBuffer.length !== outputWidth * outputHeight * 4))) {
    throw new Error('Image dimensions are invalid for processing.');
  }
  const homography = createInverseHomography(points);
  if (!homography) throw new Error('The crop perspective could not be calculated.');

  const output = outputBuffer || new Uint8ClampedArray(outputWidth * outputHeight * 4);
  const chunkRows = Math.max(1, Math.floor(rowsPerChunk));
  for (let startY = 0; startY < outputHeight; startY += chunkRows) {
    checkCancelled(signal);
    const endY = Math.min(outputHeight, startY + chunkRows);
    for (let y = startY; y < endY; y += 1) {
      for (let x = 0; x < outputWidth; x += 1) {
        const destinationX = (x + 0.5) / outputWidth;
        const destinationY = (y + 0.5) / outputHeight;
        const denominator = (homography[6] * destinationX)
          + (homography[7] * destinationY) + homography[8];
        const sourceX = denominator ? (
          (homography[0] * destinationX)
          + (homography[1] * destinationY) + homography[2]
        ) / denominator : NaN;
        const sourceY = denominator ? (
          (homography[3] * destinationX)
          + (homography[4] * destinationY) + homography[5]
        ) / denominator : NaN;
        const outputOffset = ((y * outputWidth) + x) * 4;
        if (Number.isFinite(sourceX) && Number.isFinite(sourceY)
          && sourceX >= 0 && sourceX <= 1 && sourceY >= 0 && sourceY <= 1) {
          writeBilinearSample(
            sourceData,
            sourceWidth,
            sourceHeight,
            (sourceX * sourceWidth) - 0.5,
            (sourceY * sourceHeight) - 0.5,
            output,
            outputOffset
          );
        }
      }
    }
    if (onProgress) onProgress(Math.min(90, Math.round((endY / outputHeight) * 90)));
    if (endY < outputHeight) {
      // Yield between bounded row chunks so the UI can repaint and process cancellation.
      // eslint-disable-next-line no-await-in-loop
      await yieldToBrowser();
    }
  }
  checkCancelled(signal);
  return { data: output, width: outputWidth, height: outputHeight };
}

function loadImageElement(url, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    let onAbort = () => {};
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    onAbort = () => {
      cleanup();
      image.src = '';
      reject(createAbortError());
    };
    image.onload = () => {
      cleanup();
      resolve(image);
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Unable to read the source image.'));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    image.src = url;
  });
}

async function openSourceImage(sourceImage, signal) {
  if (typeof createImageBitmap === 'function' && sourceImage.file) {
    try {
      const bitmap = await createImageBitmap(sourceImage.file, {
        imageOrientation: 'from-image'
      });
      checkCancelled(signal);
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close()
      };
    } catch (error) {
      checkCancelled(signal);
    }
  }
  const image = await loadImageElement(sourceImage.previewUrl, signal);
  return {
    drawable: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    release: () => { image.src = ''; }
  };
}

export function drawRotatedSource(drawable, width, height, rotation) {
  const dimensions = getRotatedDimensions(width, height, rotation);
  const canvas = document.createElement('canvas');
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser does not support canvas image processing.');
  const angle = ((rotation % 360) + 360) % 360;
  if (angle === 90) {
    context.translate(canvas.width, 0);
    context.rotate(Math.PI / 2);
  } else if (angle === 180) {
    context.translate(canvas.width, canvas.height);
    context.rotate(Math.PI);
  } else if (angle === 270) {
    context.translate(0, canvas.height);
    context.rotate(-Math.PI / 2);
  }
  context.drawImage(drawable, 0, 0, width, height);
  return canvas;
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Unable to create the corrected image.'));
        return;
      }
      resolve(blob);
    }, mimeType, quality === undefined && mimeType === 'image/jpeg' ? 0.94 : quality);
  });
}

const SIGNATURE_TARGET_BYTES = 50 * 1024;
const SIGNATURE_MAX_BYTES = 1024 * 1024;
const SIGNATURE_MAX_EDGE = 1200;
const SIGNATURE_DIMENSION_STEPS = [1200, 1000, 800, 640, 512, 384, 256, 160, 96];
const JPEG_QUALITY_STEPS = [0.9, 0.82, 0.74, 0.66, 0.58];

export async function optimizeOutputCanvas(canvas, mimeType, signal) {
  const originalBlob = await canvasToBlob(canvas, mimeType);
  checkCancelled(signal);
  const originalWidth = canvas.width;
  const originalHeight = canvas.height;
  if (originalBlob.size <= SIGNATURE_TARGET_BYTES) {
    return { blob: originalBlob, width: originalWidth, height: originalHeight };
  }

  let bestTarget = null;
  let firstWithinLimit = originalBlob.size <= SIGNATURE_MAX_BYTES
    ? { blob: originalBlob, width: originalWidth, height: originalHeight }
    : null;
  const maxEdge = Math.min(SIGNATURE_MAX_EDGE, Math.max(originalWidth, originalHeight));
  const dimensionSteps = SIGNATURE_DIMENSION_STEPS.filter((edge) => edge < maxEdge);
  if (!dimensionSteps.length || dimensionSteps[0] !== maxEdge) dimensionSteps.unshift(maxEdge);

  for (let index = 0; index < dimensionSteps.length; index += 1) {
    checkCancelled(signal);
    const edge = dimensionSteps[index];
    const scale = Math.min(1, edge / Math.max(originalWidth, originalHeight));
    const width = Math.max(1, Math.round(originalWidth * scale));
    const height = Math.max(1, Math.round(originalHeight * scale));
    const resizedCanvas = document.createElement('canvas');
    resizedCanvas.width = width;
    resizedCanvas.height = height;
    try {
      const context = resizedCanvas.getContext('2d');
      if (!context) throw new Error('This browser cannot optimize the corrected image.');
      context.drawImage(canvas, 0, 0, width, height);

      const qualities = mimeType === 'image/jpeg' ? JPEG_QUALITY_STEPS : [undefined];
      for (let qualityIndex = 0; qualityIndex < qualities.length; qualityIndex += 1) {
        checkCancelled(signal);
        // Each quality attempt uses the same canvas in order, stopping at the first target size.
        // eslint-disable-next-line no-await-in-loop
        const blob = await canvasToBlob(resizedCanvas, mimeType, qualities[qualityIndex]);
        checkCancelled(signal);
        const candidate = { blob, width, height };
        if (blob.size <= SIGNATURE_MAX_BYTES && !firstWithinLimit) {
          firstWithinLimit = candidate;
        }
        if (blob.size <= SIGNATURE_TARGET_BYTES) {
          bestTarget = candidate;
          break;
        }
      }
    } finally {
      resizedCanvas.width = 0;
      resizedCanvas.height = 0;
    }
    if (bestTarget) break;
  }

  const selected = bestTarget || firstWithinLimit;
  if (!selected) {
    throw new Error('The corrected image could not be reduced below the 1 MiB signature limit. Try a tighter crop or another image.');
  }
  return selected;
}

export async function processPerspectiveCrop(sourceImage, points, rotation, options = {}) {
  const { signal, onProgress } = options;
  checkCancelled(signal);
  if (!sourceImage || !sourceImage.previewUrl || !sourceImage.file
    || !['image/png', 'image/jpeg'].includes(sourceImage.mimeType)) {
    throw new Error('Source image is not supported.');
  }
  if (sourceImage.width * sourceImage.height > MAX_IMAGE_PIXELS) {
    throw new Error('Source image exceeds the 8 million pixel limit.');
  }
  const rotatedSize = getRotatedDimensions(sourceImage.width, sourceImage.height, rotation);
  const correctedSize = calculateOutputDimensions(
    points,
    rotatedSize.width,
    rotatedSize.height
  );
  if (correctedSize.width > MAX_IMAGE_DIMENSION || correctedSize.height > MAX_IMAGE_DIMENSION
    || correctedSize.width * correctedSize.height > MAX_IMAGE_PIXELS) {
    throw new Error('Corrected image exceeds the supported dimensions.');
  }
  const outputSize = calculateInteractiveDimensions(
    correctedSize.width, correctedSize.height
  );

  let drawable;
  let sourceCanvas;
  let outputCanvas;
  let retainOutputCanvas = false;
  try {
    drawable = await openSourceImage(sourceImage, signal);
    checkCancelled(signal);
    if (drawable.width !== sourceImage.width || drawable.height !== sourceImage.height) {
      throw new Error('The source orientation changed; select the image again.');
    }
    sourceCanvas = drawRotatedSource(
      drawable.drawable,
      sourceImage.width,
      sourceImage.height,
      rotation
    );
    const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const sourcePixels = sourceContext.getImageData(
      0, 0, sourceCanvas.width, sourceCanvas.height
    );
    checkCancelled(signal);
    outputCanvas = document.createElement('canvas');
    outputCanvas.width = outputSize.width;
    outputCanvas.height = outputSize.height;
    const outputContext = outputCanvas.getContext('2d');
    if (!outputContext) throw new Error('This browser does not support creating a corrected image.');
    const outputPixels = outputContext.createImageData(outputSize.width, outputSize.height);
    await warpImageData(
      sourcePixels.data,
      sourceCanvas.width,
      sourceCanvas.height,
      points,
      outputSize.width,
      outputSize.height,
      { signal, onProgress, outputBuffer: outputPixels.data }
    );
    checkCancelled(signal);
    outputContext.putImageData(outputPixels, 0, 0);
    if (onProgress) onProgress(100);
    retainOutputCanvas = true;
    const baseImage = {
      canvas: outputCanvas,
      width: outputSize.width,
      height: outputSize.height,
      mimeType: sourceImage.mimeType,
      fileName: sourceImage.fileName || 'processed-image',
      sourceBytes: sourceImage.sourceBytes,
      originalWidth: sourceImage.originalWidth || sourceImage.width,
      originalHeight: sourceImage.originalHeight || sourceImage.height,
      originalBytes: sourceImage.originalBytes || sourceImage.sourceBytes
    };
    return baseImage;
  } finally {
    if (drawable) drawable.release();
    if (sourceCanvas) {
      sourceCanvas.width = 0;
      sourceCanvas.height = 0;
    }
    if (outputCanvas && !retainOutputCanvas) {
      outputCanvas.width = 0;
      outputCanvas.height = 0;
    }
  }
}

export { releaseImageDraft };

export function releasePerspectiveBase(baseImage) {
  const canvas = baseImage && baseImage.canvas;
  if (canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }
}
