/* eslint-env jest */
import React, { useState } from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import DateField from './DateField';

let container;
let latest;
// eslint-disable-next-line react/prop-types
const Owner = ({ start, ...props }) => {
  const [value, setValue] = useState(start);
  latest = { value, setValue };
  return <DateField label="วันที่" value={value} onChange={(event) => setValue(event.target.value)} {...props} />;
};
const render = (props) => act(() => { ReactDOM.render(<Owner {...props} />, container); });
const input = () => container.querySelector('input');
const type = (value) => act(() => { input().value = value; Simulate.change(input()); });

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});
afterEach(() => {
  ReactDOM.unmountComponentAtNode(container);
  container.remove();
});

it('shows day/month/year and hands back an ISO date', () => {
  render({ start: '2026-12-05' });
  expect(input().value).toBe('05/12/2026');
  type('07/11/2026');
  expect(latest.value).toBe('2026-11-07');
  act(() => latest.setValue('2027-01-31'));
  expect(input().value).toBe('31/01/2027');
});

it('keeps half-typed text, reports it empty and blocks the form', () => {
  render({ start: '2026-12-05' });
  type('07/1');
  expect(latest.value).toBe('');
  expect(input().value).toContain('07/1');
  expect(input().checkValidity()).toBe(false);
  type('');
  expect(input().checkValidity()).toBe(true);
});

it('marks a date outside the limits', () => {
  render({ start: '2026-12-05', inputProps: { min: '2026-12-10', max: '2026-12-20' } });
  expect(container.textContent).toContain('ต้องไม่ก่อน 10/12/2026');
  type('21/12/2026');
  expect(container.textContent).toContain('ต้องไม่หลัง 20/12/2026');
  type('20/12/2026');
  expect(input().checkValidity()).toBe(true);
});

it('picks a month', () => {
  render({ start: '2026-12', type: 'month' });
  expect(input().value).toBe('12/2026');
  type('03/2027');
  expect(latest.value).toBe('2027-03');
});
