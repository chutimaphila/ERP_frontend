/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { BrowserRouter, useLocation } from 'react-router-dom';
import Routes from './Routes';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

jest.mock('src/auth/developmentAuth', () => ({
  ...jest.requireActual('src/auth/developmentAuth'),
  productionErpAuthEnabled: true,
  localMsalAuthEnabled: false,
  developmentAuthEnabled: false
}));
jest.mock('src/context/StandaloneErpAuthContext', () => ({
  useStandaloneErpAuth: jest.fn()
}));

function CurrentPath() {
  const location = useLocation();
  return <div data-current-path>{`${location.pathname}${location.search}${location.hash}`}</div>;
}

describe('production root route during MSAL initialization', () => {
  let container;

  afterEach(() => {
    if (container) {
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
      container = null;
    }
    window.history.replaceState({}, '', '/');
  });

  it('preserves the canonical subpath and callback fragment while auth is loading', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.history.replaceState({}, '', '/new-erp/#callback=synthetic');
    useStandaloneErpAuth.mockReturnValue({ status: 'loading', error: null });

    await act(async () => {
      ReactDOM.render(
        <BrowserRouter basename="/new-erp">
          <Routes />
          <CurrentPath />
        </BrowserRouter>,
        container
      );
      await Promise.resolve();
    });

    expect(window.location.pathname).toBe('/new-erp/');
    expect(window.location.hash).toBe('#callback=synthetic');
    expect(container.querySelector('[data-current-path]').textContent).toBe('/#callback=synthetic');
  });
});
