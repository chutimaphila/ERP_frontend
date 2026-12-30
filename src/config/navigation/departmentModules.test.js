/* global describe, expect, it */
import departmentModuleSections, { departmentModuleItems } from './departmentModules';
import sharedModuleSections, { sharedModuleItems } from './sharedModules';

describe('Department Modules navigation configuration', () => {
  it('defines the six requested sections with twenty-three module entries', () => {
    expect(departmentModuleSections.map(({ title }) => title)).toEqual([
      'ACCOUNT',
      'HR & GA',
      'OPERATION CONTROL',
      'MAINTENANCE',
      'SAFETY',
      'MANAGING DIRECTOR'
    ]);
    expect(departmentModuleSections.map(({ items }) => items.length)).toEqual([4, 1, 8, 5, 1, 4]);
    expect(departmentModuleItems).toHaveLength(23);
    expect(departmentModuleItems.find(({ id }) => id === 'arrange-status')).toMatchObject({
      title: 'สถานะจัดรถ',
      path: '/app/operation-control/arrange-status',
      sectionId: 'operation-control'
    });
    expect(departmentModuleItems.find(({ id }) => id === 'extra-links')).toMatchObject({
      title: 'ลิงก์รถเสริม',
      path: '/app/operation-control/extra-links',
      sectionId: 'operation-control'
    });
    expect(departmentModuleItems.find(({ id }) => id === 'driver-readiness')).toMatchObject({
      title: 'เช็คความพร้อมคนขับ',
      path: '/app/operation-control/driver-readiness',
      sectionId: 'operation-control'
    });
    expect(departmentModuleItems.find(({ id }) => id === 'trip-summary')).toMatchObject({
      title: 'สรุปเที่ยววิ่ง',
      path: '/app/operation-control/summary',
      sectionId: 'operation-control'
    });
    expect(departmentModuleItems.find(({ id }) => id === 'trip-management')).toMatchObject({
      title: 'จัดการเที่ยววิ่ง',
      path: '/app/operation-control/trips',
      sectionId: 'operation-control'
    });
  });

  it('uses unique identifiers and paths without adding an empty Marketing section', () => {
    const sectionIds = departmentModuleSections.map(({ id }) => id);
    const itemIds = departmentModuleItems.map(({ id }) => id);
    const paths = departmentModuleItems.map(({ path }) => path);
    const allPaths = sharedModuleItems.concat(departmentModuleItems).map(({ path }) => path);

    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(new Set(itemIds).size).toBe(itemIds.length);
    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(departmentModuleSections.every(({ items }) => items.length > 0)).toBe(true);
    expect(departmentModuleSections.map(({ title }) => title)).not.toContain('MARKETING');
    expect(departmentModuleItems.every(({ icon }) => Boolean(icon))).toBe(true);
  });

  it('leaves the Phase 1 Shared Modules configuration intact', () => {
    expect(sharedModuleSections.map(({ title }) => title)).toEqual([
      'MASTER DATA',
      'DOCUMENT SERVICES',
      'KPI MANAGEMENT'
    ]);
    expect(sharedModuleItems.find(({ id }) => id === 'driver-information').path)
      .toBe('/app/master-data/drivers');
  });
});
