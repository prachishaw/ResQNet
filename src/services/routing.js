let lastRouteRequestAt = 0;
export async function getDrivingRoute(from, to, { signal } = {}) {
  const wait = Math.max(0,1100-(Date.now()-lastRouteRequestAt)); if(wait) await new Promise(resolve=>setTimeout(resolve,wait)); lastRouteRequestAt=Date.now();
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  try {
    const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`, { signal });
    if (!response.ok) throw new Error('Routing service unavailable');
    const data = await response.json();
    const route = data.routes?.[0];
    if (!route) throw new Error('No route found');
    return { coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]), distanceKm: route.distance / 1000, durationMin: route.duration / 60, source: 'OSRM demo' };
  } catch {
    const distanceKm = haversine(from, to);
    return { coordinates: [[from.lat, from.lng], [to.lat, to.lng]], distanceKm, durationMin: distanceKm / 25 * 60, source: 'Straight-line fallback · illustrative ETA' };
  }
}
export function haversine(a, b) {
  const rad = n => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
export const mapLinks = point => ({
  google: `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`,
  apple: `https://maps.apple.com/?daddr=${point.lat},${point.lng}`,
  osm: `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=18/${point.lat}/${point.lng}`
});
