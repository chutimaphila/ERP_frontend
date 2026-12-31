/* global afterEach, beforeEach, expect, it, jest */
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import { Dialog, Menu } from '@material-ui/core';
import useAutoRefresh from './useAutoRefresh';

const MINUTE = 60 * 1000;
let container;
let now;
let refresh;
/* eslint-disable react/prop-types */
function Page({ enabled = true, dialog = false }) {
  useAutoRefresh(refresh, enabled);
  return (
    <>
      <Dialog open={dialog} transitionDuration={0}><p>form</p></Dialog>
      <Menu open={false} keepMounted><li>account menu</li></Menu>
    </>
  );
}
/* eslint-enable react/prop-types */
const show = (props) => act(() => { render(<Page {...props} />, container); });
const halfMinute = () => {
  now += MINUTE / 2;
  act(() => { jest.advanceTimersByTime(MINUTE / 2); });
};
const wait = (minutes) => {
  for (let step = 0; step < minutes * 2; step += 1) halfMinute();
};
const comeBack = () => act(() => { document.dispatchEvent(new Event('visibilitychange')); });
const hide = (hidden) => Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });

beforeEach(() => {
  jest.useFakeTimers();
  now = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  refresh = jest.fn();
  container = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  unmountComponentAtNode(container);
  container.remove();
  hide(false);
  Date.now.mockRestore();
  jest.useRealTimers();
});

it('refreshes every 5 minutes until the page is left', () => {
  show();
  wait(4);
  expect(refresh).not.toHaveBeenCalled();
  wait(6);
  expect(refresh).toHaveBeenCalledTimes(2);
  unmountComponentAtNode(container);
  wait(10);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it('leaves a hidden tab alone and catches up on return, at most once a minute', () => {
  show();
  hide(true);
  wait(20);
  expect(refresh).not.toHaveBeenCalled();
  hide(false);
  comeBack();
  comeBack();
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('waits for an open dialog and for unsaved work', () => {
  show({ dialog: true });
  wait(10);
  expect(refresh).not.toHaveBeenCalled();
  show({ dialog: false });
  wait(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  show({ enabled: false });
  wait(10);
  comeBack();
  expect(refresh).toHaveBeenCalledTimes(1);
});
