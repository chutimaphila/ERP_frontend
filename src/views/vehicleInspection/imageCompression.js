export const IMAGE_COMPRESSION_DEFAULTS = {
  maxInputBytes: 10 * 1024 * 1024,
  maxLongestEdge: 1280,
  targetBytes: 300 * 1024,
  maxOutputBytes: 1024 * 1024,
  qualities: [0.75, 0.65, 0.55, 0.45],
  dimensionAttempts: 6
};

const supportedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

function createImageError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function validateImageFile(file, maxInputBytes = IMAGE_COMPRESSION_DEFAULTS.maxInputBytes) {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    throw createImageError('EMPTY_IMAGE', 'ไฟล์รูปภาพว่างหรือไม่ถูกต้อง');
  }
  if (!supportedImageTypes.includes(file.type)) {
    throw createImageError('UNSUPPORTED_IMAGE_TYPE', 'รองรับไฟล์ JPG, PNG และ WebP เท่านั้น');
  }
  if (file.size > maxInputBytes) {
    throw createImageError('IMAGE_TOO_LARGE', 'ไฟล์รูปภาพมีขนาดเกิน 10 MB');
  }
  return true;
}

export function calculateImageDimensions(width, height, maxLongestEdge) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw createImageError('INVALID_IMAGE_DIMENSIONS', 'ไม่สามารถอ่านขนาดรูปภาพได้');
  }
  const longestEdge = Math.max(width, height);
  const scale = Math.min(1, maxLongestEdge / longestEdge);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

async function decodeImage(file) {
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    return window.createImageBitmap(file, { imageOrientation: 'from-image' });
  }
  if (typeof Image === 'undefined' || typeof URL === 'undefined'
    || typeof URL.createObjectURL !== 'function') {
    throw createImageError('IMAGE_DECODE_UNSUPPORTED', 'เบราว์เซอร์นี้ไม่รองรับการอ่านรูปภาพ');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(createImageError('CORRUPT_IMAGE', 'ไม่สามารถเปิดไฟล์รูปภาพได้'));
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(createImageError('CANVAS_COMPRESSION_FAILED', 'เบราว์เซอร์นี้ไม่รองรับการบีบอัดรูปภาพ'));
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(createImageError('CANVAS_COMPRESSION_FAILED', 'บีบอัดรูปภาพไม่สำเร็จ'));
        return;
      }
      resolve(blob);
    }, 'image/jpeg', quality);
  });
}

export async function compressInspectionImage(file, options = {}) {
  const settings = { ...IMAGE_COMPRESSION_DEFAULTS, ...options };
  validateImageFile(file, settings.maxInputBytes);
  let decoded;
  try {
    decoded = await decodeImage(file);
    const sourceWidth = decoded.width || decoded.naturalWidth;
    const sourceHeight = decoded.height || decoded.naturalHeight;
    const dimensions = calculateImageDimensions(sourceWidth, sourceHeight, settings.maxLongestEdge);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw createImageError('CANVAS_COMPRESSION_FAILED', 'สร้างพื้นที่บีบอัดรูปภาพไม่สำเร็จ');

    const encodeAtQuality = async (qualityIndex) => {
      const blob = await canvasToBlob(canvas, settings.qualities[qualityIndex]);
      if (blob.size <= settings.targetBytes
        || qualityIndex + 1 >= settings.qualities.length) return blob;
      return encodeAtQuality(qualityIndex + 1);
    };
    const compressAtDimensions = async (currentDimensions, attempt) => {
      canvas.width = currentDimensions.width;
      canvas.height = currentDimensions.height;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, currentDimensions.width, currentDimensions.height);
      context.drawImage(decoded, 0, 0, currentDimensions.width, currentDimensions.height);
      const blob = await encodeAtQuality(0);
      if (blob.size <= settings.targetBytes
        || attempt + 1 >= settings.dimensionAttempts) {
        return { blob, dimensions: currentDimensions };
      }
      if (attempt + 1 >= settings.dimensionAttempts) return { blob, dimensions: currentDimensions };
      return compressAtDimensions({
        width: Math.max(1, Math.round(currentDimensions.width * 0.85)),
        height: Math.max(1, Math.round(currentDimensions.height * 0.85))
      }, attempt + 1);
    };
    const compressed = await compressAtDimensions(dimensions, 0);
    const compressedBlob = compressed.blob;
    const outputDimensions = compressed.dimensions;

    if (!compressedBlob || compressedBlob.size > settings.maxOutputBytes) {
      throw createImageError('IMAGE_COMPRESSION_LIMIT', 'รูปภาพยังมีขนาดใหญ่เกินไปหลังบีบอัด กรุณาเลือกภาพอื่น');
    }
    return {
      blob: compressedBlob,
      fileName: `${String(file.name || 'inspection-image').replace(/\.[^.]+$/, '')}.jpg`,
      mimeType: 'image/jpeg',
      size: compressedBlob.size,
      width: outputDimensions.width,
      height: outputDimensions.height
    };
  } catch (error) {
    if (error && error.code) throw error;
    throw createImageError('IMAGE_COMPRESSION_FAILED', 'บีบอัดรูปภาพไม่สำเร็จ กรุณาลองใหม่');
  } finally {
    if (decoded && typeof decoded.close === 'function') decoded.close();
  }
}

export function getImageErrorMessage(error) {
  const messages = {
    EMPTY_IMAGE: 'ไฟล์รูปภาพว่างหรือไม่ถูกต้อง',
    UNSUPPORTED_IMAGE_TYPE: 'รองรับไฟล์ JPG, PNG และ WebP เท่านั้น',
    IMAGE_TOO_LARGE: 'ไฟล์รูปภาพมีขนาดเกิน 10 MB',
    CORRUPT_IMAGE: 'ไฟล์รูปภาพเสียหายหรือไม่สามารถเปิดได้',
    IMAGE_DECODE_UNSUPPORTED: 'เบราว์เซอร์นี้ไม่รองรับการอ่านรูปภาพ',
    CANVAS_COMPRESSION_FAILED: 'บีบอัดรูปภาพไม่สำเร็จ กรุณาลองใหม่',
    IMAGE_COMPRESSION_LIMIT: 'รูปภาพยังมีขนาดใหญ่เกินไปหลังบีบอัด กรุณาเลือกภาพอื่น'
  };
  return messages[error && error.code] || 'ประมวลผลรูปภาพไม่สำเร็จ กรุณาลองใหม่';
}
