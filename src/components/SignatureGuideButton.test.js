/* global afterEach, beforeEach, expect, it */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import SignatureGuideButton from './SignatureGuideButton';

let container;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  act(() => { ReactDOM.render(<SignatureGuideButton />, container); });
});
afterEach(() => {
  act(() => { ReactDOM.unmountComponentAtNode(container); });
  container.remove();
});

it('loads the video only after a click, and keeps the steps when it cannot play', () => {
  expect(document.querySelector('video')).toBe(null);
  act(() => { Simulate.click(container.querySelector('button')); });
  const video = document.querySelector('video');
  expect(video.getAttribute('src')).toBe('/static/videos/signature-guide-draw-v1.mp4');
  act(() => { Simulate.error(video); });
  expect(document.querySelector('video')).toBe(null);
  expect(document.body.textContent).toContain('เปิดวิดีโอไม่ได้');
  expect(document.querySelectorAll('ol li')).toHaveLength(4);
});

it('plays the picture guide on the second tab, with the phone camera note', () => {
  act(() => { Simulate.click(container.querySelector('button')); });
  expect(document.body.textContent).not.toContain('ถ่ายรูปจากกล้องได้เลย');
  act(() => { Simulate.error(document.querySelector('video')); });
  act(() => { Simulate.click(document.querySelectorAll('[role="tab"]')[1]); });
  // a video that failed on the first tab does not hide this one
  expect(document.querySelector('video').getAttribute('src')).toBe('/static/videos/signature-guide-image-v1.mp4');
  expect(document.body.textContent).toContain('ถ่ายรูปจากกล้องได้เลย');
});
