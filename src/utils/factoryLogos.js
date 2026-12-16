import { getPublicAssetPath } from 'src/config';

/**
 * Factory logos for the trip sheets' header (2026-12-16). The files are the ones the GpsPoint
 * tracking pages use (taken from IT's khungpattana.com/logo/, trimmed), in
 * public/static/factory-logos/. Keys are the factory's short name in upper case (the name
 * KPN DRIVER and Bus Master use). A factory not listed has no logo yet: the header shows its
 * name instead.
 */
const LOGOS = {
  AFC: 'afc.jpg',
  AFT: 'aft.png',
  AISIN: 'aisin.jpg',
  ASHIMORI: 'ashimori.jpg',
  ASTEMO: 'astemo.png',
  BPH: 'bph.png',
  BRH: 'brh.png',
  BSNCR: 'bsncr.jpg',
  CHANGAN: 'changan.jpg',
  CONTI: 'conti.jpg',
  DAIKIN: 'daikin.png',
  DANIELI: 'danieli.png',
  DENKA: 'denka.png',
  EPP: 'epp.png',
  ESSILOR: 'essilor.jpg',
  EXEDY: 'exedy.png',
  EXEDYTHAI: 'exedythai.jpg',
  FCNC: 'fcnc.png',
  GKN: 'gkn.jpg',
  HANON: 'hanon.jpg',
  HDMC: 'hdmc.png',
  JFE: 'jfe.jpg',
  KMCT: 'kmct.png',
  MCL: 'mcl.jpg',
  MICHELIN: 'mcl.jpg',
  MISUMI: 'misumi.jpg',
  MOC: 'moc.jpg',
  'POSCO RAYONG': 'posco.jpg',
  RA: 'gkn.jpg',
  ROC: 'roc.jpg',
  RT: 'gkn.jpg',
  SCGC: 'scgc.jpg',
  SOLSTICE: 'solstice.png',
  TAIYO: 'taiyo.jpg',
  TANIOBIS: 'taniobis.png',
  TK: 'tk.png',
  TPC: 'tpc.png',
  UNIVANCE: 'univance.png',
  'WELL GROW': 'posco.jpg'
};

/** The logo's path for the page (null = no logo for this factory). */
export function factoryLogoPath(company) {
  const file = typeof company === 'string' ? LOGOS[company.trim().toUpperCase()] : undefined;
  return file ? getPublicAssetPath(`static/factory-logos/${file}`) : null;
}

/** Every logo file listed (for the test that checks each file exists). */
export const FACTORY_LOGO_FILES = Array.from(new Set(Object.values(LOGOS)));
