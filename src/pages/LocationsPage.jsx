import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin } from 'lucide-react';
import { apiFetch } from '../api.js';
import RuralMap from '../components/RuralMap.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';

export default function LocationsPage() {
  const [villages, setVillages] = useState([]);
  const [camps, setCamps] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailCamp, setDetailCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch('/api/villages'), apiFetch('/api/camps'), apiFetch('/api/hospitals')])
      .then(([vRes, cRes, hRes]) => {
        setVillages(vRes.villages || []);
        setCamps(cRes.camps || []);
        setHospitals(hRes.hospitals || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-gradient-to-r from-teal-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
          <MapPin className="w-4 h-4 text-teal-300" />
          Kalaburagi Rural Coverage & Underserved Tracking
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">Camp Locations & Village Coverage Map</h1>
        <p className="text-sm text-teal-100 mt-1">
          Interactive map of Nandoor, Kamalapur, Nandikur RTC, Jewargi Road RTC, Aland Road RTC, Shahabad Rural, and collaborating Kalaburagi hospitals.
        </p>
      </div>

      {loading ? (
        <div className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
      ) : (
        <>
          <RuralMap
            villages={villages}
            camps={camps}
            hospitals={hospitals}
            onSelectCamp={(c) => setDetailCamp(c)}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {villages.map((v) => (
              <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{v.name}</h3>
                    <div className="text-xs text-slate-500">
                      {v.taluk} Taluk • {v.cluster_type}
                    </div>
                  </div>
                  {v.underserved ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                      <AlertTriangle className="w-3 h-3" />
                      Priority Area
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Active Cluster
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{v.notes}</p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center text-xs">
                  <div className="bg-blue-50 rounded-lg p-2">
                    <div className="font-extrabold text-blue-800">{v.upcoming_count}</div>
                    <div className="text-[10px] text-blue-700">Upcoming</div>
                  </div>
                  <div className="bg-emerald-50 rounded-lg p-2">
                    <div className="font-extrabold text-emerald-800">{v.completed_count}</div>
                    <div className="text-[10px] text-emerald-700">Completed</div>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <div className="font-extrabold text-slate-800">{v.total_treated}</div>
                    <div className="text-[10px] text-slate-600">Served</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <CampDetailModal camp={detailCamp} onClose={() => setDetailCamp(null)} onRegister={setRegisterCamp} />
      <RegisterModal camp={registerCamp} onClose={() => setRegisterCamp(null)} onSuccess={() => {}} />
    </div>
  );
}
