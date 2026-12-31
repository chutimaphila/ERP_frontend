/* global afterEach, beforeEach, expect, it */
import React from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act } from 'react-dom/test-utils';
import useSessionState, { forgetSessionState } from './useSessionState';

let container;
let set;
function Page({ initial }) { // eslint-disable-line react/prop-types
  const [value, setValue] = useSessionState('page.search', initial);
  set = setValue;
  return <p>{value}</p>;
}
const open = (initial) => act(() => { render(<Page initial={initial} />, container); });
const leave = () => unmountComponentAtNode(container);

beforeEach(() => { container = document.createElement('div'); });
afterEach(leave);

it('finds the search again on coming back, and nothing after a refresh or sign-out', () => {
  open('');
  act(() => set('S0'));
  act(() => set((text) => `${text}1`));
  leave();
  open('');
  expect(container.textContent).toBe('S01');
  // a browser refresh keeps sessionStorage, so nothing may be written there
  expect(window.sessionStorage).toHaveLength(0);
  leave();
  forgetSessionState();
  open('');
  expect(container.textContent).toBe('');
});

it('works out an untouched default again, so "today" does not stay yesterday', () => {
  open('2026-12-30');
  leave();
  open(() => '2026-12-31');
  expect(container.textContent).toBe('2026-12-31');
});
