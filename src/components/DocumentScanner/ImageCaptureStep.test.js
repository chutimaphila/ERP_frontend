/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import ImageCaptureStep from './ImageCaptureStep';

jest.mock('react-feather', () => ({ Image: () => null }));
jest.mock('@material-ui/core', () => {
  const ReactForMock = jest.requireActual('react');
  return {
    Box: ({
      children, display, alignItems, flexWrap, gridGap, justifyContent, ...props
    }) => ReactForMock.createElement('div', props, children),
    Button: ({ children, startIcon, ...props }) => (
      ReactForMock.createElement('button', props, startIcon, children)
    ),
    Typography: ({ children, gutterBottom, ...props }) => (
      ReactForMock.createElement('p', props, children)
    )
  };
});

describe('ImageCaptureStep native image picker', () => {
  let container;
  let onSelectFile;

  const render = () => act(() => {
    ReactDOM.render(<ImageCaptureStep onSelectFile={onSelectFile} />, container);
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('exposes one gallery/camera-capable native picker without forcing a source', () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    onSelectFile = jest.fn();
    render();
    const inputs = container.querySelectorAll('input[type="file"]');
    expect(inputs).toHaveLength(1);
    expect(inputs[0].getAttribute('capture')).toBeNull();
    expect(inputs[0].getAttribute('accept')).toContain('image/jpeg');
    expect(container.querySelectorAll('button')).toHaveLength(1);
    expect(container.textContent).toContain('เพิ่มรูปภาพลายเซ็น');
  });

  it('routes a selected file through the shared callback and permits selecting it again', () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    onSelectFile = jest.fn();
    render();
    const input = container.querySelector('input[type="file"]');
    const file = new File(['synthetic'], 'signature.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    Simulate.change(input);
    expect(onSelectFile).toHaveBeenCalledWith(file);
    expect(input.value).toBe('');
    Simulate.change(input);
    expect(onSelectFile).toHaveBeenCalledTimes(2);
  });
});
