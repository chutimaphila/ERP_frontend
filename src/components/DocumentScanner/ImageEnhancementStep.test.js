/* global afterEach, beforeEach, describe, expect, it, jest */
/* eslint-disable react/prop-types */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { renderSignatureEnhancement } from 'src/utils/imageProcessing/imageEnhancement';
import ImageEnhancementStep from './ImageEnhancementStep';

jest.mock('src/utils/imageProcessing/imageEnhancement', () => ({
  renderSignatureEnhancement: jest.fn()
}));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  return {
    Box: ({ children, ...props }) => ReactForMaterial.createElement('div', props, children),
    Button: ({ children, startIcon, ...props }) => ReactForMaterial.createElement(
      'button', props, startIcon, children
    ),
    Typography: ({
      children, gutterBottom, variant, color, ...props
    }) => (
      ReactForMaterial.createElement('p', props, children)
    ),
    makeStyles: () => () => ({
      frame: 'frame',
      checkerboard: 'checkerboard',
      options: 'options',
      optionGroup: 'optionGroup',
      optionButtons: 'optionButtons',
      original: 'original',
      originalFrame: 'originalFrame',
      actions: 'actions'
    })
  };
});
jest.mock('@material-ui/lab', () => ({
  Alert: ({ children, ...props }) => {
    const ReactForLab = jest.requireActual('react');
    return ReactForLab.createElement('div', props, children);
  }
}));

describe('ImageEnhancementStep', () => {
  let container;
  let onBack;
  let onFinalize;
  let originalGetContext;
  let originalRequestAnimationFrame;
  let originalCancelAnimationFrame;
  const context = { drawImage: jest.fn() };
  const baseImage = { canvas: { width: 240, height: 160 } };

  function EnhancementHarness(props) {
    const [settings, setSettings] = React.useState({
      backgroundMode: 'original', inkMode: 'original'
    });
    return (
      <ImageEnhancementStep
        {...props}
        settings={settings}
        onSettingsChange={setSettings}
      />
    );
  }

  const render = () => {
    act(() => {
      ReactDOM.render(
        <EnhancementHarness baseImage={baseImage} onBack={onBack} onFinalize={onFinalize} />,
        container
      );
    });
  };
  const settle = async () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)));

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    onBack = jest.fn();
    onFinalize = jest.fn();
    renderSignatureEnhancement.mockReset();
    context.drawImage.mockClear();
    originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = jest.fn(() => context);
    originalRequestAnimationFrame = window.requestAnimationFrame;
    originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback) => setTimeout(callback, 0);
    window.cancelAnimationFrame = (timer) => clearTimeout(timer);
  });

  afterEach(async () => {
    await act(async () => {
      ReactDOM.unmountComponentAtNode(container);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    container.remove();
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    window.requestAnimationFrame = originalRequestAnimationFrame;
    window.cancelAnimationFrame = originalCancelAnimationFrame;
  });

  it('shows two independent, inline option groups and the processed preview', async () => {
    render();
    await settle();
    const groups = container.querySelectorAll('[role="group"]');
    expect(groups).toHaveLength(2);
    expect(groups[0].getAttribute('aria-label')).toBe('พื้นหลัง');
    expect(groups[1].getAttribute('aria-label')).toBe('สีลายเซ็น');
    expect(groups[0].querySelectorAll('button')).toHaveLength(2);
    expect(groups[1].querySelectorAll('button')).toHaveLength(2);
    expect(Array.from(groups[0].querySelectorAll('button')).map((button) => button.textContent))
      .toEqual(['ต้นฉบับ', 'โปร่งใส']);
    expect(Array.from(groups[1].querySelectorAll('button')).map((button) => button.textContent))
      .toEqual(['สีต้นฉบับ', 'ขาวดำ']);
    expect(container.querySelectorAll('[aria-pressed="true"]')).toHaveLength(2);
    expect(container.querySelector('select')).toBeNull();
    expect(container.querySelectorAll('input[type="range"]')).toHaveLength(0);
    expect(container.textContent).not.toContain('สีเทา');
    expect(container.textContent).not.toContain('ปรับชัด');
    expect(renderSignatureEnhancement).toHaveBeenLastCalledWith(
      expect.any(HTMLCanvasElement), expect.any(HTMLCanvasElement),
      { backgroundMode: 'original', inkMode: 'original' }
    );
    const previewBase = renderSignatureEnhancement.mock.calls.slice(-1)[0][0];
    expect(previewBase.width).toBe(240);
    expect(previewBase.height).toBe(160);
  });

  it('changes either group independently and shows a checkerboard for transparency', async () => {
    render();
    await settle();
    const groups = container.querySelectorAll('[role="group"]');
    await act(async () => { Simulate.click(groups[0].querySelectorAll('button')[1]); });
    await settle();
    expect(groups[0].querySelectorAll('button')[1].getAttribute('aria-pressed')).toBe('true');
    expect(groups[1].querySelectorAll('button')[0].getAttribute('aria-pressed')).toBe('true');
    expect(renderSignatureEnhancement).toHaveBeenLastCalledWith(
      expect.any(HTMLCanvasElement), expect.any(HTMLCanvasElement),
      { backgroundMode: 'transparent', inkMode: 'original' }
    );
    expect(container.querySelector('.checkerboard')).not.toBeNull();

    await act(async () => { Simulate.click(groups[1].querySelectorAll('button')[1]); });
    await settle();
    expect(renderSignatureEnhancement).toHaveBeenLastCalledWith(
      expect.any(HTMLCanvasElement), expect.any(HTMLCanvasElement),
      { backgroundMode: 'transparent', inkMode: 'blackWhite' }
    );
    expect(groups[0].querySelectorAll('button')[1].getAttribute('aria-pressed')).toBe('true');
    expect(groups[1].querySelectorAll('button')[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('cancels stale preview frames and finalizes only the current selections', async () => {
    render();
    await settle();
    const groups = container.querySelectorAll('[role="group"]');
    act(() => {
      Simulate.click(groups[0].querySelectorAll('button')[1]);
      Simulate.click(groups[1].querySelectorAll('button')[1]);
    });
    await settle();
    expect(renderSignatureEnhancement).toHaveBeenLastCalledWith(
      expect.any(HTMLCanvasElement), expect.any(HTMLCanvasElement),
      { backgroundMode: 'transparent', inkMode: 'blackWhite' }
    );
    act(() => { Simulate.click(container.querySelector('.actions button:last-child')); });
    expect(onFinalize).toHaveBeenCalledWith({
      backgroundMode: 'transparent', inkMode: 'blackWhite'
    });
    expect(onBack).not.toHaveBeenCalled();
  });

  it('keeps crop navigation available without applying or saving automatically', () => {
    render();
    act(() => { Simulate.click(container.querySelector('.actions button:first-child')); });
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onFinalize).not.toHaveBeenCalled();
  });
});
