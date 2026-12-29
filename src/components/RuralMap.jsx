import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  ExternalLink,
  Hospital,
  MapPin,
  Navigation,
} from 'lucide-react';

function getKalaburagiMapQuery(areaName) {
  const lower = String(areaName || '').toLowerCase();
  if (lower === 'aurad') return 'Aurad B, Kalaburagi, Karnataka';
  if (lower.includes('rtc')) return `${areaName.replace(/\s*RTC/i, '')}, Kalaburagi, Karnataka`;
  return `${areaName}, Kalaburagi, Karnataka`;
}

export default function RuralMap({ villages = [], camps = [], hospitals = [], onSelectArea, onSelectCamp }) {
  const [selectedPin, setSelectedPin] = useState({
    type: 'overview',
    title: 'Kalaburagi District Rural Health Camp Network',
    subtitle: 'Kalaburagi, Karnataka • Nandoor, Kamalapur, Nandikur RTC & Rural Corridors',
    query: 'Kalaburagi, Karnataka',
    lat: 17.3297,
    lng: 76.8343,
    zoom: 11,
  });

  const [listTab, setListTab] = useState('villages'); // 'villages' | 'camps' | 'hospitals'

  const mapEmbedUrl = selectedPin.query
    ? `https://maps.google.com/maps?q=${encodeURIComponent(selectedPin.query)}&t=&z=${selectedPin.zoom || 13}&ie=UTF8&iwloc=&output=embed`
    : `https://maps.google.com/maps?q=${selectedPin.lat},${selectedPin.lng}&t=&z=${selectedPin.zoom || 13}&ie=UTF8&iwloc=&output=embed`;

  const googleMapsExternalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    selectedPin.query || `${selectedPin.lat},${selectedPin.lng}`
  )}`;

  function focusVillage(v) {
    const areaCamps = camps.filter((c) => c.rural_area.toLowerCase() === v.name.toLowerCase());
    setSelectedPin({
      type: 'village',
      title: v.name,
      subtitle: `${v.taluk} Taluk • ${v.cluster_type} (${v.lat.toFixed(4)}°N, ${v.lng.toFixed(4)}°E)`,
      query: getKalaburagiMapQuery(v.name),
      lat: v.lat,
      lng: v.lng,
      zoom: 13,
      village: v,
      areaCamps,
    });
    if (onSelectArea) onSelectArea(v.name);
  }

  function focusHospital(h) {
    setSelectedPin({
      type: 'hospital',
      title: h.name,
      subtitle: `${h.badge_label} • ${h.hours || 'Open 24 hours'} • ${h.contact_phone}`,
      query: h.plus_code || `${h.name}, ${h.address}`,
      lat: h.lat,
      lng: h.lng,
      zoom: 16,
      hospital: h,
    });
  }

  function focusCamp(c) {
    setSelectedPin({
      type: 'camp',
      title: c.title,
      subtitle: `${c.venue} • ${c.camp_date} (${c.start_time} – ${c.end_time})`,
      query: getKalaburagiMapQuery(c.rural_area),
      lat: c.lat,
      lng: c.lng,
      zoom: 14,
      camp: c,
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Real Google Map Embed */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Google Maps • Kalaburagi Rural Coverage
            </div>
            <div className="font-bold text-sm truncate mt-0.5">{selectedPin.title}</div>
            <div className="text-[11px] text-slate-300 truncate">{selectedPin.subtitle}</div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setSelectedPin({
                  type: 'overview',
                  title: 'Kalaburagi District Rural Health Camp Network',
                  subtitle: 'Kalaburagi, Karnataka',
                  query: 'Kalaburagi, Karnataka',
                  lat: 17.3297,
                  lng: 76.8343,
                  zoom: 11,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              Reset District View
            </button>
            <a
              href={googleMapsExternalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open in Google Maps
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="relative w-full bg-slate-100" style={{ height: '440px' }}>
          <iframe
            title="Kalaburagi Rural Health Camp Google Map"
            src={mapEmbedUrl}
            style={{ width: '100%', height: '440px', border: 0, display: 'block' }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>

        {/* Selected Pin Quick Info Strip */}
        {selectedPin.type === 'camp' && selectedPin.camp && (
          <div className="px-5 py-3 bg-teal-50 border-t border-teal-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <strong className="text-teal-900">{selectedPin.camp.venue}</strong> —{' '}
              <span className="text-slate-700">{selectedPin.camp.address_details}</span>
            </div>
            {onSelectCamp && (
              <button
                onClick={() => onSelectCamp(selectedPin.camp)}
                className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-semibold cursor-pointer"
              >
                View Camp Details & Register
              </button>
            )}
          </div>
        )}
      </div>

      {/* Location Switcher Panel */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col space-y-4">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          {[
            { id: 'villages', label: `Villages (${villages.length})` },
            { id: 'camps', label: `Camps (${camps.length})` },
            { id: 'hospitals', label: `Hospitals (${hospitals.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setListTab(t.id)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                listTab === t.id ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5 overflow-y-auto max-h-[410px] pr-1">
          {listTab === 'villages' &&
            villages.map((v) => {
              const areaCamps = camps.filter((c) => c.rural_area.toLowerCase() === v.name.toLowerCase());
              const upcoming = areaCamps.filter((c) => c.status === 'upcoming').length;
              const isSelected = selectedPin.type === 'village' && selectedPin.village?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => focusVillage(v)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                    isSelected ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500' : 'bg-slate-50/60 border-slate-200 hover:border-teal-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                      {v.name}
                    </span>
                    {v.underserved ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> Priority
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-blue-700">{upcoming} upcoming</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">{v.notes}</div>
                </button>
              );
            })}

          {listTab === 'camps' &&
            camps.map((c) => {
              const isSelected = selectedPin.type === 'camp' && selectedPin.camp?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => focusCamp(c)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                    isSelected ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500' : 'bg-slate-50/60 border-slate-200 hover:border-teal-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-teal-700">{c.rural_area}</span>
                    <span className={`px-2 py-0.5 rounded-full font-bold ${c.status === 'upcoming' ? 'bg-blue-100 text-blue-800' : c.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {c.status}
                    </span>
                  </div>
                  <div className="font-bold text-xs text-slate-900">{c.title}</div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-teal-600" />
                    {c.camp_date} • {c.start_time}
                  </div>
                </div>
              );
            })}

          {listTab === 'hospitals' &&
            hospitals.map((h) => {
              const isSelected = selectedPin.type === 'hospital' && selectedPin.hospital?.id === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => focusHospital(h)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                    isSelected ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-500' : 'bg-slate-50/60 border-slate-200 hover:border-teal-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      {h.tier === 'official_partner' ? (
                        <Award className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <Hospital className="w-4 h-4 text-teal-600 shrink-0" />
                      )}
                      {h.name}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {h.badge_label}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{h.address}</div>
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
