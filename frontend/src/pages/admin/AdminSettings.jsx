import { useEffect, useState } from 'react';
import { MapPin, Save, CheckCircle2, Crosshair, Link2, Search, Loader2 } from 'lucide-react';
import api from '../../lib/api';
import GoogleMapView from '../../components/GoogleMapView';

export default function AdminSettings() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [mapsLink, setMapsLink] = useState('');
  const [linkError, setLinkError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    api.get('/admin/settings').then((res) => setForm(res.data.setting));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await api.put('/admin/settings', form);
      setForm(res.data.setting);
      setSavedMsg(res.data.message);
    } finally {
      setSaving(false);
    }
  };

  const extractCoordsFromText = (text) => {
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
      /(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/,
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (m) {
        return { lat: Number(m[1]).toFixed(8), lng: Number(m[2]).toFixed(8) };
      }
    }
    return null;
  };

  const handleMapsLinkChange = (val) => {
    setMapsLink(val);
    setLinkError('');
    const parsed = extractCoordsFromText(val.trim());
    if (parsed) {
      setForm((prev) => ({ ...prev, latitude: parsed.lat, longitude: parsed.lng }));
      setMapsLink('');
      setSavedMsg('Koordinat berhasil diambil otomatis! Klik "Simpan Pengaturan" untuk menyimpan.');
    }
  };

  const handleParseMapsLink = () => {
    setLinkError('');
    const parsed = extractCoordsFromText(mapsLink.trim());
    if (parsed) {
      setForm((prev) => ({ ...prev, latitude: parsed.lat, longitude: parsed.lng }));
      setMapsLink('');
      setSavedMsg('Koordinat berhasil diambil! Klik "Simpan Pengaturan" untuk menyimpan.');
      return;
    }
    setLinkError('Koordinat tidak ditemukan. Tempel link Google Maps (berisi @lat,lng) atau angka "lat, lng".');
  };

  const nominatimSearch = async (q) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}`
    );
    return (await res.json()) || [];
  };

  const handleSearchPlace = async (customQuery) => {
    const raw = (customQuery ?? searchQuery).trim();
    if (!raw) return;
    setSearching(true);
    setLinkError('');
    try {
      const clean = raw
        .replace(/\b(Kec\.|Kecamatan|Kab\.|Kabupaten|Prov\.|Provinsi|Dusun\s*\d+)\b/gi, '')
        .replace(/\s+,/g, ',')
        .replace(/,\s*,/g, ',')
        .replace(/\s+/g, ' ')
        .trim();

      const candidates = [raw, clean];
      if (form?.school_address) {
        const cleanAddr = form.school_address
          .replace(/\b(Kec\.|Kecamatan|Kab\.|Kabupaten|Prov\.|Provinsi|Dusun\s*\d+)\b/gi, '')
          .replace(/\s+,/g, ',')
          .replace(/,\s*,/g, ',')
          .replace(/\s+/g, ' ')
          .trim();
        candidates.push(cleanAddr);
        const parts = cleanAddr.split(',').map((s) => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
          candidates.push(parts.slice(-2).join(', '));
          candidates.push(parts.slice(0, 2).join(', '));
        }
      }

      let found = [];
      for (const q of [...new Set(candidates.filter(Boolean))]) {
        found = await nominatimSearch(q);
        if (found.length > 0) break;
      }

      setSearchResults(found);
      if (!found.length) {
        setLinkError('Lokasi tidak ditemukan. Coba ketik nama desa/kecamatan saja (misal: "Bumirahayu Lampung Tengah") atau tempel link Google Maps.');
      }
    } catch {
      setLinkError('Gagal mencari lokasi. Periksa koneksi internet.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setForm((prev) => ({
        ...prev,
        latitude: pos.coords.latitude.toFixed(8),
        longitude: pos.coords.longitude.toFixed(8),
      }));
    });
  };

  if (!form) return <div className="py-10 text-center text-xs text-slate-500">Memuat pengaturan...</div>;

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          Pengaturan Geofencing & Jam Sekolah
        </h2>
        <p className="text-xs text-slate-500">
          Atur titik koordinat pusat sekolah, radius geofencing (default 15–30m), batas akurasi GPS, dan toleransi keterlambatan.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs sm:text-sm">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Nama Sekolah</label>
          <input
            required
            value={form.school_name}
            onChange={(e) => setForm({ ...form, school_name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Alamat Sekolah</label>
          <input
            value={form.school_address || ''}
            onChange={(e) => setForm({ ...form, school_address: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-blue-600" />
              Cari Lokasi Sekolah / Pilih Titik Maps
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const q = `${form.school_name} ${form.school_address || ''}`.trim();
                  setSearchQuery(q);
                  handleSearchPlace(q);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <Search className="w-3.5 h-3.5" />
                Cari Sesuai Alamat
              </button>
              <button
                type="button"
                onClick={handleUseMyGps}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                <Crosshair className="w-3.5 h-3.5" />
                GPS Saat Ini
              </button>
            </div>
          </div>

          {/* Search by name/address */}
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchPlace();
                }
              }}
              placeholder="Ketik nama sekolah, desa, atau kecamatan..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
            <button
              type="button"
              disabled={searching}
              onClick={() => handleSearchPlace()}
              className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {searching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Cari
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-44 overflow-y-auto">
              {searchResults.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      latitude: Number(item.lat).toFixed(8),
                      longitude: Number(item.lon).toFixed(8),
                    }));
                    setSearchResults([]);
                    setSavedMsg('Titik lokasi dipilih! Klik "Simpan Pengaturan" untuk menyimpan.');
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition flex items-start justify-between gap-2"
                >
                  <span className="text-slate-700">{item.display_name}</span>
                  <span className="text-[11px] font-semibold text-blue-600 shrink-0">Pilih</span>
                </button>
              ))}
            </div>
          )}

          {/* Auto-parse paste Google Maps link */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mapsLink}
                onChange={(e) => handleMapsLinkChange(e.target.value)}
                placeholder="Atau tempel link Google Maps / koordinat (otomatis terbaca)..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleParseMapsLink}
              className="px-3.5 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-300 shrink-0"
            >
              Terapkan
            </button>
          </div>
          {linkError && <p className="text-xs text-rose-600">{linkError}</p>}

          <GoogleMapView
            latitude={form.latitude}
            longitude={form.longitude}
            label={form.school_name || 'Titik Pusat Sekolah'}
            zoom={18}
            heightClass="h-64"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Latitude Pusat Sekolah</label>
            <input
              type="number"
              step="0.00000001"
              required
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Longitude Pusat Sekolah</label>
            <input
              type="number"
              step="0.00000001"
              required
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Radius Geofencing (meter)</label>
            <input
              type="number"
              min="10"
              max="500"
              required
              value={form.radius_meters}
              onChange={(e) => setForm({ ...form, radius_meters: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Maksimal Akurasi GPS (meter)</label>
            <input
              type="number"
              min="10"
              max="200"
              required
              value={form.max_gps_accuracy_meters}
              onChange={(e) => setForm({ ...form, max_gps_accuracy_meters: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jam Masuk</label>
            <input
              type="time"
              required
              value={form.check_in_time?.slice(0, 5)}
              onChange={(e) => setForm({ ...form, check_in_time: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jam Pulang</label>
            <input
              type="time"
              required
              value={form.check_out_time?.slice(0, 5)}
              onChange={(e) => setForm({ ...form, check_out_time: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Toleransi Telat (menit)</label>
            <input
              type="number"
              min="0"
              max="120"
              required
              value={form.late_tolerance_minutes}
              onChange={(e) => setForm({ ...form, late_tolerance_minutes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>
    </div>
  );
}
