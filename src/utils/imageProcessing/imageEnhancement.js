import { loadImageFile } from './imageLoader';
import {
  MAX_INTERACTIVE_IMAGE_EDGE,
  optimizeOutputCanvas
} from './perspectiveTransform';

export const DEFAULT_ENHANCEMENT_SETTINGS = {
  backgroundMode: 'original', inkMode: 'original'
};

function isValidImageData(imageData) {
  return Boolean(imageData
    && Number.isInteger(imageData.width) && imageData.width > 0
    && Number.isInteger(imageData.height) && imageData.height > 0
    && imageData.data instanceof Uint8ClampedArray
    && imageData.data.length === imageData.width * imageData.height * 4);
}

function luminance(red, green, blue) {
  return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue);
}

const BACKGROUND_CELL_SIZE = 16;
const BACKGROUND_ALPHA_THRESHOLD = 8.2;
const BACKGROUND_ALPHA_RANGE = 28.8;

function estimateBackgroundGrid(data, width, height) {
  const columns = Math.ceil(width / BACKGROUND_CELL_SIZE);
  const rows = Math.ceil(height / BACKGROUND_CELL_SIZE);
  const channels = [
    new Float32Array(columns * rows),
    new Float32Array(columns * rows),
    new Float32Array(columns * rows)
  ];
  const histogram = new Uint32Array(256);
  let transparentPixelCount = 0;
  for (let offset = 3; offset < data.length; offset += 4) {
    if (data[offset] === 0) transparentPixelCount += 1;
  }
  const hasTransparentPixels = transparentPixelCount > ((width * height) * 0.01);

  for (let cellY = 0; cellY < rows; cellY += 1) {
    for (let cellX = 0; cellX < columns; cellX += 1) {
      histogram.fill(0);
      const left = cellX * BACKGROUND_CELL_SIZE;
      const right = Math.min(width, left + BACKGROUND_CELL_SIZE);
      const top = cellY * BACKGROUND_CELL_SIZE;
      const bottom = Math.min(height, top + BACKGROUND_CELL_SIZE);
      let count = 0;
      for (let y = top; y < bottom; y += 1) {
        for (let x = left; x < right; x += 1) {
          const offset = ((y * width) + x) * 4;
          if (data[offset + 3] !== 0) {
            histogram[Math.round(luminance(
              data[offset], data[offset + 1], data[offset + 2]
            ))] += 1;
            count += 1;
          }
        }
      }

      const cellIndex = (cellY * columns) + cellX;
      if (!count) {
        for (let channelIndex = 0; channelIndex < channels.length; channelIndex += 1) {
          channels[channelIndex][cellIndex] = 245;
        }
      } else {
        const target = Math.ceil(count * 0.7);
        let accumulated = 0;
        let threshold = 0;
        for (let level = 0; level < histogram.length; level += 1) {
          accumulated += histogram[level];
          if (accumulated >= target) {
            threshold = level;
            break;
          }
        }

        let red = 0;
        let green = 0;
        let blue = 0;
        let paperPixels = 0;
        for (let y = top; y < bottom; y += 1) {
          for (let x = left; x < right; x += 1) {
            const offset = ((y * width) + x) * 4;
            if (data[offset + 3] !== 0
              && Math.round(luminance(data[offset], data[offset + 1], data[offset + 2]))
                >= threshold) {
              red += data[offset];
              green += data[offset + 1];
              blue += data[offset + 2];
              paperPixels += 1;
            }
          }
        }
        const divisor = Math.max(1, paperPixels);
        channels[0][cellIndex] = red / divisor;
        channels[1][cellIndex] = green / divisor;
        channels[2][cellIndex] = blue / divisor;
      }
    }
  }
  return {
    channels,
    columns,
    rows,
    width,
    height,
    hasTransparentPixels
  };
}

function interpolateGridChannel(grid, channel, x, y) {
  const gridX = Math.max(0, Math.min(grid.columns - 1, (x / BACKGROUND_CELL_SIZE) - 0.5));
  const gridY = Math.max(0, Math.min(grid.rows - 1, (y / BACKGROUND_CELL_SIZE) - 0.5));
  const x0 = Math.floor(gridX);
  const y0 = Math.floor(gridY);
  const x1 = Math.min(grid.columns - 1, x0 + 1);
  const y1 = Math.min(grid.rows - 1, y0 + 1);
  const tx = gridX - x0;
  const ty = gridY - y0;
  const values = grid.channels[channel];
  const top = values[(y0 * grid.columns) + x0] * (1 - tx)
    + values[(y0 * grid.columns) + x1] * tx;
  const bottom = values[(y1 * grid.columns) + x0] * (1 - tx)
    + values[(y1 * grid.columns) + x1] * tx;
  return top * (1 - ty) + bottom * ty;
}

function normalizeToLocalPaper(red, green, blue, background) {
  const scaleRed = Math.max(0.85, Math.min(1.45, 245 / Math.max(120, background[0])));
  const scaleGreen = Math.max(0.85, Math.min(1.45, 245 / Math.max(120, background[1])));
  const scaleBlue = Math.max(0.85, Math.min(1.45, 245 / Math.max(120, background[2])));
  return {
    red: Math.min(255, red * scaleRed),
    green: Math.min(255, green * scaleGreen),
    blue: Math.min(255, blue * scaleBlue),
    paper: [background[0] * scaleRed, background[1] * scaleGreen, background[2] * scaleBlue]
  };
}

function createAdaptiveThresholds(data, width, height, sensitivity) {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = ((y * width) + x) * 4;
      rowSum += luminance(data[offset], data[offset + 1], data[offset + 2]);
      integral[((y + 1) * stride) + x + 1] = integral[(y * stride) + x + 1] + rowSum;
    }
  }
  const radius = 9;
  const thresholdOffset = 3 + (sensitivity * 0.08);
  return (x, y) => {
    const left = Math.max(0, x - radius);
    const right = Math.min(width, x + radius + 1);
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    const sum = integral[(bottom * stride) + right]
      - integral[(top * stride) + right]
      - integral[(bottom * stride) + left]
      + integral[(top * stride) + left];
    const mean = sum / ((right - left) * (bottom - top));
    return mean - thresholdOffset;
  };
}

export function enhanceSignatureImageData(imageData, settings = {}) {
  if (!isValidImageData(imageData)) throw new Error('Signature image pixels are invalid.');
  const backgroundMode = settings.backgroundMode === 'transparent' ? 'transparent' : 'original';
  const inkMode = settings.inkMode === 'blackWhite' ? 'blackWhite' : 'original';
  const data = new Uint8ClampedArray(imageData.data);
  const backgroundGrid = backgroundMode === 'transparent'
    ? estimateBackgroundGrid(data, imageData.width, imageData.height) : null;
  const normalizedData = backgroundGrid && !backgroundGrid.hasTransparentPixels
    ? new Uint8ClampedArray(data)
    : data;
  if (backgroundGrid && !backgroundGrid.hasTransparentPixels) {
    for (let y = 0; y < imageData.height; y += 1) {
      for (let x = 0; x < imageData.width; x += 1) {
        const offset = ((y * imageData.width) + x) * 4;
        if (data[offset + 3] > 0) {
          const background = [0, 1, 2].map((channel) => interpolateGridChannel(
            backgroundGrid, channel, x, y
          ));
          const normalized = normalizeToLocalPaper(
            data[offset], data[offset + 1], data[offset + 2], background
          );
          normalizedData[offset] = normalized.red;
          normalizedData[offset + 1] = normalized.green;
          normalizedData[offset + 2] = normalized.blue;
        }
      }
    }
  }
  const bwThreshold = inkMode === 'blackWhite'
    ? createAdaptiveThresholds(normalizedData, imageData.width, imageData.height, 40)
    : null;
  let outputHasTransparency = backgroundMode === 'transparent';
  for (let y = 0; y < imageData.height; y += 1) {
    for (let x = 0; x < imageData.width; x += 1) {
      const offset = ((y * imageData.width) + x) * 4;
      const alpha = data[offset + 3];
      if (alpha < 255) outputHasTransparency = true;
      if (alpha > 0) {
        if (inkMode === 'blackWhite') {
          const gray = luminance(
            normalizedData[offset], normalizedData[offset + 1], normalizedData[offset + 2]
          );
          const threshold = bwThreshold(x, y);
          const value = gray < threshold ? 0 : 255;
          data[offset] = value;
          data[offset + 1] = value;
          data[offset + 2] = value;
        }

        if (backgroundMode === 'transparent' && !backgroundGrid.hasTransparentPixels) {
          const background = [0, 1, 2].map((channel) => interpolateGridChannel(
            backgroundGrid, channel, x, y
          ));
          const normalized = normalizeToLocalPaper(
            imageData.data[offset], imageData.data[offset + 1], imageData.data[offset + 2],
            background
          );
          const distance = Math.sqrt((
            ((normalized.paper[0] - normalized.red) ** 2)
            + ((normalized.paper[1] - normalized.green) ** 2)
            + ((normalized.paper[2] - normalized.blue) ** 2)
          ) / 3);
          const opacity = Math.max(0, Math.min(1,
            (distance - BACKGROUND_ALPHA_THRESHOLD) / BACKGROUND_ALPHA_RANGE));
          data[offset + 3] = alpha * opacity;
        }
      }
    }
  }
  return {
    data,
    width: imageData.width,
    height: imageData.height,
    hasTransparency: outputHasTransparency
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function renderSignatureEnhancement(baseCanvas, targetCanvas, settings) {
  if (!baseCanvas || !targetCanvas || !baseCanvas.width || !baseCanvas.height) {
    throw new Error('Perspective-corrected signature image is unavailable.');
  }
  const baseContext = baseCanvas.getContext('2d', { willReadFrequently: true });
  const outputCanvas = targetCanvas;
  const targetContext = outputCanvas.getContext('2d');
  if (!baseContext || !targetContext) throw new Error('Canvas image editing is unavailable.');
  const enhanced = enhanceSignatureImageData(
    baseContext.getImageData(0, 0, baseCanvas.width, baseCanvas.height), settings
  );
  outputCanvas.width = enhanced.width;
  outputCanvas.height = enhanced.height;
  const outputContext = outputCanvas.getContext('2d');
  const output = outputContext.createImageData(enhanced.width, enhanced.height);
  output.data.set(enhanced.data);
  outputContext.putImageData(output, 0, 0);
  return enhanced;
}

export async function createOptimizedSignatureDraft(baseImage, settings, options = {}) {
  const { signal } = options;
  if (!baseImage || !baseImage.canvas || !baseImage.canvas.width || !baseImage.canvas.height) {
    throw new Error('Perspective-corrected signature image is unavailable.');
  }
  if (!['image/png', 'image/jpeg'].includes(baseImage.mimeType)
    || Math.max(baseImage.canvas.width, baseImage.canvas.height) > MAX_INTERACTIVE_IMAGE_EDGE
    || baseImage.canvas.width * baseImage.canvas.height > MAX_INTERACTIVE_IMAGE_EDGE ** 2) {
    throw new Error('Perspective-corrected signature image dimensions are invalid.');
  }
  if (signal && signal.aborted) {
    const error = new Error('Signature enhancement was cancelled.');
    error.name = 'AbortError';
    throw error;
  }
  const baseContext = baseImage.canvas.getContext('2d', { willReadFrequently: true });
  if (!baseContext) throw new Error('Canvas image editing is unavailable.');
  const enhanced = enhanceSignatureImageData(
    baseContext.getImageData(0, 0, baseImage.canvas.width, baseImage.canvas.height), settings
  );
  const canvas = makeCanvas(enhanced.width, enhanced.height);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas image encoding is unavailable.');
    const imageData = context.createImageData(enhanced.width, enhanced.height);
    imageData.data.set(enhanced.data);
    context.putImageData(imageData, 0, 0);
    if (signal && signal.aborted) {
      const error = new Error('Signature enhancement was cancelled.');
      error.name = 'AbortError';
      throw error;
    }
    // PNG keeps alpha and crisp thresholded edges; JPEG stays for opaque color images.
    const mimeType = enhanced.hasTransparency || (settings && settings.inkMode === 'blackWhite')
      || baseImage.mimeType === 'image/png'
      ? 'image/png' : 'image/jpeg';
    const optimized = await optimizeOutputCanvas(canvas, mimeType, signal);
    if (signal && signal.aborted) {
      const error = new Error('Signature enhancement was cancelled.');
      error.name = 'AbortError';
      throw error;
    }
    if (!optimized.blob || optimized.blob.type !== mimeType) {
      throw new Error('Unable to encode the enhanced signature image.');
    }
    const draft = await loadImageFile(optimized.blob, { signal });
    draft.fileName = baseImage.fileName || 'signature';
    draft.width = optimized.width;
    draft.height = optimized.height;
    draft.sourceBytes = optimized.blob.size;
    draft.originalWidth = baseImage.originalWidth || baseImage.width;
    draft.originalHeight = baseImage.originalHeight || baseImage.height;
    draft.originalBytes = baseImage.originalBytes || baseImage.sourceBytes;
    draft.hasTransparency = enhanced.hasTransparency;
    return draft;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
