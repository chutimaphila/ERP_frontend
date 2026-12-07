/* global describe, expect, it */
import {
  moveCropCorner,
  moveCropEdge,
  toRectangularCrop
} from './cropGeometry';

const rectangle = [
  { x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }
];

describe('direct document crop boundary adjustment', () => {
  it('converts perspective points to their enclosing rectangle without losing the selected area', () => {
    const perspective = [
      { x: 0.2, y: 0.1 }, { x: 0.8, y: 0.18 },
      { x: 0.9, y: 0.86 }, { x: 0.1, y: 0.9 }
    ];
    expect(toRectangularCrop(perspective)).toEqual([
      { x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }
    ]);
  });

  it('moves each rectangle edge independently and keeps opposite sides aligned', () => {
    const top = moveCropEdge(rectangle, 0, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.2 }, 'rectangle', 400, 300);
    expect(top).toEqual([
      { x: 0.1, y: 0.2 }, { x: 0.9, y: 0.2 },
      rectangle[2], rectangle[3]
    ]);
    const right = moveCropEdge(rectangle, 1, { x: 0.9, y: 0.5 }, { x: 0.75, y: 0.5 }, 'rectangle', 400, 300);
    expect(right[1].x).toBe(0.75);
    expect(right[2].x).toBe(0.75);
    expect(right[0].x).toBe(0.1);
  });

  it('moves both adjacent perspective points together and preserves a valid quad', () => {
    const perspective = [
      { x: 0.2, y: 0.1 }, { x: 0.8, y: 0.18 },
      { x: 0.9, y: 0.86 }, { x: 0.1, y: 0.9 }
    ];
    const moved = moveCropEdge(
      perspective, 0, { x: 0.5, y: 0.14 }, { x: 0.5, y: 0.2 }, 'perspective', 400, 300
    );
    expect(moved[0]).toEqual({ x: 0.2, y: 0.16 });
    expect(moved[1]).toEqual({ x: 0.8, y: 0.24 });
    expect(moved[2]).toEqual(perspective[2]);
    expect(moved[3]).toEqual(perspective[3]);
  });

  it('keeps rectangle corners rectangular and rejects adjustments below minimum size', () => {
    const corner = moveCropCorner(rectangle, 0, { x: 0.25, y: 0.25 }, 'rectangle', 400, 300);
    expect(corner).toEqual([
      { x: 0.25, y: 0.25 }, { x: 0.9, y: 0.25 },
      { x: 0.9, y: 0.9 }, { x: 0.25, y: 0.9 }
    ]);
    const unchanged = moveCropEdge(
      rectangle, 0, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.899 }, 'rectangle', 400, 300
    );
    expect(unchanged).toBe(rectangle);
  });
});
