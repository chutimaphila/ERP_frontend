/* global beforeEach, describe, expect, it, jest */
import axios from 'axios';
import {
  exchangeStandaloneErpIdToken,
  logoutStandaloneErpSession,
  requestStandaloneErpChallenge,
  restoreStandaloneErpProfile
} from './standaloneErpAuthService';

jest.mock('axios', () => {
  const client = {
    post: jest.fn(),
    get: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() }
    }
  };
  return { create: jest.fn(() => client), mockClient: client };
});

const csrfToken = 'a'.repeat(64);

describe('standalone ERP authentication API service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('requests a challenge with a credentialed cookie session', async () => {
    axios.mockClient.post.mockResolvedValue({
      status: 200,
      data: { status: 'success', data: { nonce: 'b'.repeat(64), expiresIn: 300 } }
    });
    await expect(requestStandaloneErpChallenge()).resolves.toBe('b'.repeat(64));
    expect(axios.mockClient.post).toHaveBeenCalledWith(
      '/api/auth/challenge', null, { withCredentials: true }
    );
  });

  it('exchanges only the Microsoft ID token and does not return a browser ERP token', async () => {
    axios.mockClient.post.mockResolvedValue({
      status: 200,
      data: { status: 'success', data: { user: { id: 'synthetic-user' }, csrfToken } }
    });
    await expect(exchangeStandaloneErpIdToken('synthetic-id-token')).resolves.toBeUndefined();
    expect(axios.mockClient.post).toHaveBeenCalledWith(
      '/api/auth/microsoft-login', { id_token: 'synthetic-id-token' },
      expect.objectContaining({ withCredentials: true })
    );
  });

  it('maps identity and effective permissions from the trusted profile endpoint', async () => {
    axios.mockClient.get.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: {
          id: 'synthetic-user',
          fullname: 'Example User',
          role: 'Safety',
          posit: 'Staff',
          csrfToken,
          permissions: ['driver.read']
        }
      }
    });
    await expect(restoreStandaloneErpProfile()).resolves.toEqual({
      id: 'synthetic-user',
      fullname: 'Example User',
      role: 'Safety',
      posit: 'Staff',
      csrfToken,
      permissions: ['driver.read']
    });
    expect(axios.mockClient.get).toHaveBeenCalledWith(
      '/api/account/profile', { withCredentials: true }
    );
  });

  it('sends backend logout with the session CSRF token', async () => {
    axios.mockClient.post.mockResolvedValue({ data: { status: 'success' } });
    await expect(logoutStandaloneErpSession(csrfToken)).resolves.toBeUndefined();
    expect(axios.mockClient.post).toHaveBeenCalledWith('/api/account/logout', {}, expect.objectContaining({
      withCredentials: true,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken }
    }));
  });
});
