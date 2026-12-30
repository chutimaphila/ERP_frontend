/* global describe, expect, it */
import { sharedModuleItems } from 'src/config/navigation/sharedModules';
import { departmentModuleItems } from 'src/config/navigation/departmentModules';
import departmentModuleRoutes from './routes';

describe('Department Modules placeholder routes', () => {
  it('registers every department entry exactly once without conflicting with existing routes', () => {
    const routePaths = departmentModuleRoutes.map(({ path }) => path);
    const allPaths = sharedModuleItems.concat(departmentModuleItems).map(({ path }) => path);

    expect(departmentModuleRoutes).toHaveLength(18);
    expect(routePaths).toEqual(departmentModuleItems
      .filter(({ id }) => !id.startsWith('vehicle-inspection')).map(({ path }) => path));
    expect(new Set(routePaths).size).toBe(18);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(departmentModuleRoutes.every(({ exact, moduleId, component }) => (
      exact && Boolean(moduleId) && typeof component === 'function'
    ))).toBe(true);
    expect(routePaths).not.toContain('/app/vehicle-inspection');
    expect(routePaths).toContain('/app/safety/accidents');
    expect(routePaths).toContain('/app/operation-control/trips');
    expect(routePaths).toContain('/app/operation-control/summary');
    expect(routePaths).toContain('/app/operation-control/conduct');
    expect(routePaths).toContain('/app/operation-control/extra-links');
    expect(routePaths).toContain('/app/operation-control/driver-readiness');
    expect(routePaths).not.toContain('/app/safety/drivers');
  });
});
