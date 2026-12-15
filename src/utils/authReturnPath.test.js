/* global describe, expect, it, beforeEach */
import {
  AUTH_RETURN_PATH_KEY,
  authReturnPathFromLocation,
  consumeAuthReturnPath,
  storeAuthReturnPath,
  validateAuthReturnPath
} from './authReturnPath';

describe('authentication return path', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('preserves an application deep link with query and hash', () => {
    expect(authReturnPathFromLocation({
      pathname: '/app/master-data/drivers',
      search: '?query=active%20drivers',
      hash: '#results'
    })).toBe('/app/master-data/drivers?query=active%20drivers#results');
  });

  it.each([
    'https://evil.example/app',
    '//evil.example/app',
    '/\\evil.example/app',
    '/app/%2f%2fevil.example',
    '/app?next=https%3A%2F%2Fevil.example',
    '/app?returnTo=%2F%2Fevil.example',
    '/app?value=%00',
    '/app?value=bad\u0001value',
    '/app/%ZZ',
    '/app/../login',
    '/other/route',
    '/app\\@evil.example'
  ])('rejects unsafe or non-application destination %s', (path) => {
    expect(validateAuthReturnPath(path)).toBeNull();
  });

  it('stores only validated paths and consumes the value once', () => {
    expect(storeAuthReturnPath('https://evil.example')).toBeNull();
    expect(window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY)).toBeNull();
    expect(storeAuthReturnPath('/app/master-data/drivers?tab=details#signature'))
      .toBe('/app/master-data/drivers?tab=details#signature');
    expect(consumeAuthReturnPath()).toBe('/app/master-data/drivers?tab=details#signature');
    expect(consumeAuthReturnPath()).toBeNull();
  });
});
