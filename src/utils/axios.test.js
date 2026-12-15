/* global describe, expect, it, jest */
import axios from 'axios';
import instance from './axios';

jest.mock('axios', () => ({
  create: jest.fn(() => ({ defaults: {} }))
}));

describe('legacy ERP API client', () => {
  it('keeps root-relative ERP requests on a credentialed client without the SAFE-OP base path', () => {
    expect(axios.create).toHaveBeenCalledWith({ withCredentials: true });
    expect(instance.defaults.baseURL).toBeUndefined();
  });
});
