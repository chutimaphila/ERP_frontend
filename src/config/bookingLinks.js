const BASE_URL = 'https://dev.khungpattana.com';

// Package D factories, keyed by SHORT_NAME (upper case) as stored in kpattgroup_mk.
// DEFAULT (null) means the default rule: BASE_URL/<short name in lower case>/
// Anything else is the explicit path(s) to use instead.
const DEFAULT = null;
const BOOKING_PATHS = {
  SOLSTICE: DEFAULT,
  DAIKYO: DEFAULT,
  AGC: DEFAULT,
  JFE: DEFAULT,
  KMCT: DEFAULT,
  GKN: DEFAULT,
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
  MOLNLYCKE: DEFAULT,
  AFT: DEFAULT,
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
  EXEDY: [{ path: 'exedy' }],
  'LCB,LCMT': [{ path: 'lcmt' }],
  'THAI TOHKEN': [{ path: 'thaitoken' }],
  ASHIMORI: [{ path: 'archimori' }],
  'MICHELIN-LA': [{ path: 'micheline-laemchabang' }],
  'MICHELIN-RY': [{ path: 'micheline' }],
  POSCO: [{ path: 'posco-rayong', label: 'Rayong' }, { path: 'posco-wellgrow', label: 'Wellgrow' }],
  // These three share one site.
  BIPT: [{ path: 'arakawa' }],
  PROSPIRA: [{ path: 'arakawa' }],
  ARCHEM: [{ path: 'arakawa' }]
};

// Returns [{ label, url }]; empty when the factory has no booking site yet (package A/B).
export default function getBookingLinks(shortName) {
  const key = (shortName || '').trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(BOOKING_PATHS, key)) return [];
  const entries = BOOKING_PATHS[key] || [{ path: key.toLowerCase() }];
  return entries.map(({ path, label = null }) => ({ label, url: `${BASE_URL}/${path}/` }));
}
