/* global afterEach, beforeEach, describe, expect, it, jest */
/* eslint-disable react/prop-types */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import DocumentCropEditor from './DocumentCropEditor';

jest.mock('@material-ui/core', () => {
  const ReactForMock = jest.requireActual('react');
  return {
    Box: ({ children, ...props }) => ReactForMock.createElement('div', props, children),
    Typography: ({ children, ...props }) => ReactForMock.createElement('p', props, children),
    makeStyles: () => () => ({})
  };
});
jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => {
    const ReactForMock = jest.requireActual('react');
    return ReactForMock.createElement('div', { role: 'alert' }, children);
  }
}));

describe('DocumentCropEditor', () => {
  let container;
  let originalImage;
  let originalPointerEvent;
  let onPointsChange;
  let onValidationChange;
  const points = [
    { x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 },
    { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }
  ];
  const render = (cropMode = 'perspective') => {
    act(() => {
      ReactDOM.render(
        <DocumentCropEditor
          sourceImage={{ width: 400, height: 300, previewUrl: 'blob:crop-test' }}
          rotation={0}
          points={points}
          cropMode={cropMode}
          onPointsChange={onPointsChange}
          onValidationChange={onValidationChange}
        />,
        container
      );
    });
  };
  const settle = async () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    originalImage = global.Image;
    originalPointerEvent = window.PointerEvent;
    window.PointerEvent = undefined;
    global.Image = class MockImage {
      set src(value) {
        if (value) setTimeout(() => this.onload && this.onload(), 0);
      }
    };
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      clearRect: jest.fn(),
      translate: jest.fn(),
      rotate: jest.fn(),
      drawImage: jest.fn(),
      setTransform: jest.fn()
    });
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300
    });
    onPointsChange = jest.fn();
    onValidationChange = jest.fn();
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
    HTMLCanvasElement.prototype.getContext.mockRestore();
    Element.prototype.getBoundingClientRect.mockRestore();
    global.Image = originalImage;
    if (originalPointerEvent) window.PointerEvent = originalPointerEvent;
    else delete window.PointerEvent;
  });

  it('exposes four labeled keyboard-adjustable handles and reports valid geometry', async () => {
    render();
    await settle();
    const handles = container.querySelectorAll('circle[role="slider"]');
    expect(handles).toHaveLength(4);
    expect(handles[0].getAttribute('aria-label')).toBe('Top-left document corner');
    expect(onValidationChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ valid: true })
    );
    act(() => { Simulate.keyDown(handles[0], { key: 'ArrowRight' }); });
    expect(onPointsChange).toHaveBeenLastCalledWith([
      { x: 0.11, y: 0.1 }, points[1], points[2], points[3]
    ]);
  });

  it('maps mouse dragging through the displayed image coordinates', async () => {
    render();
    await settle();
    const handle = container.querySelector('circle[role="slider"]');
    const overlay = container.querySelector('svg');
    act(() => {
      Simulate.mouseDown(handle, { clientX: 40, clientY: 30 });
      Simulate.mouseMove(overlay, { clientX: 80, clientY: 60 });
      Simulate.mouseUp(overlay);
    });
    expect(onPointsChange).toHaveBeenLastCalledWith([
      { x: 0.2, y: 0.2 }, points[1], points[2], points[3]
    ]);
  });

  it('maps touch dragging through normalized source coordinates', async () => {
    render();
    await settle();
    const handle = container.querySelector('circle[role="slider"]');
    const overlay = container.querySelector('svg');
    const touchStart = { clientX: 40, clientY: 30 };
    const touchMove = { clientX: 120, clientY: 90 };
    act(() => {
      Simulate.touchStart(handle, { touches: [touchStart] });
      Simulate.touchMove(overlay, { touches: [touchMove] });
      Simulate.touchEnd(overlay, { changedTouches: [touchMove] });
    });
    expect(onPointsChange).toHaveBeenLastCalledWith([
      { x: 0.3, y: 0.3 }, points[1], points[2], points[3]
    ]);
  });

  it('drags a perspective edge by moving both adjacent corners together', async () => {
    render();
    await settle();
    const topEdge = container.querySelector('[aria-label="Top document boundary"]');
    const overlay = container.querySelector('svg');
    act(() => {
      Simulate.mouseDown(topEdge, { clientX: 200, clientY: 30 });
      Simulate.mouseMove(overlay, { clientX: 200, clientY: 60 });
      Simulate.mouseUp(overlay);
    });
    expect(onPointsChange).toHaveBeenLastCalledWith([
      { x: 0.1, y: 0.2 }, { x: 0.9, y: 0.2 }, points[2], points[3]
    ]);
  });

  it('keeps edge and corner dragging rectangular in rectangle mode', async () => {
    render('rectangle');
    await settle();
    const rightEdge = container.querySelector('[aria-label="Right document boundary"]');
    const overlay = container.querySelector('svg');
    act(() => {
      Simulate.mouseDown(rightEdge, { clientX: 360, clientY: 150 });
      Simulate.mouseMove(overlay, { clientX: 300, clientY: 150 });
      Simulate.mouseUp(overlay);
    });
    expect(onPointsChange).toHaveBeenLastCalledWith([
      points[0], { x: 0.75, y: 0.1 }, { x: 0.75, y: 0.9 }, points[3]
    ]);
  });
});
