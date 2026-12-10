/* global describe, expect, it */
import sharedModuleSections, { sharedModuleItems } from './sharedModules';

describe('Shared Modules navigation configuration', () => {
  it('defines the three shared sections and all nine menu items', () => {
    expect(sharedModuleSections.map(({ title }) => title)).toEqual([
      'MASTER DATA',
      'DOCUMENT SERVICES',
      'KPI MANAGEMENT'
    ]);
    expect(sharedModuleSections.map(({ items }) => items.length)).toEqual([4, 2, 3]);
    expect(sharedModuleItems).toHaveLength(9);
  });

  it('keeps the existing Driver Information route and unique paths', () => {
    const paths = sharedModuleItems.map(({ path }) => path);
    const driver = sharedModuleItems.find(({ id }) => id === 'driver-information');

    expect(driver.path).toBe('/app/master-data/drivers');
    expect(new Set(paths).size).toBe(paths.length);
    expect(sharedModuleItems.every(({ icon }) => Boolean(icon))).toBe(true);
  });
});
