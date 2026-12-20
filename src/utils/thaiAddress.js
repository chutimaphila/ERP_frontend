import { getPublicAssetPath } from 'src/config';

// public/data/thai-address.json: [[province, [[district, [[subdistrict, zip], ...]], ...]], ...]
// Built from kongvut/thai-province-data (MIT).
// Names longer than the 20-character DB columns are left out.
let pending = null;

export function loadThaiAddresses() {
  if (!pending) {
    pending = fetch(getPublicAssetPath('data/thai-address.json'))
      .then((response) => {
        if (!response.ok) throw new Error('Thai address data unavailable');
        return response.json();
      })
      .catch((error) => {
        pending = null; // let the next dialog retry
        throw error;
      });
  }
  return pending;
}

const names = (rows) => rows.map(([name]) => name);
const children = (rows, name) => (rows.find(([key]) => key === name) || [null, []])[1];

/** Choices for each address combo box, narrowed by the province and district already picked. */
export function addressChoices(data, province, district) {
  const districts = children(data, province);
  const subdistricts = children(districts, district);
  return {
    PROVINCES: names(data),
    AMPHURES: names(districts),
    DISTRICTS: names(subdistricts),
    zipOf: (subdistrict) => (subdistricts.find(([name]) => name === subdistrict) || [])[1] || ''
  };
}
