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

describe('ERP navigation rendering', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('renders shared and department sections with eight department links', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const navigationPaths = Array.from(container.querySelectorAll('a'))
      .map((link) => link.getAttribute('href'))
      .filter((path) => path.startsWith('/app/'));
    expect(navigationPaths.filter((path) => path === '/app/safety/drivers')).toHaveLength(2);
    expect(new Set(navigationPaths).size).toBe(17);
    expect(container.textContent).toContain('MASTER DATA');
    expect(container.textContent).toContain('DOCUMENT SERVICES');
    expect(container.textContent).toContain('KPI MANAGEMENT');
    expect(container.textContent).toContain('HR & GA');
    expect(container.textContent).toContain('OPERATION CONTROL');
    expect(container.textContent).toContain('MAINTENANCE');
    expect(container.textContent).toContain('SAFETY');
    expect(container.textContent).toContain('MANAGING DIRECTOR');
    expect(navigationPaths).toContain('/app/operation-control/booking');
    expect(navigationPaths).toContain('/app/safety/accidents');
    expect(navigationPaths).toContain('/app/maintenance/vehicle-inspection');
    expect(navigationPaths).toHaveLength(34);
  });

  it('collapses a section without hiding links in other sections', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const masterSectionToggle = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('MASTER DATA'));

    masterSectionToggle.click();

    expect(container.querySelectorAll('a[href="/app/master-data/employees"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/document-services/center"]')).toHaveLength(2);
  });

  it('collapses a department section without hiding shared navigation links', () => {
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    const operationSectionToggle = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent.includes('OPERATION CONTROL'));

    operationSectionToggle.click();

    expect(container.querySelectorAll('a[href="/app/operation-control/booking"]')).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/app/safety/drivers"]')).toHaveLength(2);
  });
});
