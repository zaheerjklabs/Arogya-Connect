import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CalendarDays,
  Clock,
  Globe,
  Hospital,
  MapPin,
  Megaphone,
  Phone,
  QrCode,
  Search,
  Sparkles,
  Star,
  Stethoscope,
} from 'lucide-react';
import { apiFetch } from '../api.js';
import { useLang } from '../context/LanguageContext.jsx';
import CampCard from '../components/CampCard.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';

export default function HomePage() {
  const { t } = useLang();
  const [camps, setCamps] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('All Areas');
  const [hospitalFilter, setHospitalFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedCamp, setSelectedCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  async function loadData() {
    setLoading(true);
    try {
      const [campsRes, hospRes, bootRes] = await Promise.all([
        apiFetch('/api/camps'),
        apiFetch('/api/hospitals'),
        apiFetch('/api/public/bootstrap'),
      ]);
      setCamps(campsRes.camps || []);
      setHospitals(hospRes.hospitals || []);
      setVillages(bootRes.villages || []);
      setSettings(bootRes.settings || {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const upcomingCount = camps.filter((c) => c.status === 'upcoming').length;
  const completedCount = camps.filter((c) => c.status === 'completed').length;
  const totalTreated = camps
    .filter((c) => c.status === 'completed')
    .reduce((sum, c) => sum + (c.patients_treated || 0), 0);

  const areaOptions = ['All Areas', ...villages.map((v) => v.name)];

  const filteredCamps = camps.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (areaFilter !== 'All Areas' && c.rural_area.toLowerCase() !== areaFilter.toLowerCase()) {
      return false;
    }
    if (hospitalFilter !== 'all') {
      const hId = Number(hospitalFilter);
      if (c.lead_hospital_id !== hId && !c.partner_hospital_ids.includes(hId)) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const match =
        c.title.toLowerCase().includes(q) ||
        c.rural_area.toLowerCase().includes(q) ||
        c.venue.toLowerCase().includes(q) ||
        c.services.some((s) => s.toLowerCase().includes(q)) ||
        c.partner_hospitals.some((h) => h.name.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  return (
    <div>
      {/* Announcement Banner */}
      {settings.announcement_banner && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-semibold text-amber-900 flex items-center justify-center gap-2">
          <Megaphone className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>{settings.announcement_banner}</span>
        </div>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-900 via-teal-800 to-blue-900 text-white">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-semibold">
                <Award className="w-4 h-4 text-amber-300" />
                {t.heroBadge}
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                {t.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-teal-100 max-w-2xl leading-relaxed">
                {t.heroSub}
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/calendar"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-teal-900 font-bold text-sm shadow-lg hover:bg-teal-50 transition-colors"
                >
                  <CalendarDays className="w-4 h-4 text-teal-700" />
                  {t.openCalendarBtn}
                </Link>
                <Link
                  to="/upcoming-camps"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-colors"
                >
                  {t.browseUpcomingBtn}
                </Link>
                <Link
                  to="/registration-status"
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  Check QR Pass
                </Link>
              </div>
            </div>

            {/* Impact Metrics & Portals */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
                <div className="text-3xl font-extrabold text-white">{upcomingCount}</div>
                <div className="text-xs font-medium text-teal-100 mt-1">Upcoming Camps Open</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
                <div className="text-3xl font-extrabold text-amber-300">{completedCount}</div>
                <div className="text-xs font-medium text-teal-100 mt-1">Completed Rural Camps</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
                <div className="text-3xl font-extrabold text-white">{totalTreated}+</div>
                <div className="text-xs font-medium text-teal-100 mt-1">Rural Patients Served</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-2xl p-4 border border-white/15">
                <div className="text-3xl font-extrabold text-emerald-300">{villages.length}</div>
                <div className="text-xs font-medium text-teal-100 mt-1">Rural Clusters Covered</div>
              </div>

              <div className="col-span-2 bg-slate-950/45 backdrop-blur rounded-2xl p-4 border border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="text-xs text-teal-100">
                  <span className="font-bold text-white block text-sm">Three Separate Portals</span>
                  Admin • Partner Hospitals • Patients
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Link
                    to="/login?tab=admin"
                    className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                  >
                    Admin
                  </Link>
                  <Link
                    to="/login?tab=hospital"
                    className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold"
                  >
                    Hospitals
                  </Link>
                  <Link
                    to="/login?tab=patient"
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                  >
                    Patients
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rural Coverage Strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <MapPin className="w-4 h-4 text-teal-600" />
            Kalaburagi Rural Areas:
          </div>
          <div className="flex flex-wrap gap-2">
            {villages.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setAreaFilter(v.name);
                  document.getElementById('camps-directory')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  areaFilter === v.name
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-300 hover:text-teal-800'
                }`}
              >
                {v.name}
              </button>
            ))}
            <Link
              to="/locations"
              className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
            >
              View Map →
            </Link>
          </div>
        </div>
      </section>

      {/* Camps Directory */}
      <section id="camps-directory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Completed & Upcoming Health Camps
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explore upcoming rural camps, review completed outreach impact, or register free with an instant QR pass.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/calendar"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 text-sm font-semibold"
            >
              <CalendarDays className="w-4 h-4" />
              Calendar View
            </Link>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              {[
                { key: 'all', label: `All (${camps.length})` },
                { key: 'upcoming', label: `Upcoming (${upcomingCount})` },
                { key: 'completed', label: `Completed (${completedCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search village, specialty, hospital..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Rural Village / Area
              </label>
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {areaOptions.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Collaborating Hospital
              </label>
              <select
                value={hospitalFilter}
                onChange={(e) => setHospitalFilter(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="all">All Collaborating Hospitals</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.badge_label})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Camps Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : filteredCamps.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <Stethoscope className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-lg font-bold text-slate-800">No health camps match your filters</h3>
            <button
              onClick={() => {
                setStatusFilter('all');
                setAreaFilter('All Areas');
                setHospitalFilter('all');
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCamps.map((camp) => (
              <CampCard
                key={camp.id}
                camp={camp}
                onSelectCamp={setSelectedCamp}
                onRegisterCamp={setRegisterCamp}
              />
            ))}
          </div>
        )}
      </section>

      {/* Partner Hospitals Preview */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 mb-1">
                <Sparkles className="w-4 h-4" />
                Hospital Collaboration Network
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Collaborating Hospitals in Kalaburagi
              </h2>
            </div>
            <Link
              to="/hospitals"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 self-start"
            >
              <Hospital className="w-4 h-4" />
              View Full Hospital Profiles →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {hospitals.map((h) => {
              const isOfficial = h.tier === 'official_partner';
              return (
                <div
                  key={h.id}
                  className={`rounded-2xl p-6 border ${
                    isOfficial
                      ? 'bg-gradient-to-br from-amber-50/70 via-white to-teal-50/40 border-amber-300 shadow-sm'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                          isOfficial ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {isOfficial ? <Award className="w-6 h-6" /> : <Hospital className="w-6 h-6" />}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">{h.name}</h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              isOfficial ? 'bg-amber-500 text-white' : 'bg-teal-100 text-teal-800'
                            }`}
                          >
                            {h.badge_label}
                          </span>
                          {h.rating > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              {h.rating.toFixed(1)} ({h.review_count?.toLocaleString()})
                            </span>
                          )}
                          {h.hours && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                              <Clock className="w-3 h-3" />
                              {h.hours}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div className="font-bold text-slate-800">{h.upcoming_camps_count} Upcoming</div>
                      <div>{h.completed_camps_count} Completed</div>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">{h.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      {h.address}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <Phone className="w-3.5 h-3.5 text-teal-600" />
                        {h.contact_phone}
                      </span>
                      {h.website && (
                        <a
                          href={h.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          Website
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <CampDetailModal
        camp={selectedCamp}
        onClose={() => setSelectedCamp(null)}
        onRegister={(camp) => setRegisterCamp(camp)}
      />

      <RegisterModal
        camp={registerCamp}
        onClose={() => setRegisterCamp(null)}
        onSuccess={loadData}
      />
    </div>
  );
}
