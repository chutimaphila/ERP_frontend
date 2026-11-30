/* global describe, expect, it */
import { resolveMsalConfiguration, resolveSafetyApiConfiguration } from './index';

describe('frontend environment configuration', () => {
  it('uses the local API default only in development', () => {
    expect(resolveSafetyApiConfiguration('development', '')).toEqual({
      baseUrl: 'http://localhost:8000', error: null
    });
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
