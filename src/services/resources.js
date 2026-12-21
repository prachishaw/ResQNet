const fallback = [
  { id:'h1', name:'Howrah District Hospital', type:'hospital', lat:22.5892, lng:88.3105 },
  { id:'p1', name:'Howrah Police Station', type:'police', lat:22.5897, lng:88.3101 },
  { id:'f1', name:'Howrah Fire Station', type:'fire_station', lat:22.5888, lng:88.3150 },
  { id:'ph1', name:'Community Pharmacy (demo)', type:'pharmacy', lat:22.5740, lng:88.3600 }
];
const cache = new Map();
export async function loadNearbyResources(point, radius = 3000, { signal } = {}) {
  const cacheKey = `${point.lat.toFixed(2)}:${point.lng.toFixed(2)}:${radius}`;
  const hit = cache.get(cacheKey); if (hit && Date.now()-hit.at < 600000) return hit.value;
  const query = `[out:json][timeout:12];(node[amenity~"^(hospital|police|fire_station|pharmacy)$"](around:${radius},${point.lat},${point.lng});way[amenity~"^(hospital|police|fire_station|pharmacy)$"](around:${radius},${point.lat},${point.lng}););out center tags;`;
  try {
    const response = await fetch('https://overpass.private.coffee/api/interpreter', { method:'POST', body:query, signal, headers:{'Content-Type':'text/plain;charset=UTF-8'} });
    if (!response.ok) throw new Error('Overpass unavailable');
    const data = await response.json();
    const rows = (data.elements || []).map((x,i) => ({ id:`osm-${x.id || i}`, name:x.tags?.name || x.tags?.amenity || 'Unnamed resource', type:x.tags?.amenity || 'resource', lat:x.lat ?? x.center?.lat, lng:x.lon ?? x.center?.lon })).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng));
    const value = rows.length ? { items:rows, source:'OpenStreetMap Overpass' } : { items:fallback, source:'Cached demo fallback' }; cache.set(cacheKey,{at:Date.now(),value}); return value;
  } catch { const value={ items:fallback, source:'Cached demo fallback' }; cache.set(cacheKey,{at:Date.now(),value}); return value; }
}
