/* global describe, it, expect */
import getBookingLinks, { hasNoBookingSystem } from './bookingLinks';

const urlOf = (shortName) => getBookingLinks(shortName).map(({ url }) => url);

describe('getBookingLinks: package D', () => {
  it('gives GKN separate RA and RT links to /home', () => {
    expect(getBookingLinks('GKN')).toEqual([
      { label: 'RA', url: 'https://dev.khungpattana.com/gkn-ra/home' },
      { label: 'RT', url: 'https://dev.khungpattana.com/gkn-rt/home' }
    ]);
  });
});

describe('getBookingLinks: old booking system', () => {
  it('points to the dev host with /login after the path', () => {
    expect(urlOf('BPH')).toEqual(['https://dev.khungpattana.com/bph/login']);
    expect(urlOf('BSNCR')).toEqual(['https://dev.khungpattana.com/arakawa/login']);
    expect(urlOf('EOLT')).toEqual(['https://dev.khungpattana.com/essilor/login']);
    expect(urlOf('AAM')).toEqual(['https://dev.khungpattana.com/aam/login']);
  });

  it('keeps MISUMI working under both spellings', () => {
    expect(urlOf('MIZUMI')).toEqual(['https://dev.khungpattana.com/misumi/login']);
    expect(urlOf('MISUMI')).toEqual(['https://dev.khungpattana.com/misumi/login']);
  });

  it('gives HANON a booking link', () => {
    expect(hasNoBookingSystem('HANON')).toBe(false);
    expect(urlOf('HANON')).toEqual(['https://dev.khungpattana.com/hanon/login']);
  });
});
