/* global afterEach, describe, expect, it, jest */
import { replaceDocument, writeDriver } from './driverService';

jest.mock('src/utils/safetyApiClient', () => ({
  __esModule: true,
  default: () => ({
    get: jest.fn(),
    post: (...args) => global.driverWriteMockPost(...args),
    patch: (...args) => global.driverWriteMockPatch(...args)
  })
}));

const token = 'a'.repeat(64);
const ok = { data: { status: 'success', data: { code: 'abc' } } };

describe('writeDriver registry routing', () => {
  afterEach(() => {
    delete global.driverWriteMockPost;
    delete global.driverWriteMockPatch;
  });

  it('routes driver and employee writes to their own API and sends the resign reason', async () => {
    global.driverWriteMockPost = jest.fn().mockResolvedValue(ok);
    global.driverWriteMockPatch = jest.fn().mockResolvedValue(ok);
    await writeDriver('resign', 'abc', {}, token, {}, { reason: 'ขาดงาน' });
    expect(global.driverWriteMockPost).toHaveBeenLastCalledWith('/api/driver/resign',
      { code: 'abc', reason: 'ขาดงาน' }, expect.objectContaining({ withCredentials: true }));
    await writeDriver('resign', 'abc', {}, token, {}, { registry: 'employee', reason: 'ขาดงาน' });
    expect(global.driverWriteMockPost).toHaveBeenLastCalledWith('/api/employee/resign',
      { code: 'abc', reason: 'ขาดงาน' }, expect.anything());
    await writeDriver('create', null, { FNAME: 'A' }, token, {}, { registry: 'employee' });
    expect(global.driverWriteMockPost).toHaveBeenLastCalledWith('/api/employee/create',
      { fields: { FNAME: 'A' } }, expect.anything());
    await writeDriver('update', 'abc', { FNAME: 'B' }, token, {}, { registry: 'employee' });
    expect(global.driverWriteMockPatch).toHaveBeenLastCalledWith('/api/employee/update',
      { code: 'abc', fields: { FNAME: 'B' } }, expect.anything());
  });

  it('rejects unknown registries, actions and missing CSRF tokens before any request', async () => {
    global.driverWriteMockPost = jest.fn();
    await expect(writeDriver('resign', 'abc', {}, token, {}, { registry: 'vehicle' })).rejects.toThrow();
    await expect(writeDriver('delete', 'abc', {}, token)).rejects.toThrow();
    await expect(writeDriver('resign', 'abc', {}, 'bad')).rejects.toThrow();
    expect(global.driverWriteMockPost).not.toHaveBeenCalled();
  });
});

describe('replaceDocument', () => {
  afterEach(() => { delete global.driverWriteMockPost; });

  it('posts multipart code or id, type and file to the registry document-replace API', async () => {
    global.driverWriteMockPost = jest.fn().mockResolvedValue({ data: { status: 'success', data: { reference: 'ref' } } });
    const file = new Blob(['x'], { type: 'application/pdf' });
    expect(await replaceDocument({
      registry: 'vehicle', locator: 7, type: 'tax', file, csrfToken: token
    })).toBe('ref');
    const [url, form, config] = global.driverWriteMockPost.mock.calls[0];
    expect(url).toBe('/api/vehicle/document-replace');
    expect([form.get('id'), form.get('type'), form.has('code')]).toEqual(['7', 'tax', false]);
    expect(config.withCredentials).toBe(true);
    await replaceDocument({
      registry: 'employee', locator: 'abc', type: 'idcard', file, csrfToken: token
    });
    expect(global.driverWriteMockPost.mock.calls[1][1].get('code')).toBe('abc');
    await expect(replaceDocument({
      registry: 'bank', locator: 1, type: 'tax', file, csrfToken: token
    })).rejects.toThrow();
    await expect(replaceDocument({
      registry: 'driver', locator: 1, type: 'tax', file, csrfToken: 'x'
    })).rejects.toThrow();
    expect(global.driverWriteMockPost).toHaveBeenCalledTimes(2);
  });
});
