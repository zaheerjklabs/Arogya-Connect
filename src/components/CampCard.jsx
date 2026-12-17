import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hospital,
  MapPin,
  Users,
} from 'lucide-react';

export function formatCampDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDateParts(dateStr) {
  if (!dateStr) return { month: '', day: '', weekday: '' };
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    month: dt.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
    day: String(d).padStart(2, '0'),
    weekday: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
  };
}

export default function CampCard({ camp, onSelectCamp, onRegisterCamp }) {
  const isUpcoming = camp.status === 'upcoming';
  const isCancelled = camp.status === 'cancelled';
  const spotsLeft = Math.max(0, camp.capacity - (camp.registered_count || 0));
  const fillPct = Math.min(100, Math.round(((camp.registered_count || 0) / Math.max(1, camp.capacity)) * 100));
  const dateParts = getDateParts(camp.camp_date);

  const topStrip = isCancelled
    ? 'from-red-500 to-rose-600'
    : isUpcoming && camp.registration_open
      ? 'from-teal-500 via-emerald-500 to-amber-500'
      : isUpcoming
        ? 'from-blue-600 to-indigo-600'
        : 'from-emerald-600 to-teal-700';

  const badgeStyle = isCancelled
    ? 'bg-red-50 text-red-700 border-red-200'
    : isUpcoming && camp.registration_open
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : isUpcoming
        ? 'bg-blue-50 text-blue-700 border-blue-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  const statusText = isCancelled
    ? 'Postponed'
    : isUpcoming && camp.registration_open
      ? 'Reg Open'
      : isUpcoming
        ? 'Upcoming'
        : 'Completed';

  const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${camp.rural_area}, Kalaburagi, Karnataka`
  )}`;

  return (
    <div className="group bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md hover:border-teal-300 transition-all flex flex-col justify-between overflow-hidden">
      <div className={`h-1 w-full bg-gradient-to-r ${topStrip}`} />

      <div className="p-3.5 space-y-2.5">
        {/* Top Row: Status & Rural Area */}
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
            {statusText}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
            <MapPin className="w-2.5 h-2.5 text-teal-400" />
            {camp.rural_area}
          </span>
        </div>

        {/* Compact Date Tile + Title */}
        <div className="flex items-start gap-2.5">
          <div className="shrink-0 w-11 rounded-lg border border-slate-200 text-center overflow-hidden bg-slate-50">
            <div className={`py-0.5 text-[9px] font-extrabold text-white ${isCancelled ? 'bg-red-600' : isUpcoming ? 'bg-teal-700' : 'bg-emerald-700'}`}>
              {dateParts.month}
            </div>
            <div className="py-0.5">
              <div className="text-base font-extrabold text-slate-900 leading-none">{dateParts.day}</div>
              <div className="text-[9px] font-semibold text-slate-500">{dateParts.weekday}</div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:text-teal-800">
              {camp.title}
            </h3>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 mt-1">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-teal-600" />
                {camp.start_time} – {camp.end_time}
              </span>
            </div>
          </div>
        </div>

        {/* Compact Venue Box */}
        <div className="bg-slate-50 rounded-lg px-2.5 py-2 border border-slate-200/70 text-[11px] flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 text-slate-700 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
            <span className="font-medium line-clamp-1">{camp.venue}</span>
          </div>
          <a
            href={mapsLink}
            target="_blank"
            rel="noreferrer"
            className="text-teal-700 font-bold hover:underline shrink-0 inline-flex items-center gap-0.5"
          >
            Map <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>

        {/* Compact Hospitals Row */}
        <div className="flex flex-wrap gap-1">
          {camp.partner_hospitals?.slice(0, 2).map((h) => (
            <span
              key={h.id}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                h.tier === 'official_partner'
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {h.tier === 'official_partner' ? (
                <Award className="w-3 h-3 text-amber-600 shrink-0" />
              ) : (
                <Hospital className="w-3 h-3 text-teal-600 shrink-0" />
              )}
              <span className="truncate max-w-[125px]">{h.name}</span>
            </span>
          ))}
          {camp.partner_hospitals?.length > 2 && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
              +{camp.partner_hospitals.length - 2}
            </span>
          )}
        </div>

        {/* Compact Services Row */}
        <div className="flex flex-wrap gap-1">
          {camp.services?.slice(0, 2).map((svc) => (
            <span key={svc} className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 text-[10px] font-semibold">
              {svc}
            </span>
          ))}
          {camp.services?.length > 2 && (
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
              +{camp.services.length - 2} services
            </span>
          )}
        </div>
      </div>

      {/* Compact Footer */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200/70 space-y-2">
        {isUpcoming ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-600 font-medium inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-teal-600" />
                {camp.registered_count || 0}/{camp.capacity}
              </span>
              <span className="font-bold text-teal-700">{spotsLeft} slots left</span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-teal-600 rounded-full" style={{ width: `${fillPct}%` }} />
            </div>
          </div>
        ) : isCancelled ? (
          <div className="text-[11px] font-semibold text-red-700">Postponed • New date soon</div>
        ) : (
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {camp.patients_treated} Treated
            </span>
            <span>{camp.medicines_distributed} Med Kits</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => onSelectCamp(camp)}
            className="flex-1 py-1.5 rounded-lg text-[11px] font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            Details
          </button>
          {isUpcoming && camp.registration_open && (
            <button
              onClick={() => onRegisterCamp(camp)}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold text-white bg-teal-700 hover:bg-teal-800 cursor-pointer"
            >
              Register
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
