/* global describe, expect, it */
import { sharedModuleItems } from 'src/config/navigation/sharedModules';
import sharedModuleRoutes from './routes';

describe('Shared Modules placeholder routes', () => {
  it('registers one route for each new module and leaves Driver Information to its existing route', () => {
    const expectedModules = sharedModuleItems.filter(({ id }) => (
      !['employee-information', 'driver-information', 'vehicle-information',
        'resigned-employees', 'deleted-vehicles'].includes(id)
    ));
    const routePaths = sharedModuleRoutes.map(({ path }) => path);

    expect(sharedModuleRoutes).toHaveLength(6);
    expect(routePaths).toEqual(expectedModules.map(({ path }) => path));
    expect(new Set(routePaths).size).toBe(6);
    expect(sharedModuleRoutes.every(({ exact, moduleId, component }) => (
      exact && Boolean(moduleId) && typeof component === 'function'
    ))).toBe(true);
    expect(routePaths).not.toContain('/app/safety/drivers');
    expect(routePaths).not.toContain('/app/master-data/vehicles');
  });
});
