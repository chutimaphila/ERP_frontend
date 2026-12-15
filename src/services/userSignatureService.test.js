/* global beforeEach, describe, expect, it, jest */
import axios from 'axios';
import {
  deleteUserSignature,
  getUserSignature,
  saveUserSignature
} from './userSignatureService';

jest.mock('axios', () => {
  const client = {
    get: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }
  };
  return { create: jest.fn(() => client), mockClient: client };
});

const csrfToken = 'a'.repeat(64);
const signatureImage = 'data:image/png;base64,aGVsbG8=';

describe('shared user signature API service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads a saved signature using the existing credentialed API client', async () => {
    axios.mockClient.get.mockResolvedValue({
      data: {
        status: 'success',
        data: {
          has_signature: true,
          signature_name: 'Example Reporter',
          signature_image: signatureImage,
          mime_type: 'image/png',
          updated_at: '2026-12-06 10:30:00'
        }
      }
    });
    await expect(getUserSignature()).resolves.toEqual({
      hasSignature: true,
      signatureName: 'Example Reporter',
      signatureImage,
      mimeType: 'image/png',
      updatedAt: '2026-12-06 10:30:00'
    });
    expect(axios.mockClient.get).toHaveBeenCalledWith('/api/user/signature', {
      withCredentials: true
    });
  });

  it('maps an empty signature response without inventing a saved signature', async () => {
    axios.mockClient.get.mockResolvedValue({
      data: {
        status: 'success',
        data: {
          has_signature: false,
          signature_name: 'Example Reporter',
          signature_image: null,
          mime_type: null,
          updated_at: null
        }
      }
    });
    await expect(getUserSignature()).resolves.toMatchObject({
      hasSignature: false,
      signatureName: 'Example Reporter',
      signatureImage: null
    });
  });

  it('saves only the contract payload with session credentials and CSRF header', async () => {
    axios.mockClient.put.mockResolvedValue({
      data: {
        status: 'success', data: { saved: true }
      }
    });
    const payload = { signature_name: 'Example Reporter', signature_image: signatureImage };
    await expect(saveUserSignature({ ...payload, m365_oid: 'must-not-be-sent' }, csrfToken))
      .resolves.toEqual({ saved: true });
    expect(axios.mockClient.put).toHaveBeenCalledWith(
      '/api/user/signature',
      payload,
      expect.objectContaining({
        withCredentials: true,
        headers: expect.objectContaining({ 'X-CSRF-Token': csrfToken })
      })
    );
    expect(Object.keys(axios.mockClient.put.mock.calls[0][1]).sort()).toEqual([
      'signature_image', 'signature_name'
    ]);
    await expect(saveUserSignature(payload, 'invalid')).rejects.toThrow('verified account session');
    expect(axios.mockClient.put).toHaveBeenCalledTimes(1);
  });

  it('deletes with the verified session token and rejects missing CSRF locally', async () => {
    axios.mockClient.delete.mockResolvedValue({
      data: {
        status: 'success', data: { deleted: true }
      }
    });
    await expect(deleteUserSignature(csrfToken)).resolves.toEqual({ deleted: true });
    expect(axios.mockClient.delete).toHaveBeenCalledWith('/api/user/signature', {
      withCredentials: true,
      headers: { 'X-CSRF-Token': csrfToken }
    });
    await expect(deleteUserSignature('')).rejects.toThrow('verified account session');
    expect(axios.mockClient.delete).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed API response images instead of treating them as saved data', async () => {
    axios.mockClient.get.mockResolvedValue({
      data: {
        status: 'success',
        data: {
          has_signature: true,
          signature_name: 'Example Reporter',
          signature_image: 'data:image/svg+xml;base64,PHN2Zz4=',
          mime_type: 'image/svg+xml',
          updated_at: null
        }
      }
    });
    await expect(getUserSignature()).rejects.toThrow('invalid image');
  });
});
