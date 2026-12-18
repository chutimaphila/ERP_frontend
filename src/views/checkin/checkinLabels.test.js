/* global describe, expect, it */
import { describeAudience, timeOf } from './checkinLabels';

describe('checkin labels', () => {
  it('describes who a round checks, with the driver factory filter', () => {
    expect(describeAudience({ audience: 'staff', customerCodes: [] })).toBe('พนักงานบริษัท');
    expect(describeAudience({ audience: 'driver', customerCodes: [] })).toBe('พนักงานขับรถ (พขร.) · ทุกโรงงาน');
    expect(describeAudience({ audience: 'all', customerCodes: ['CL075', 'CL037'] }))
      .toBe('พนักงานบริษัท + พขร. · CL075, CL037');
  });

  it('shows the Bangkok wall-clock time without timezone conversion', () => {
    expect(timeOf('2026-12-18 08:05:59')).toBe('08:05');
    expect(timeOf(null)).toBe('-');
  });
});
