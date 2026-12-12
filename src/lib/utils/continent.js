// Map 2-letter country codes to continent names
const COUNTRY_TO_CONTINENT = {
  // Asia
  IN: 'Asia', CN: 'Asia', JP: 'Asia', KR: 'Asia', SG: 'Asia', MY: 'Asia', ID: 'Asia', TH: 'Asia', VN: 'Asia', PH: 'Asia',
  PK: 'Asia', BD: 'Asia', AE: 'Asia', SA: 'Asia', IL: 'Asia', TR: 'Asia', HK: 'Asia', TW: 'Asia', LK: 'Asia',
  NP: 'Asia', AM: 'Asia', AZ: 'Asia', BH: 'Asia', BT: 'Asia', BN: 'Asia', KH: 'Asia', GE: 'Asia', IQ: 'Asia', IR: 'Asia',
  JO: 'Asia', KZ: 'Asia', KW: 'Asia', KG: 'Asia', LA: 'Asia', LB: 'Asia', MO: 'Asia', MV: 'Asia', MN: 'Asia', MM: 'Asia',
  OM: 'Asia', QA: 'Asia', SY: 'Asia', TJ: 'Asia', TL: 'Asia', TM: 'Asia', UZ: 'Asia', YE: 'Asia',
  
  // Europe
  GB: 'Europe', FR: 'Europe', DE: 'Europe', IT: 'Europe', ES: 'Europe', NL: 'Europe', SE: 'Europe', PL: 'Europe', CH: 'Europe',
  IE: 'Europe', AT: 'Europe', BE: 'Europe', DK: 'Europe', FI: 'Europe', NO: 'Europe', RU: 'Europe', UA: 'Europe', GR: 'Europe',
  PT: 'Europe', CZ: 'Europe', HU: 'Europe', RO: 'Europe', BG: 'Europe', HR: 'Europe', RS: 'Europe', SK: 'Europe', SI: 'Europe',
  AL: 'Europe', AD: 'Europe', BY: 'Europe', BA: 'Europe', EE: 'Europe', IS: 'Europe', LV: 'Europe', LI: 'Europe', LT: 'Europe',
  LU: 'Europe', MK: 'Europe', MT: 'Europe', MD: 'Europe', MC: 'Europe', ME: 'Europe', SM: 'Europe', VA: 'Europe',
  
  // North America
  US: 'North America', CA: 'North America', MX: 'North America', GL: 'North America', CR: 'North America', CU: 'North America',
  DO: 'North America', GT: 'North America', HN: 'North America', JM: 'North America', NI: 'North America', PA: 'North America',
  SV: 'North America', BS: 'North America', BB: 'North America', BZ: 'North America', DM: 'North America', GD: 'North America',
  HT: 'North America', KN: 'North America', LC: 'North America', VC: 'North America', TT: 'North America',
  
  // South America
  BR: 'South America', AR: 'South America', CL: 'South America', CO: 'South America', PE: 'South America', VE: 'South America',
  EC: 'South America', BO: 'South America', PY: 'South America', UY: 'South America', GY: 'South America', SR: 'South America',
  
  // Africa
  ZA: 'Africa', NG: 'Africa', EG: 'Africa', KE: 'Africa', GH: 'Africa', MA: 'Africa', DZ: 'Africa', AO: 'Africa', BJ: 'Africa',
  BW: 'Africa', BF: 'Africa', BI: 'Africa', CV: 'Africa', CM: 'Africa', CF: 'Africa', TD: 'Africa', KM: 'Africa', CG: 'Africa',
  CD: 'Africa', DJ: 'Africa', GQ: 'Africa', ER: 'Africa', SZ: 'Africa', ET: 'Africa', GA: 'Africa', GM: 'Africa', GN: 'Africa',
  GW: 'Africa', CI: 'Africa', LS: 'Africa', LR: 'Africa', LY: 'Africa', MG: 'Africa', MW: 'Africa', ML: 'Africa', MR: 'Africa',
  MU: 'Africa', YT: 'Africa', MZ: 'Africa', NA: 'Africa', NE: 'Africa', RW: 'Africa', ST: 'Africa', SN: 'Africa', SC: 'Africa',
  SL: 'Africa', SO: 'Africa', SD: 'Africa', TZ: 'Africa', TG: 'Africa', TN: 'Africa', UG: 'Africa', EH: 'Africa', ZM: 'Africa',
  ZW: 'Africa', SS: 'Africa',
  
  // Oceania
  AU: 'Oceania', NZ: 'Oceania', FJ: 'Oceania', PG: 'Oceania', SB: 'Oceania', VU: 'Oceania', FM: 'Oceania', KI: 'Oceania',
  MH: 'Oceania', NR: 'Oceania', PW: 'Oceania', WS: 'Oceania', TO: 'Oceania', TV: 'Oceania',
  
  // Antarctica
  AQ: 'Antarctica'
};

export function getContinent(countryCode) {
  if (!countryCode) return 'Unknown';
  const code = countryCode.trim().toUpperCase();
  if (code === 'DEV' || code === 'LOCAL' || code === 'LOCALHOST') return 'Localhost / Dev';
  return COUNTRY_TO_CONTINENT[code] || 'Unknown';
}
