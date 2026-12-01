/* global describe, it, expect */
import accountReducer from 'src/reducers/accountReducer';
import { DEVELOPMENT_LOGIN, LOGOUT } from 'src/actions/accountActions';
import { isDevelopmentAuthEnabled, resolveAuthenticationMode } from './developmentAuth';

describe('development authentication bypass', () => {
  it('is enabled only for development with the explicit true flag', () => {
    expect(isDevelopmentAuthEnabled('development', 'true')).toBe(true);
  });
  it('is disabled in production even when the flag is true', () => {
    expect(isDevelopmentAuthEnabled('production', 'true')).toBe(false);
  });
  it('is disabled when the flag is absent or false', () => {
    expect(isDevelopmentAuthEnabled('development', undefined)).toBe(false);
    expect(isDevelopmentAuthEnabled('development', 'false')).toBe(false);
  });
  it('does not accept a development login action when the bypass is disabled', () => {
    const state = accountReducer(undefined, {
      type: DEVELOPMENT_LOGIN,
      payload: { user: { authenticationType: 'Development' } }
    });
    expect(state.user).toBeNull();
  });
  it('clears the development account on logout', () => {
    const state = accountReducer({ user: { authenticationType: 'Development' } }, { type: LOGOUT });
    expect(state.user).toBeNull();
  });
});

describe('authentication mode resolver', () => {
  const resolve = (overrides) => resolveAuthenticationMode({
    nodeEnv: 'development',
    localMsalFlag: undefined,
    bypassFlag: undefined,
    hasMsalConfiguration: true,
    ...overrides
  });

  it('defaults local development to legacy authentication', () => {
    expect(resolve({})).toEqual({ mode: 'legacy', error: null });
  });
  it('enables local MSAL only in development with configuration', () => {
    expect(resolve({ localMsalFlag: 'true' })).toEqual({ mode: 'local-msal', error: null });
  });
  it('preserves the development bypass mode', () => {
    expect(resolve({ bypassFlag: 'true' })).toEqual({ mode: 'dev-bypass', error: null });
  });
  it('rejects conflicting development authentication modes', () => {
    expect(resolve({ localMsalFlag: 'true', bypassFlag: 'true' }).error).toMatch(/cannot both be enabled/);
  });
  it('rejects local MSAL mode without configuration', () => {
    expect(resolve({ localMsalFlag: 'true', hasMsalConfiguration: false }).error).toMatch(/requires valid Microsoft configuration/);
  });
  it('rejects malformed development flag values', () => {
    expect(resolve({ localMsalFlag: 'yes' }).error).toMatch(/must be true or false/);
  });
  it.each(['true', undefined])('always uses ERP auth in production when bypass flag is %s', (bypassFlag) => {
    expect(resolve({ nodeEnv: 'production', localMsalFlag: 'true', bypassFlag }))
      .toEqual({ mode: 'production-erp', error: null });
  });
  it('requires Production MSAL and ERP API configuration', () => {
    expect(resolve({ nodeEnv: 'production', hasMsalConfiguration: false }).error)
      .toMatch(/Microsoft authentication is not configured/);
    expect(resolve({ nodeEnv: 'production', hasApiConfiguration: false }).error)
      .toMatch(/ERP API is not configured/);
  });
});
