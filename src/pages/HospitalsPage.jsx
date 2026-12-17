import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, Clock, ExternalLink, Globe, Hospital, Mail, MapPin, Phone, Star, Stethoscope, UserCheck } from 'lucide-react';
import { apiFetch } from '../api.js';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';

export default function HospitalsPage() {
  const [hospitals, setHospitals] = useState([]);
  const [camps, setCamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailCamp, setDetailCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch('/api/hospitals'), apiFetch('/api/camps')])
      .then(([hRes, cRes]) => {
        setHospitals(hRes.hospitals || []);
        setCamps(cRes.camps || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-gradient-to-r from-slate-900 to-teal-900 rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Collaborating Partner Hospitals</h1>
          <p className="text-sm text-teal-100 mt-1">
            Full profiles, participating camp doctors, specialties, and rural outreach schedules across Kalaburagi.
          </p>
        </div>
        <Link
          to="/hospital"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold self-start"
        >
          <Hospital className="w-4 h-4" />
          Add / Update Camp Details
        </Link>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-8">
          {hospitals.map((h) => {
            const isOfficial = h.tier === 'official_partner';
            const hospitalCamps = camps.filter(
              (c) => c.lead_hospital_id === h.id || c.partner_hospital_ids.includes(h.id)
            );
            const upcoming = hospitalCamps.filter((c) => c.status === 'upcoming');
            const completed = hospitalCamps.filter((c) => c.status === 'completed');

            return (
              <div
                key={h.id}
                className={`rounded-3xl border p-6 sm:p-8 space-y-6 ${
                  isOfficial
                    ? 'bg-gradient-to-br from-amber-50/70 via-white to-teal-50/30 border-amber-300 shadow-sm'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                        isOfficial ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {isOfficial ? <Award className="w-7 h-7" /> : <Hospital className="w-7 h-7" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-2xl font-extrabold text-slate-900">{h.name}</h2>
                        <span
                          className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                            isOfficial ? 'bg-amber-500 text-white' : 'bg-teal-100 text-teal-800'
                          }`}
                        >
                          {h.badge_label}
                        </span>
                        {h.rating > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {h.rating.toFixed(1)} ({h.review_count?.toLocaleString()})
                          </span>
                        )}
                        {h.hours && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Clock className="w-3 h-3" />
                            {h.hours}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mt-2 max-w-3xl leading-relaxed">{h.description}</p>
                    </div>
                  </div>

                  <div className="flex gap-3 shrink-0">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-center">
                      <div className="text-lg font-extrabold text-blue-700">{upcoming.length}</div>
                      <div className="text-[11px] font-medium text-slate-500">Upcoming</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-center">
                      <div className="text-lg font-extrabold text-emerald-700">{completed.length}</div>
                      <div className="text-[11px] font-medium text-slate-500">Completed</div>
                    </div>
                  </div>
                </div>

                {/* Specialties & Contact */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2 border-t border-slate-200/80">
                  <div>
                    <div className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                      Specialties & Services
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {h.specialties?.map((sp) => (
                        <span key={sp} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-slate-700">
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                      Camp Doctors Team
                    </div>
                    <div className="space-y-1.5">
                      {(h.doctors || []).map((doc) => (
                        <div key={doc.id} className="text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                          <span className="font-bold text-slate-800">{doc.full_name}</span> —{' '}
                          <span className="text-teal-700 font-medium">{doc.specialty}</span> ({doc.qualification})
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600">
                    <div className="text-xs font-bold uppercase text-slate-400">Contact & Location</div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <div>
                        <div>{h.address}</div>
                        {h.plus_code && <div className="text-[11px] font-mono text-slate-500 mt-0.5">Plus Code: {h.plus_code}</div>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <Phone className="w-4 h-4 text-teal-600" />
                      {h.contact_phone}
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-teal-600" />
                      {h.contact_email}
                    </div>
                    {h.website && (
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-teal-600" />
                        <a href={h.website} target="_blank" rel="noreferrer" className="text-teal-700 font-semibold hover:underline inline-flex items-center gap-1">
                          {h.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    <div className="pt-1">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${h.name}, ${h.address}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                      >
                        <MapPin className="w-3 h-3" />
                        Open in Google Maps
                      </a>
                    </div>
                  </div>
                </div>

                {/* Hospital's Scheduled Camps */}
                {upcoming.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                    <div className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      Upcoming Camps with {h.name}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {upcoming.map((c) => (
                        <div key={c.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-blue-700">{c.camp_date} • {c.start_time} • {c.rural_area}</div>
                            <div className="text-sm font-bold text-slate-900 truncate">{c.title}</div>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => setDetailCamp(c)} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold cursor-pointer">
                              View
                            </button>
                            <button onClick={() => setRegisterCamp(c)} className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                              Register
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CampDetailModal camp={detailCamp} onClose={() => setDetailCamp(null)} onRegister={setRegisterCamp} />
      <RegisterModal camp={registerCamp} onClose={() => setRegisterCamp(null)} onSuccess={() => {}} />
    </div>
  );
}
