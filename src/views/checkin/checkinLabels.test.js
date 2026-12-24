/* global describe, expect, it */
import {
  describeAudience, methodLabel, stampOf, timeOf
} from './checkinLabels';

describe('checkin labels', () => {
  it('describes who a round checks, with the driver factory filter', () => {
    expect(describeAudience({ audience: 'staff', customerCodes: [] })).toBe('พนักงานบริษัท');
    expect(describeAudience({ audience: 'driver', customerCodes: [] })).toBe('พนักงานขับรถ (พขร.) · ทุกบริษัท');
    expect(describeAudience({ audience: 'all', customerCodes: ['CL075', 'CL037'] }))
      .toBe('พนักงานบริษัท + พขร. · CL075, CL037');
    expect(describeAudience({ audience: 'all', customerCodes: [] })).toBe('พนักงานบริษัท + พขร. · ทุกคน');
    expect(describeAudience({ audience: 'driver', customerCodes: ['CL075', '-'], driverTypes: ['KPN'] }))
      .toBe('พนักงานขับรถ (พขร.) KPN · CL075, ไม่มีบริษัทประจำ');
  });

  it('adds the manual remark after the method', () => {
    expect(methodLabel({ checkMethod: 'manual', checkRemark: 'ลืมบัตร' })).toBe('เจ้าหน้าที่เช็ค (ลืมบัตร)');
    expect(methodLabel({ checkMethod: 'manual', checkRemark: null })).toBe('เจ้าหน้าที่เช็ค');
    expect(methodLabel({ checkMethod: 'rfid' })).toBe('RFID');
    expect(methodLabel({ checkMethod: null, checkRemark: 'x' })).toBe('');
  });

  it('shows the Bangkok wall-clock time without timezone conversion', () => {
    expect(timeOf('2026-12-18 08:05:59')).toBe('08:05:59');
    expect(timeOf(null)).toBe('-');
    expect(stampOf('2026-12-18 08:05:59')).toBe('18 ธ.ค. 2026 08:05:59');
    expect(stampOf(null)).toBe('-');
  });
});
