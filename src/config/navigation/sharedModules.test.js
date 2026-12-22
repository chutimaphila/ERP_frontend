/* global describe, expect, it */
import AirportShuttleOutlinedIcon from '@material-ui/icons/AirportShuttleOutlined';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import sharedModuleSections, { sharedModuleItems } from './sharedModules';

describe('Shared Modules navigation configuration', () => {
  it('defines the three shared sections and all eleven menu items', () => {
    expect(sharedModuleSections.map(({ title }) => title)).toEqual([
      'MASTER DATA',
      'DOCUMENT SERVICES',
      'KPI MANAGEMENT'
    ]);
    expect(sharedModuleSections.map(({ items }) => items.length)).toEqual([6, 2, 3]);
    expect(sharedModuleItems).toHaveLength(11);
  });

  it('keeps the existing Driver Information route and unique paths', () => {
    const paths = sharedModuleItems.map(({ path }) => path);
    const driver = sharedModuleItems.find(({ id }) => id === 'driver-information');

    expect(driver.path).toBe('/app/master-data/drivers');
    expect(new Set(paths).size).toBe(paths.length);
    expect(sharedModuleItems.every(({ icon }) => Boolean(icon))).toBe(true);
    expect(driver.icon).toBe(AssignmentIndOutlinedIcon);
    expect(sharedModuleItems.find(({ id }) => id === 'vehicle-information').icon)
      .toBe(AirportShuttleOutlinedIcon);
  });
});
