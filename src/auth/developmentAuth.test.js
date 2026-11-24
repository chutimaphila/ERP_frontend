import { isDevelopmentAuthEnabled } from './developmentAuth';
import accountReducer from 'src/reducers/accountReducer';
import { DEVELOPMENT_LOGIN, LOGOUT } from 'src/actions/accountActions';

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
    const state = accountReducer({
      user: { authenticationType: 'Development' }
    }, { type: LOGOUT });

    expect(state.user).toBeNull();
  });
});
