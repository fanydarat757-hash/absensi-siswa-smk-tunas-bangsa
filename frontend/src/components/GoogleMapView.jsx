import { useState } from 'react';
import { ExternalLink, Layers } from 'lucide-react';

export default function GoogleMapView({
  latitude,
  longitude,
  label = 'Lokasi',
  zoom = 18,
  heightClass = 'h-56',
}) {
  const [mapType, setMapType] = useState('h'); // 'm' = roadmap, 'h' = hybrid/satellite

  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined || latitude === '' || longitude === '') {
    return null;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

  const embedUrl = `https://maps.google.com/maps?q=${lat},${lng}&t=${mapType}&z=${zoom}&ie=UTF8&iwloc=&output=embed`;
  const directUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-600 truncate">
          {label}: <span className="font-mono text-slate-800">{lat.toFixed(6)}, {lng.toFixed(6)}</span>
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMapType((t) => (t === 'h' ? 'm' : 'h'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
          >
            <Layers className="w-3.5 h-3.5" />
            {mapType === 'h' ? 'Peta Jalan' : 'Satelit'}
          </button>
          <a
            href={directUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Buka Google Maps
          </a>
        </div>
      </div>

      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
        <iframe
          title={`Google Maps - ${label}`}
          src={embedUrl}
          className="w-full h-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
    </div>
  );
}
