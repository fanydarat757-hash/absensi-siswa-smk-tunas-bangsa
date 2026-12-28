export function getOrCreateDeviceId() {
  const key = 'smktb_device_id';
  let id = localStorage.getItem(key);
  if (!id) {
    const raw = [
      navigator.userAgent,
      screen.width + 'x' + screen.height,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
    ].join('|');

    // Simple deterministic-length token
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    const rand = Math.random().toString(36).substring(2, 10).toUpperCase();
    id = `DEV-${Math.abs(hash).toString(36).toUpperCase()}-${rand}`;
    localStorage.setItem(key, id);
  }
  return id;
}

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
