/* global afterEach, beforeEach, describe, expect, it, jest */
import {
  getDriverHealthCheckDocument,
  getDriverProfileImage
} from './driverService';

jest.mock('src/utils/safetyApiClient', () => ({
  __esModule: true,
  default: () => ({
    get: (...args) => global.driverBinaryMockGet(...args)
  })
}));

describe('Driver binary file service', () => {
  beforeEach(() => {
    global.driverBinaryMockGet = jest.fn();
  });

  afterEach(() => {
    delete global.driverBinaryMockGet;
  });

  it('requests a supported profile image with the profile query parameter', async () => {
    const image = new Blob(['synthetic image'], { type: 'image/png' });
    global.driverBinaryMockGet.mockResolvedValue({
      data: image,
      status: 200,
      headers: { 'content-type': 'image/png' }
    });

    await expect(getDriverProfileImage('SYNTHETIC-CODE')).resolves.toBe(image);
    expect(global.driverBinaryMockGet).toHaveBeenCalledWith('/api/download/employee_profile', {
      params: { profile: 'SYNTHETIC-CODE' },
      responseType: 'blob'
    });
  });

  it('accepts the health document only as a PDF blob', async () => {
    const pdf = new Blob(['%PDF synthetic'], { type: 'application/pdf' });
    global.driverBinaryMockGet.mockResolvedValue({
      data: pdf,
      status: 200,
      headers: { 'content-type': 'application/pdf; charset=binary' }
    });

    await expect(getDriverHealthCheckDocument('SYNTHETIC-CODE')).resolves.toBe(pdf);
    expect(global.driverBinaryMockGet).toHaveBeenCalledWith(
      '/api/download/employee_healthcheckup',
      { params: { healthcheck_file: 'SYNTHETIC-CODE' }, responseType: 'blob' }
    );
  });

  it.each(['text/html', 'application/json', 'image/gif'])(
    'rejects unsupported profile image response type %s', async (contentType) => {
      global.driverBinaryMockGet.mockResolvedValue({
        data: new Blob(['synthetic body']),
        status: 200,
        headers: { 'content-type': contentType }
      });

      await expect(getDriverProfileImage('SYNTHETIC-CODE'))
        .rejects.toHaveProperty('code', 'INVALID_FILE_RESPONSE');
    }
  );

  it('rejects an empty PDF response', async () => {
    global.driverBinaryMockGet.mockResolvedValue({
      data: new Blob([]),
      status: 200,
      headers: { 'content-type': 'application/pdf' }
    });

    await expect(getDriverHealthCheckDocument('SYNTHETIC-CODE'))
      .rejects.toHaveProperty('code', 'INVALID_FILE_RESPONSE');
  });

  it.each([401, 403, 404, 503])('preserves backend HTTP %s errors', async (status) => {
    global.driverBinaryMockGet.mockRejectedValue({
      response: { status, data: { message: 'synthetic error' } }
    });

    await expect(getDriverHealthCheckDocument('SYNTHETIC-CODE'))
      .rejects.toHaveProperty('response.status', status);
  });

  it('decodes a JSON error envelope returned as a binary blob', async () => {
    const body = new Blob([JSON.stringify({ message: 'Synthetic unavailable' })], {
      type: 'application/json'
    });
    global.driverBinaryMockGet.mockRejectedValue({
      response: {
        status: 404,
        data: body,
        headers: { 'content-type': 'application/json' }
      }
    });

    await expect(getDriverHealthCheckDocument('SYNTHETIC-CODE'))
      .rejects.toHaveProperty('message', 'Synthetic unavailable');
  });
});
