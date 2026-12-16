/* global describe, expect, it */
import fs from 'fs';
import path from 'path';
import { FACTORY_LOGO_FILES, factoryLogoPath } from './factoryLogos';

describe('factoryLogos', () => {
  it('finds a logo by short name, ignoring case and spaces', () => {
    expect(factoryLogoPath('AFT')).toMatch(/static\/factory-logos\/aft\.png$/);
    expect(factoryLogoPath(' solstice ')).toMatch(/solstice\.png$/);
    expect(factoryLogoPath('Well Grow')).toMatch(/posco\.jpg$/);
  });

  it('has no logo for an unknown factory', () => {
    expect(factoryLogoPath('DAIKYO')).toBeNull();
    expect(factoryLogoPath(null)).toBeNull();
  });

  it('ships every listed file', () => {
    const folder = path.join(__dirname, '..', '..', 'public', 'static', 'factory-logos');
    FACTORY_LOGO_FILES.forEach((file) => {
      expect(fs.existsSync(path.join(folder, file))).toBe(true);
    });
    expect(fs.readdirSync(folder).sort()).toEqual(FACTORY_LOGO_FILES.slice().sort());
  });
});
