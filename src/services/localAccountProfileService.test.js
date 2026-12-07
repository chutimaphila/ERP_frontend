/* global beforeEach, describe, expect, it, jest */
import axios from 'axios';
import {
  beginAccountProfileReauthentication,
  exchangeAccountIdToken,
  logoutAccountProfile,
  requestAccountChallenge,
  restoreAccountProfile
} from './localAccountProfileService';

jest.mock('axios', () => {
  const client = {
    post: jest.fn(),
    get: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }
  };
  return { create: jest.fn(() => client), mockClient: client };
});

const envelope = {
  status: 'success',
  data: {
    fullname: 'Example',
    role: 'Admin',
    posit: 'Staff',
    permissions: [],
    csrfToken: 'a'.repeat(64)
  }
};

describe('local account profile API service', () => {
  beforeEach(() => jest.clearAllMocks());
  it('requests challenge and returns data.nonce with credentials', async () => {
    axios.mockClient.post.mockResolvedValue({ data: { status: 'success', data: { nonce: 'nonce-value' } } });
    await expect(requestAccountChallenge()).resolves.toBe('nonce-value');
    expect(axios.mockClient.post).toHaveBeenCalledWith('/api/auth/challenge', null, { withCredentials: true });
  });

  it('recovers expired profile session only through a fresh challenge and interactive redirect', async () => {
    const instance = { loginRedirect: jest.fn().mockResolvedValue(undefined) };
    axios.mockClient.post.mockResolvedValue({
      data: { status: 'success', data: { nonce: 'fresh-nonce' } }
    });
    await beginAccountProfileReauthentication(instance);
    expect(instance.loginRedirect).toHaveBeenCalledWith(expect.objectContaining({
      nonce: 'fresh-nonce',
      prompt: 'select_account'
    }));
    expect(axios.mockClient.post).toHaveBeenCalledTimes(1);
  });

  it('does not redirect when a fresh challenge cannot be issued', async () => {
    const instance = { loginRedirect: jest.fn() };
    axios.mockClient.post.mockRejectedValue({ response: { status: 500 } });
    await expect(beginAccountProfileReauthentication(instance)).rejects.toHaveProperty('httpStatus', 500);
    expect(instance.loginRedirect).not.toHaveBeenCalled();
  });

  it('exchanges ID token once and maps profile response', async () => {
    axios.mockClient.post.mockResolvedValue({ data: envelope });
    await expect(exchangeAccountIdToken('fresh-id-token')).resolves.toEqual(envelope.data);
    expect(axios.mockClient.post).toHaveBeenCalledTimes(1);
    expect(axios.mockClient.post).toHaveBeenCalledWith('/api/auth/microsoft-profile-exchange', {
      id_token: 'fresh-id-token'
    }, expect.objectContaining({ withCredentials: true }));
  });

  it('restores profile with the session cookie and no token payload', async () => {
    axios.mockClient.get.mockResolvedValue({ data: envelope });
    await expect(restoreAccountProfile()).resolves.toEqual(envelope.data);
    expect(axios.mockClient.get).toHaveBeenCalledWith('/api/account/profile', { withCredentials: true });
  });

  it('logs out the backend profile session with credentials', async () => {
    axios.mockClient.post.mockResolvedValue({ data: { status: 'success' } });
    await expect(logoutAccountProfile()).resolves.toBeUndefined();
    expect(axios.mockClient.post).toHaveBeenCalledWith('/api/account/logout', {}, expect.objectContaining({
      withCredentials: true,
      headers: { 'Content-Type': 'application/json' }
    }));
  });

  it('rejects invalid profile envelopes and backend logout errors', async () => {
    axios.mockClient.get.mockResolvedValue({ data: { status: 'error' } });
    await expect(restoreAccountProfile()).rejects.toThrow('Account profile response is incomplete.');
    axios.mockClient.post.mockResolvedValue({ data: { status: 'error' } });
    await expect(logoutAccountProfile()).rejects.toThrow('Unable to end account profile session.');
  });

  it('rejects profile responses that do not include a valid session CSRF token', async () => {
    axios.mockClient.get.mockResolvedValue({
      data: { ...envelope, data: { ...envelope.data, csrfToken: 'invalid' } }
    });
    await expect(restoreAccountProfile()).rejects.toThrow('Account profile response is incomplete.');
  });
});
