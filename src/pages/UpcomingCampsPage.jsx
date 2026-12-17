import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Search } from 'lucide-react';
import { apiFetch } from '../api.js';
import CampCard from '../components/CampCard.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';

export default function UpcomingCampsPage() {
  const [camps, setCamps] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [area, setArea] = useState('all');
  const [hospitalId, setHospitalId] = useState('all');
  const [specialty, setSpecialty] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  const [selectedCamp, setSelectedCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [cRes, hRes, vRes] = await Promise.all([
        apiFetch('/api/camps?status=upcoming'),
        apiFetch('/api/hospitals'),
        apiFetch('/api/villages'),
      ]);
      setCamps(cRes.camps || []);
      setHospitals(hRes.hospitals || []);
      setVillages(vRes.villages || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const allSpecialties = useMemo(() => {
    const set = new Set();
    camps.forEach((c) => c.services?.forEach((s) => set.add(s)));
    return Array.from(set).sort();
  }, [camps]);

  const filtered = camps.filter((c) => {
    if (area !== 'all' && c.rural_area.toLowerCase() !== area.toLowerCase()) return false;
    if (hospitalId !== 'all') {
      const hId = Number(hospitalId);
      if (c.lead_hospital_id !== hId && !c.partner_hospital_ids.includes(hId)) return false;
    }
    if (specialty !== 'all' && !c.services?.includes(specialty)) return false;
    if (dateFilter && c.camp_date !== dateFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !c.title.toLowerCase().includes(q) &&
        !c.venue.toLowerCase().includes(q) &&
        !c.rural_area.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-gradient-to-r from-blue-900 to-teal-800 rounded-2xl p-6 sm:p-8 text-white">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
          <CalendarDays className="w-4 h-4" />
          Open for Free Registration
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">Upcoming Rural Health Camps</h1>
        <p className="text-sm text-teal-100 mt-1">
          Filter upcoming camps by Kalaburagi village, hospital partner, medical specialty, or date and receive your instant QR pass.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search camp or venue..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select value={area} onChange={(e) => setArea(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="all">All Villages / Areas</option>
          {villages.map((v) => (
            <option key={v.id} value={v.name}>{v.name}</option>
          ))}
        </select>
        <select value={hospitalId} onChange={(e) => setHospitalId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="all">All Hospitals</option>
          {hospitals.map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>
        <select value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="all">All Medical Specialties</option>
          {allSpecialties.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        />
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          No upcoming camps match your selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((camp) => (
            <CampCard
              key={camp.id}
              camp={camp}
              onSelectCamp={setSelectedCamp}
              onRegisterCamp={setRegisterCamp}
            />
          ))}
        </div>
      )}

      <CampDetailModal camp={selectedCamp} onClose={() => setSelectedCamp(null)} onRegister={setRegisterCamp} />
      <RegisterModal camp={registerCamp} onClose={() => setRegisterCamp(null)} onSuccess={load} />
    </div>
  );
}
