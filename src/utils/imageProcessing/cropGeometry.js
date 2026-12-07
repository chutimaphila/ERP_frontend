import { validateQuadrilateral } from './documentGeometry';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function minimumCropSize(width, height) {
  return {
    x: Math.min(0.49, 24 / width),
    y: Math.min(0.49, 24 / height)
  };
}

export function toRectangularCrop(points) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return [
    { x: left, y: top }, { x: right, y: top },
    { x: right, y: bottom }, { x: left, y: bottom }
  ];
}

export function moveCropEdge(points, edgeIndex, startPoint, currentPoint, mode, width, height) {
  if (!Array.isArray(points) || points.length !== 4 || edgeIndex < 0 || edgeIndex > 3) {
    return points;
  }
  const next = points.map((point) => ({ ...point }));
  const min = minimumCropSize(width, height);
  if (mode === 'rectangle') {
    if (edgeIndex === 0) {
      const y = clamp(currentPoint.y, 0, points[2].y - min.y);
      next[0].y = y;
      next[1].y = y;
    } else if (edgeIndex === 1) {
      const x = clamp(currentPoint.x, points[0].x + min.x, 1);
      next[1].x = x;
      next[2].x = x;
    } else if (edgeIndex === 2) {
      const y = clamp(currentPoint.y, points[0].y + min.y, 1);
      next[2].y = y;
      next[3].y = y;
    } else {
      const x = clamp(currentPoint.x, 0, points[1].x - min.x);
      next[0].x = x;
      next[3].x = x;
    }
  } else {
    const deltaX = currentPoint.x - startPoint.x;
    const deltaY = currentPoint.y - startPoint.y;
    const indexes = [edgeIndex, (edgeIndex + 1) % 4];
    const selected = indexes.map((index) => points[index]);
    const minX = Math.min(...selected.map((point) => point.x));
    const maxX = Math.max(...selected.map((point) => point.x));
    const minY = Math.min(...selected.map((point) => point.y));
    const maxY = Math.max(...selected.map((point) => point.y));
    const dx = clamp(deltaX, -minX, 1 - maxX);
    const dy = clamp(deltaY, -minY, 1 - maxY);
    indexes.forEach((index) => {
      next[index].x += dx;
      next[index].y += dy;
    });
  }
  return validateQuadrilateral(next, width, height).valid ? next : points;
}

export function moveCropCorner(points, cornerIndex, point, mode, width, height) {
  if (!Array.isArray(points) || points.length !== 4 || cornerIndex < 0 || cornerIndex > 3) {
    return points;
  }
  const next = points.map((current) => ({ ...current }));
  if (mode === 'rectangle') {
    const min = minimumCropSize(width, height);
    const isLeft = cornerIndex === 0 || cornerIndex === 3;
    const isTop = cornerIndex === 0 || cornerIndex === 1;
    const opposite = points[(cornerIndex + 2) % 4];
    const x = isLeft
      ? clamp(point.x, 0, opposite.x - min.x)
      : clamp(point.x, opposite.x + min.x, 1);
    const y = isTop
      ? clamp(point.y, 0, opposite.y - min.y)
      : clamp(point.y, opposite.y + min.y, 1);
    if (cornerIndex === 0) {
      next[0] = { x, y }; next[1].y = y; next[3].x = x;
    } else if (cornerIndex === 1) {
      next[1] = { x, y }; next[0].y = y; next[2].x = x;
    } else if (cornerIndex === 2) {
      next[2] = { x, y }; next[1].x = x; next[3].y = y;
    } else {
      next[3] = { x, y }; next[0].x = x; next[2].y = y;
    }
  } else {
    next[cornerIndex] = {
      x: clamp(point.x, 0, 1),
      y: clamp(point.y, 0, 1)
    };
  }
  return validateQuadrilateral(next, width, height).valid ? next : points;
}
