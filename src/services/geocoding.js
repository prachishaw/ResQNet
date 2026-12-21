const CACHE_KEY = 'rq_geocode_cache_v1';
let lastRequestAt = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { return {}; } }
function writeCache(cache) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* storage can be unavailable */ } }

// User-triggered reverse lookup only. The public Nominatim service is limited to
// <= 1 request/second per application; production should proxy/cache this server-side.
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cache = readCache();
  if (cache[key]) return cache[key];
  const wait = Math.max(0, 1100 - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.search = new URLSearchParams({ format: 'jsonv2', lat: String(lat), lon: String(lng), zoom: '18', addressdetails: '1' });
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' }, referrerPolicy: 'origin' });
  if (!response.ok) throw new Error(`Address lookup unavailable (${response.status})`);
  const data = await response.json();
  const address = data.display_name || '';
  if (!address) throw new Error('No readable address found for this point.');
  cache[key] = address;
  writeCache(cache);
  return address;
}

// Manual one-shot search, never autocomplete. Cache and throttle are shared with reverse lookup.
export async function searchAddress(query, { signal } = {}) {
  const normalized = query.trim();
  if (normalized.length < 4) throw new Error('Enter a more specific address.');
  const cache = readCache();
  const key = `search:${normalized.toLowerCase()}`;
  if (cache[key]) return cache[key];
  const wait = Math.max(0, 1100 - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({ format: 'jsonv2', q: normalized, limit: '1', addressdetails: '1' });
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' }, referrerPolicy: 'origin' });
  if (!response.ok) throw new Error(`Address search unavailable (${response.status})`);
  const results = await response.json();
  if (!results[0]) throw new Error('No matching address found. Try a nearby landmark.');
  const result = { lat: Number(results[0].lat), lng: Number(results[0].lon), address: results[0].display_name };
  cache[key] = result;
  writeCache(cache);
  return result;
}
