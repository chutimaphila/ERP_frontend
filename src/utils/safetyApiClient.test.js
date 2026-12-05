/* global beforeEach, describe, expect, it, jest */
import axios from 'axios';
import { createSafetyApiClient } from './safetyApiClient';

const mockClient = {
  interceptors: {
    request: { use: jest.fn() },
    response: { use: jest.fn() }
  }
};

jest.mock('axios', () => ({ create: jest.fn(() => mockClient) }));
jest.mock('src/config', () => ({
  SAFETY_API_BASE_URL: 'https://kpattgroup.com/new-erp',
  SAFETY_API_CONFIGURATION_ERROR: null
}));

describe('SAFE-OP Backend API client', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses the validated same-origin subdirectory base and keeps credentialed requests', () => {
    createSafetyApiClient({
      withCredentials: true,
      baseURL: 'https://untrusted.example.invalid'
    });

    expect(axios.create).toHaveBeenCalledWith({
      withCredentials: true,
      baseURL: 'https://kpattgroup.com/new-erp'
    });
  });
});
