/* global describe, expect, it */
import { resolveMsalConfiguration, resolveSafetyApiConfiguration } from './index';

describe('frontend environment configuration', () => {
  it('uses relative canonical API paths in development regardless of configured host', () => {
    expect(resolveSafetyApiConfiguration('development', '')).toEqual({ baseUrl: '', error: null });
    expect(resolveSafetyApiConfiguration('development', 'http://127.0.0.1:8000'))
      .toEqual({ baseUrl: '', error: null });
    expect(resolveSafetyApiConfiguration('production', '')).toEqual({
      baseUrl: '', error: expect.stringContaining('REACT_APP_SAFETY_API_URL')
    });
  });

  it('requires an HTTPS non-loopback API URL in production', () => {
    expect(resolveSafetyApiConfiguration('production', 'http://api.example.com').error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://localhost:8000').error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://127.0.0.2:8000').error).toBeTruthy();
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com/').baseUrl)
      .toBe('https://api.example.com');
    expect(resolveSafetyApiConfiguration('production', 'https://api.example.com/api').error)
      .toContain('without a path');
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
    })).toEqual({ configured: true, error: null });
  });
});
