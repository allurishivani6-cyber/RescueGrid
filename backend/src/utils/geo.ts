export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function pointToSegmentDistanceKm(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const distAP = haversineKm(aLat, aLng, pLat, pLng);
  const distBP = haversineKm(bLat, bLng, pLat, pLng);
  const distAB = haversineKm(aLat, aLng, bLat, bLng);
  if (distAB < 0.05) return distAP;
  // Triangle-height approximation suitable for regional route hazard proximity checks
  const s = (distAP + distBP + distAB) / 2;
  const areaSq = Math.max(0, s * (s - distAP) * (s - distBP) * (s - distAB));
  const perp = (2 * Math.sqrt(areaSq)) / distAB;
  if (distAP * distAP > distAB * distAB + distBP * distBP) return distBP;
  if (distBP * distBP > distAB * distAB + distAP * distAP) return distAP;
  return Math.round(perp * 100) / 100;
}
