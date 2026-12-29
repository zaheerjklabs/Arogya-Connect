import React from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Hospital,
  MapPin,
  Navigation,
  Phone,
  Star,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { formatCampDate } from './CampCard.jsx';

export default function CampDetailModal({ camp, onClose, onRegister }) {
  if (!camp) return null;
  const isUpcoming = camp.status === 'upcoming';
  const isCancelled = camp.status === 'cancelled';
  const spotsLeft = Math.max(0, camp.capacity - (camp.registered_count || 0));

  const mapQuery =
    camp.rural_area.toLowerCase() === 'aurad'
      ? 'Aurad B, Kalaburagi, Karnataka'
      : `${camp.rural_area.replace(/\s*RTC/i, '')}, Kalaburagi, Karnataka`;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  const mapDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${camp.venue}, ${camp.rural_area}, Kalaburagi, Karnataka`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Hero Header */}
        <div
          className={`sticky top-0 z-10 px-5 py-4 text-white flex items-start justify-between gap-4 ${
            isCancelled
              ? 'bg-gradient-to-r from-red-800 to-rose-900'
              : isUpcoming
                ? 'bg-gradient-to-r from-teal-900 via-teal-800 to-blue-900'
                : 'bg-gradient-to-r from-emerald-800 to-teal-900'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white">
                {isCancelled ? 'Postponed / Rescheduling' : isUpcoming ? 'Upcoming Health Camp' : 'Completed Camp'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">
                {camp.rural_area}
              </span>
              {isUpcoming && camp.registration_open && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                  {spotsLeft} Slots Available
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">{camp.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Overview Description */}
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed">
            {camp.description}
          </div>

          {/* 3-Box Key Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Date & Timings</div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Calendar className="w-4 h-4 text-teal-600 shrink-0" />
                {formatCampDate(camp.camp_date)}
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                {camp.start_time} – {camp.end_time}
              </div>
              <div className="text-[11px] text-slate-500 pt-0.5">Arrive 15 mins early for desk check-in</div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Camp Coordinator</div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <User className="w-4 h-4 text-teal-600 shrink-0" />
                {camp.coordinator_name}
              </div>
              <a
                href={`tel:${camp.coordinator_phone}`}
                className="inline-flex items-center gap-2 text-xs font-bold text-teal-700 hover:underline"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                {camp.coordinator_phone}
              </a>
              <div className="text-[11px] text-slate-500">On-site camp helpline</div>
            </div>

            {isUpcoming ? (
              <div className="p-4 rounded-2xl border border-teal-200 bg-teal-50/60 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Capacity & Slots</div>
                <div className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <Users className="w-5 h-5 text-teal-700 shrink-0" />
                  {spotsLeft} / {camp.capacity} Open
                </div>
                <div className="text-xs text-teal-900 font-medium">
                  {camp.registered_count || 0} citizens registered
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Completed Impact</div>
                <div className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  {camp.patients_treated} Treated
                </div>
                <div className="text-xs text-emerald-900 font-medium">
                  {camp.medicines_distributed} free medicine kits issued
                </div>
              </div>
            )}
          </div>

          {/* Exact Venue + Google Map Preview */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2 text-xs sm:text-sm">
                <MapPin className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900">{camp.venue}</span>
                  <span className="block text-xs text-slate-500">{camp.address_details}</span>
                </div>
              </div>
              <a
                href={mapDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0"
              >
                <Navigation className="w-3.5 h-3.5" />
                Google Maps Directions
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="w-full bg-slate-100" style={{ height: '160px' }}>
              <iframe
                title={`Map for ${camp.venue}`}
                src={mapEmbedUrl}
                style={{ width: '100%', height: '160px', border: 0, display: 'block' }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Collaborating Hospitals */}
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 mb-3">Collaborating Hospitals</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {camp.partner_hospitals?.map((h) => (
                <div
                  key={h.id}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                    h.tier === 'official_partner'
                      ? 'bg-amber-50/70 border-amber-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div
                    className={`p-2.5 rounded-xl shrink-0 ${
                      h.tier === 'official_partner' ? 'bg-amber-100 text-amber-800' : 'bg-teal-50 text-teal-700'
                    }`}
                  >
                    {h.tier === 'official_partner' ? <Award className="w-4 h-4" /> : <Hospital className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm font-bold text-slate-900 leading-tight">{h.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-slate-700">
                        {h.badge_label} {camp.lead_hospital_id === h.id ? '• Lead Organizer' : ''}
                      </span>
                      {h.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-800 font-bold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                          {h.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{h.contact_phone} • {h.hours || 'Open 24 hours'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Medical Services & Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-teal-600" />
                Free Services & Checkups
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {camp.services?.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold border border-teal-100"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4 text-teal-600" />
                Visitor Checklist & Notes
              </h4>
              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                <li>Bring your QR Registration Code (`AC-XXXX`) or mobile number</li>
                <li>Carry previous prescriptions or lab reports if available</li>
                <li>Free consultation & essential medicine kit distribution on-site</li>
              </ul>
              {camp.hospital_notes && (
                <div className="pt-1.5 border-t border-slate-200 text-xs text-slate-700">
                  <strong className="text-slate-900">Medical Team Note:</strong> {camp.hospital_notes}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
          {isUpcoming && camp.registration_open && (
            <button
              onClick={() => {
                onClose();
                onRegister(camp);
              }}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-teal-700 hover:bg-teal-800 shadow-sm cursor-pointer"
            >
              Register Free & Get QR Pass
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
