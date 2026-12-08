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
    Collapse: ({ children, in: isOpen }) => (isOpen ? passthrough({ children }) : null),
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

describe('Shared Modules navigation rendering', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('renders all shared module sections and keeps one Driver Information link', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const navigationPaths = Array.from(container.querySelectorAll('a'))
      .map((link) => link.getAttribute('href'))
      .filter((path) => path.startsWith('/app/'));
    expect(navigationPaths.filter((path) => path === '/app/safety/drivers')).toHaveLength(2);
    expect(new Set(navigationPaths).size).toBe(9);
    expect(container.textContent).toContain('MASTER DATA');
    expect(container.textContent).toContain('DOCUMENT SERVICES');
    expect(container.textContent).toContain('KPI MANAGEMENT');
    expect(navigationPaths).toHaveLength(18);
  });

  it('collapses a section without hiding links in other sections', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const masterSectionToggle = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('MASTER DATA'));

    masterSectionToggle.click();

    expect(container.querySelectorAll('a[href="/app/master-data/employees"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/document-services/center"]')).toHaveLength(2);
  });
});
