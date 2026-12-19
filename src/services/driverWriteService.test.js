/* global afterEach, describe, expect, it, jest */
import { writeDriver } from './driverService';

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
