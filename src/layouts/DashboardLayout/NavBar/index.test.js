/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { MemoryRouter } from 'react-router-dom';
import NavBar from './index';

jest.mock('src/components/Logo', () => () => null);
jest.mock('./NavItem', () => ({ href, title }) => <a href={href}>{title}</a>);
jest.mock('react-perfect-scrollbar', () => ({ children }) => <div>{children}</div>);
jest.mock('@material-ui/core', () => {
  const mockReact = jest.requireActual('react');
  const passthrough = ({ children }) => mockReact.createElement('div', null, children);
  return {
    Box: passthrough,
    Divider: () => null,
    Drawer: passthrough,
    Hidden: passthrough,
    IconButton: ({ children, onClick }) => mockReact.createElement('button', { onClick }, children),
    List: passthrough,
    ListSubheader: passthrough,
    Typography: passthrough,
    makeStyles: () => () => ({})
  };
});

describe('Shared Data navigation rendering', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('renders the Driver Information link for users across permission profiles', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/safety/drivers"]')).not.toBeNull();
    expect(container.textContent).toContain('SHARED DATA');
  });
});
