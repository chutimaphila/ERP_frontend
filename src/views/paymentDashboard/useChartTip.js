import { useRef, useState } from 'react';

/** Which mark is pointed at, and where: at the mouse, or on the mark itself for keyboard focus. */
export default function useChartTip() {
  const box = useRef(null);
  const [tip, setTip] = useState(null);
  const place = (index, x, y) => {
    const { left, top, width } = box.current.getBoundingClientRect();
    setTip({
      index, x: x - left, y: y - top, width
    });
  };
  const mark = (index) => ({
    onMouseMove: (event) => place(index, event.clientX, event.clientY),
    onFocus: (event) => {
      // a click focuses too: keep the tip at the mouse
      if (tip && tip.index === index) return;
      const { left, top, width } = event.currentTarget.getBoundingClientRect();
      place(index, left + width / 2, top);
    },
    onBlur: () => setTip(null)
  });
  return {
    tip, mark, box: { ref: box, onMouseLeave: () => setTip(null) }
  };
}
