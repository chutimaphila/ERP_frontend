/* global describe, expect, it */
import {
  getPublicAssetPath,
  normalizeAppBasePath,
  resolveAppBasePath,
  resolveMsalConfiguration,
  resolveSafetyApiConfiguration
} from './index';

const buildFullPath = require('axios/lib/core/buildFullPath');
const buildURL = require('axios/lib/helpers/buildURL');

describe('frontend environment configuration', () => {
  it('normalizes the CRA public URL for BrowserRouter and static assets', () => {
    expect(normalizeAppBasePath('')).toBe('/');
    expect(normalizeAppBasePath('/')).toBe('/');
    expect(normalizeAppBasePath('/new-erp/')).toBe('/new-erp');
    expect(normalizeAppBasePath('https://kpattgroup.com/new-erp/')).toBe('/new-erp');
    expect(getPublicAssetPath('static/logo.svg', '')).toBe('/static/logo.svg');
    expect(getPublicAssetPath('/static/logo.svg', '/new-erp/')).toBe('/new-erp/static/logo.svg');
  });

  it('requires the confirmed same-origin production subdirectory path', () => {
    expect(resolveAppBasePath('development', '')).toEqual({ basePath: '/', error: null });
    expect(resolveAppBasePath('production', '/new-erp')).toEqual({ basePath: '/new-erp', error: null });
    expect(resolveAppBasePath('production', '/new-erp/')).toEqual({ basePath: '/new-erp', error: null });
    expect(resolveAppBasePath('production', '')).toMatchObject({
      basePath: '/', error: expect.stringContaining('PUBLIC_URL')
    });
    expect(resolveAppBasePath('production', 'https://kpattgroup.com/new-erp/').error).toContain('PUBLIC_URL');
    expect(resolveAppBasePath('production', '/another-app').error).toContain('/new-erp');
  });

  it('uses relative canonical API paths in development regardless of configured host', () => {
    expect(resolveSafetyApiConfiguration('development', '')).toEqual({ baseUrl: '', error: null });
    expect(resolveSafetyApiConfiguration('development', 'http://127.0.0.1:8000'))
      .toEqual({ baseUrl: '', error: null });
    expect(resolveSafetyApiConfiguration('production', '', '/new-erp', null, 'https://kpattgroup.com/new-erp/')).toEqual({
      baseUrl: '', error: expect.stringContaining('REACT_APP_SAFETY_API_URL')
    });
  });

  it('requires an HTTPS non-loopback API URL in production', () => {
    const redirectUri = 'https://api.example.com/new-erp/';
    expect(resolveSafetyApiConfiguration('production', 'http://api.example.com', '/new-erp', null, redirectUri).error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://localhost:8000', '/new-erp', null, redirectUri).error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://127.0.0.2:8000', '/new-erp', null, redirectUri).error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com/', '/new-erp', null, redirectUri).baseUrl)
      .toBe('https://api.example.com/new-erp');
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com/api', '/new-erp', null, redirectUri).error)
      .toContain('without a path');
    expect(resolveSafetyApiConfiguration('production', 'https://other.example.com', '/new-erp', null, redirectUri).error)
      .toContain('frontend origin');
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com', '/', null, redirectUri).error)
      .toContain('/new-erp');
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com', '/new-erp', null, '').error)
      .toContain('REACT_APP_MSAL_REDIRECT_URI');
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com', '/new-erp', 'invalid PUBLIC_URL', redirectUri).error)
      .toContain('PUBLIC_URL');
    expect(resolveSafetyApiConfiguration(
      'production', 'https://api.example.com', '/new-erp', null, 'https://api.example.com/'
    ).error).toContain('application path');
  });

  it('combines the subdirectory base with unchanged API routes and query values', () => {
    const apiConfiguration = resolveSafetyApiConfiguration(
      'production',
      'https://kpattgroup.com',
      '/new-erp',
      null,
      'https://kpattgroup.com/new-erp/'
    );
    const driverUrl = buildURL(
      buildFullPath(apiConfiguration.baseUrl, '/api/driver/read'),
      { keyword: 'ทะเบียน ก 001' }
    );
    const parsedDriverUrl = new URL(driverUrl);
    expect(parsedDriverUrl.origin).toBe('https://kpattgroup.com');
    expect(parsedDriverUrl.pathname).toBe('/new-erp/api/driver/read');
    expect(parsedDriverUrl.searchParams.get('keyword')).toBe('ทะเบียน ก 001');
    expect(parsedDriverUrl.pathname).not.toContain('/api/api/');

    const fileUrl = buildFullPath(apiConfiguration.baseUrl, '/api/download/employee_profile');
    expect(new URL(fileUrl).pathname).toBe('/new-erp/api/download/employee_profile');
  });

  it('allows MSAL to be omitted but validates configured redirects', () => {
    expect(resolveMsalConfiguration({ nodeEnv: 'production' })).toEqual({ configured: false, error: null });
    expect(resolveMsalConfiguration({
      nodeEnv: 'development', clientId: 'client', tenantId: 'tenant'
    }).configured).toBe(false);
    expect(resolveMsalConfiguration({
      nodeEnv: 'development', clientId: 'client', tenantId: 'tenant', redirectUri: 'http://localhost:3000'
    })).toEqual({ configured: true, error: null });
    expect(resolveMsalConfiguration({
      nodeEnv: 'production', clientId: 'client', tenantId: 'tenant', redirectUri: 'http://app.example.com'
    }).configured).toBe(false);
    expect(resolveMsalConfiguration({
      nodeEnv: 'production', clientId: 'client', tenantId: 'tenant', redirectUri: 'https://app.example.com'
    }).error).toContain('application path');
    expect(resolveMsalConfiguration({
      nodeEnv: 'production', clientId: 'client', tenantId: 'tenant', redirectUri: 'https://app.example.com/new-erp/'
    })).toEqual({ configured: true, error: null });
    expect(resolveMsalConfiguration({
      nodeEnv: 'production',
      clientId: 'client',
      tenantId: 'tenant',
      redirectUri: 'https://kpattgroup.com/new-erp/'
    })).toEqual({ configured: true, error: null });
    expect(resolveMsalConfiguration({
      nodeEnv: 'production',
      clientId: 'client',
      tenantId: 'tenant',
      redirectUri: 'https://kpattgroup.com/new-erp'
    })).toEqual({ configured: true, error: null });
  });
});
