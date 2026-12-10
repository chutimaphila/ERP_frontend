/* global afterEach, beforeEach, describe, expect, it */
import React from 'react';
import ReactDOM from 'react-dom';
import { BrowserRouter, Link } from 'react-router-dom';
import { normalizeAppBasePath } from './index';

describe('subdirectory routing', () => {
  let container;
  let originalUrl;

  beforeEach(() => {
    originalUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.history.replaceState({}, '', '/new-erp/');
    container = document.createElement('div');
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    window.history.replaceState({}, '', originalUrl || '/');
  });

  it('prefixes router navigation with the configured public base path', () => {
    ReactDOM.render(
      <BrowserRouter basename={normalizeAppBasePath('/new-erp/')}>
        <Link to="/app/master-data/drivers">Drivers</Link>
      </BrowserRouter>,
      container
    );

    expect(container.querySelector('a').getAttribute('href')).toBe('/new-erp/app/master-data/drivers');
  });
});
