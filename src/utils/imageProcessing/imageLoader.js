export const MAX_SOURCE_IMAGE_BYTES = 50 * 1024 * 1024;
export const MAX_SIGNATURE_IMAGE_BYTES = 1024 * 1024;
export const MAX_IMAGE_PIXELS = 8000000;
export const MAX_IMAGE_DIMENSION = 12000;
export const MAX_SOURCE_IMAGE_PIXELS = 48000000;
export const MAX_SOURCE_IMAGE_DIMENSION = 30000;
export const MAX_WORKING_IMAGE_DIMENSION = 2560;
export const MAX_JPEG_HEADER_BYTES = 512 * 1024;

const PNG_MIME = 'image/png';
const JPEG_MIME = 'image/jpeg';
const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf
]);

function abortError() {
  const error = new Error('Image loading was cancelled.');
  error.name = 'AbortError';
  return error;
}

function ensureNotAborted(signal) {
  if (signal && signal.aborted) throw abortError();
}

function readBlob(blob, resultType, signal) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    let handleSignalAbort = () => {};
    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
      if (signal) signal.removeEventListener('abort', handleSignalAbort);
    };
    handleSignalAbort = () => {
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };

    reader.onload = () => {
      const { result } = reader;
      cleanup();
      resolve(result);
    };
    reader.onerror = () => {
      cleanup();
      reject(new Error('Unable to read the image file.'));
    };
    reader.onabort = () => {
      cleanup();
      reject(abortError());
    };
    if (signal) {
      if (signal.aborted) {
        cleanup();
        reject(abortError());
        return;
      }
      signal.addEventListener('abort', handleSignalAbort, { once: true });
    }

    if (resultType === 'arrayBuffer') reader.readAsArrayBuffer(blob);
    else reader.readAsDataURL(blob);
  });
}

function parsePngDimensions(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || !signature.every((byte, index) => bytes[index] === byte)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(12) !== 0x49484452) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

function parseJpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd9 || marker === 0xda) return null;
    if (marker < 0xd0 || marker > 0xd7) {
      if (offset + 2 > bytes.length) return null;
      const segmentLength = (bytes[offset] * 256) + bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
      if (JPEG_SOF_MARKERS.has(marker)) {
        if (segmentLength < 7) return null;
        return {
          height: (bytes[offset + 3] * 256) + bytes[offset + 4],
          width: (bytes[offset + 5] * 256) + bytes[offset + 6]
        };
      }
      offset += segmentLength;
    }
  }
  return null;
}

function validateSourceDimensions(dimensions) {
  if (!dimensions || !dimensions.width || !dimensions.height) {
    throw new Error('Image dimensions could not be read.');
  }
  if (dimensions.width > MAX_SOURCE_IMAGE_DIMENSION
    || dimensions.height > MAX_SOURCE_IMAGE_DIMENSION) {
    throw new Error('Source image dimension exceeds the 30000 pixel safety limit.');
  }
  if (dimensions.width * dimensions.height > MAX_SOURCE_IMAGE_PIXELS) {
    throw new Error('Source image exceeds the 48 million pixel safety limit.');
  }
}

function getWorkingDimensions(width, height) {
  const longestSide = Math.max(width, height);
  if (longestSide <= MAX_WORKING_IMAGE_DIMENSION) return { width, height };
  const scale = MAX_WORKING_IMAGE_DIMENSION / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function canvasToBlob(canvas, mimeType) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Unable to prepare a smaller working image.'));
      else resolve(blob);
    }, mimeType, mimeType === JPEG_MIME ? 0.92 : undefined);
  });
}

function decodeWithImageElement(url, signal) {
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
      resolve({ drawable: image, width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('Unable to decode the image file.'));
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

async function makeWorkingImage(file, previewUrl, mimeType, headerDimensions, signal) {
  const expectedWorkingSize = getWorkingDimensions(
    headerDimensions.width, headerDimensions.height
  );
  let decoded;
  let canvas;
  try {
    if (typeof createImageBitmap === 'function') {
      const needsResize = Math.max(headerDimensions.width, headerDimensions.height)
        > MAX_WORKING_IMAGE_DIMENSION;
      const bitmapOptions = { imageOrientation: 'from-image' };
      if (needsResize) {
        bitmapOptions.resizeWidth = expectedWorkingSize.width;
        bitmapOptions.resizeQuality = 'high';
      }
      try {
        const bitmap = await createImageBitmap(file, bitmapOptions);
        decoded = {
          drawable: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close()
        };
      } catch {
        ensureNotAborted(signal);
        const image = await decodeWithImageElement(previewUrl, signal);
        decoded = { ...image, release: () => { image.drawable.src = ''; } };
      }
    } else {
      const image = await decodeWithImageElement(previewUrl, signal);
      decoded = { ...image, release: () => { image.drawable.src = ''; } };
    }
    ensureNotAborted(signal);
    validateSourceDimensions(decoded);
    const workingSize = getWorkingDimensions(decoded.width, decoded.height);
    const sourceNeedsResize = Math.max(headerDimensions.width, headerDimensions.height)
      > MAX_WORKING_IMAGE_DIMENSION;
    if (!sourceNeedsResize
      && workingSize.width === decoded.width && workingSize.height === decoded.height) {
      return {
        file,
        width: decoded.width,
        height: decoded.height,
        isOriginal: true
      };
    }

    canvas = document.createElement('canvas');
    canvas.width = workingSize.width;
    canvas.height = workingSize.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot prepare a working image.');
    context.drawImage(decoded.drawable, 0, 0, workingSize.width, workingSize.height);
    ensureNotAborted(signal);
    const workingFile = await canvasToBlob(canvas, mimeType);
    ensureNotAborted(signal);
    return {
      file: workingFile,
      width: workingSize.width,
      height: workingSize.height,
      isOriginal: false
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (decoded && decoded.release) decoded.release();
  }
}

function detectImage(file, header) {
  const bytes = new Uint8Array(header);
  const pngDimensions = parsePngDimensions(bytes);
  const jpegDimensions = parseJpegDimensions(bytes);
  let detectedType = '';
  if (pngDimensions) detectedType = PNG_MIME;
  else if (jpegDimensions) detectedType = JPEG_MIME;
  let declaredType = file.type;
  if (declaredType === 'image/jpg') declaredType = JPEG_MIME;
  if (declaredType && declaredType !== PNG_MIME && declaredType !== JPEG_MIME) {
    throw new Error('Only PNG and JPEG images are supported.');
  }
  if (!detectedType || (declaredType && detectedType !== declaredType)) {
    throw new Error('The file is not a valid PNG or JPEG image.');
  }
  return { mimeType: detectedType, dimensions: pngDimensions || jpegDimensions };
}

async function validateFileEndMarker(file, mimeType, signal) {
  const markerLength = mimeType === PNG_MIME ? 12 : 2;
  if (file.size < markerLength) throw new Error('The image file is incomplete or damaged.');
  const marker = new Uint8Array(await readBlob(
    file.slice(file.size - markerLength, file.size), 'arrayBuffer', signal
  ));
  ensureNotAborted(signal);
  const expected = mimeType === PNG_MIME
    ? [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]
    : [255, 217];
  if (marker.length !== expected.length
    || !expected.every((byte, index) => marker[index] === byte)) {
    throw new Error('The image file is incomplete or damaged.');
  }
}

export function releaseImageDraft(draft) {
  if (draft && draft.previewUrl && draft.previewUrl.indexOf('blob:') === 0) {
    URL.revokeObjectURL(draft.previewUrl);
  }
}

export async function loadImageFile(file, options = {}) {
  const { signal, includeDataUri = true } = options;
  ensureNotAborted(signal);
  if (!file || typeof file.size !== 'number' || typeof file.slice !== 'function') {
    throw new Error('Select a valid image file.');
  }
  if (file.size <= 0) throw new Error('The image file is empty.');
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('Source image exceeds the 50 MiB safety limit.');
  }

  let header = await readBlob(file.slice(0, Math.min(file.size, 24)), 'arrayBuffer', signal);
  const firstBytes = new Uint8Array(header);
  if (!parsePngDimensions(firstBytes)
    && firstBytes[0] === 0xff && firstBytes[1] === 0xd8 && file.size > firstBytes.length) {
    const headerLength = Math.min(file.size, MAX_JPEG_HEADER_BYTES);
    header = await readBlob(file.slice(0, headerLength), 'arrayBuffer', signal);
  }
  ensureNotAborted(signal);
  const { mimeType, dimensions: headerDimensions } = detectImage(file, header);
  validateSourceDimensions(headerDimensions);
  await validateFileEndMarker(file, mimeType, signal);

  const sourcePreviewUrl = URL.createObjectURL(file);
  let previewUrl = sourcePreviewUrl;
  let keepPreviewUrl = false;
  try {
    const working = await makeWorkingImage(
      file, sourcePreviewUrl, mimeType, headerDimensions, signal
    );
    if (!working.isOriginal) {
      previewUrl = URL.createObjectURL(working.file);
      URL.revokeObjectURL(sourcePreviewUrl);
    }
    const payloadError = includeDataUri && working.file.size > MAX_SIGNATURE_IMAGE_BYTES
      ? 'The processed image exceeds the existing 1 MiB signature API limit.'
      : '';
    let dataUri = payloadError || !includeDataUri
      ? '' : await readBlob(working.file, 'dataUrl', signal);
    ensureNotAborted(signal);
    if (dataUri && typeof dataUri !== 'string') throw new Error('Unable to read image data.');
    if (dataUri) dataUri = dataUri.replace(/^data:[^;]*;base64,/, `data:${mimeType};base64,`);
    keepPreviewUrl = true;
    return {
      file: working.file,
      fileName: file.name || 'image',
      mimeType,
      width: working.width,
      height: working.height,
      sourceBytes: working.file.size,
      originalWidth: headerDimensions.width,
      originalHeight: headerDimensions.height,
      originalBytes: file.size,
      previewUrl,
      dataUri,
      payloadError
    };
  } finally {
    if (!keepPreviewUrl) {
      URL.revokeObjectURL(previewUrl);
      if (previewUrl !== sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    }
  }
}
