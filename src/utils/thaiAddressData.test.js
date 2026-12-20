/* global describe, expect, it */
import data from '../../public/data/thai-address.json';

// employee_mt PROVINCES / AMPHURES / DISTRICTS are varchar(20); every choice must fit.
describe('public/data/thai-address.json', () => {
  it('has every province and only names that fit the database columns', () => {
    expect(data).toHaveLength(77);
    const all = data.flatMap(([province, districts]) => [province, ...districts.flatMap(
      ([district, subdistricts]) => [district, ...subdistricts.map(([name]) => name)]
    )]);
    expect(all.filter((name) => !name || [...name].length > 20)).toEqual([]);
    data.forEach(([, districts]) => districts.forEach(([, subdistricts]) => {
      expect(subdistricts.length).toBeGreaterThan(0);
      subdistricts.forEach(([, zip]) => expect(zip).toMatch(/^\d{5}$/));
    }));
  });
});
