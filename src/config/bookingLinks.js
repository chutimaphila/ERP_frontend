const BASE_URL = 'https://dev.khungpattana.com';

// Package D factories, keyed by SHORT_NAME (upper case) as stored in kpattgroup_mk.
// DEFAULT (null) means the default rule: BASE_URL/<short name in lower case>/
// Anything else is the explicit path(s) to use instead.
// Old booking system (package A/B): path after LEGACY_BASE_URL, keyed like BOOKING_PATHS;
// /login is appended.
const LEGACY_BASE_URL = 'https://dev.khungpattana.com';
const LEGACY = {
  BPH: 'bph',
  CHANGAN: 'changan',
  BSNCR: 'arakawa',
  BRH: 'brh',
  CONTI: 'conti',
  DANIELI: 'danieli',
  EOLT: 'essilor',
  FCNC: 'fcnc',
  HANON: 'hanon',
  AFC: 'afc',
  AFT: 'aft',
  ASTEMO: 'astemo',
  HDMC: 'hdmc',
  // The database spells it MIZUMI; MISUMI keeps the link working once it is renamed.
  MIZUMI: 'misumi',
  MISUMI: 'misumi',
  UNIVANCE: 'univance',
  AAM: 'aam'
};
// Factories that are listed but have no booking system at all.
const NO_BOOKING_SYSTEM = new Set([]);
const DEFAULT = null;
const BOOKING_PATHS = {
  SOLSTICE: DEFAULT,
  DAIKYO: DEFAULT,
  AGC: DEFAULT,
  JFE: DEFAULT,
  KMCT: DEFAULT,
  // Opens at /home instead of /login.
  GKN: [{ path: 'gkn-ra', label: 'RA', page: 'home' }, { path: 'gkn-rt', label: 'RT', page: 'home' }],
  TFI: DEFAULT,
  TAIYO: DEFAULT,
  TMPE: DEFAULT,
  DAIKIN: DEFAULT,
  EFM: DEFAULT,
  MOC: DEFAULT,
  ROC: DEFAULT,
  KYB: DEFAULT,
  AISIN: DEFAULT,
  ACT: [{ path: 'arakawa' }],
  MOLNLYCKE: [{ path: 'moly' }],
  EXEDY: [{ path: 'exedy-thai' }],
  ASHIMORI: DEFAULT,
  TANIOBIS: DEFAULT,
  SCGC: DEFAULT,
  DENKA: DEFAULT,
  EPP: DEFAULT,
  MGT: DEFAULT,
  NKT: DEFAULT,
  SUNWODA: DEFAULT,
  TLS: DEFAULT,
  BOSHOKU: DEFAULT,
  KRC: DEFAULT,
  PPI: DEFAULT,
  // DB short name differs from the name given for the path: spelling below follows the given list.
  'SRK-RCT': [{ path: 'srk-er' }],
  VITTORIA: [{ path: 'vitorial' }],
  'LCB,LCMT': [{ path: 'lcmt' }],
  'THAI TOHKEN': [{ path: 'thaitoken' }],
  'MICHELIN-LA': [{ path: 'micheline-laemchabang' }],
  'MICHELIN-RY': [{ path: 'micheline' }],
  POSCO: [{ path: 'posco-rayong', label: 'Rayong' }, { path: 'posco-wellgrow', label: 'Wellgrow' }],
  // These three share one site.
  BIPT: [{ path: 'arakawa' }],
  PROSPIRA: [{ path: 'arakawa' }],
  ARCHEM: [{ path: 'arakawa' }]
};

const keyOf = (shortName) => (shortName || '').trim().toUpperCase();

export const hasNoBookingSystem = (shortName) => NO_BOOKING_SYSTEM.has(keyOf(shortName));

// Returns [{ label, url }]; empty when the factory has no booking site yet.
export default function getBookingLinks(shortName) {
  const key = keyOf(shortName);
  if (Object.prototype.hasOwnProperty.call(LEGACY, key)) {
    return [{ label: null, url: `${LEGACY_BASE_URL}/${LEGACY[key]}/login` }];
  }
  if (!Object.prototype.hasOwnProperty.call(BOOKING_PATHS, key)) return [];
  const entries = BOOKING_PATHS[key] || [{ path: key.toLowerCase() }];
  return entries.map(({ path, label = null, page = 'login' }) => ({
    label, url: `${BASE_URL}/${path}/${page}`
  }));
}
