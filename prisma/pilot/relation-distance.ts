// Spherical Haversine between WGS84 locality reference points. No elevations,
// roads or boundary geometry are used. R=6371km; round only the final result.
export const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  for (const [lat, lon] of [[lat1,lon1],[lat2,lon2]]) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) throw new Error('Invalid WGS84 distance coordinates.');
  }
  const rad = Math.PI / 180;
  const a = Math.sin((lat2-lat1)*rad/2)**2 + Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lon2-lon1)*rad/2)**2;
  const clamped = Math.max(0,Math.min(1,a));
  return 2*EARTH_RADIUS_KM*Math.atan2(Math.sqrt(clamped),Math.sqrt(1-clamped));
}

export function roundedHaversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return Number(haversineKm(lat1,lon1,lat2,lon2).toFixed(2));
}
