import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileCheck2, Users } from 'lucide-react';
import { apiFetch } from '../api.js';
import CampCard from '../components/CampCard.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';

export default function CompletedCampsPage() {
  const [camps, setCamps] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCamp, setSelectedCamp] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch('/api/camps?status=completed'), apiFetch('/api/public/bootstrap')])
      .then(([cRes, bRes]) => {
        setCamps(cRes.camps || []);
        setReports(bRes.reports || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalServed = camps.reduce((sum, c) => sum + (c.patients_treated || 0), 0);
  const totalMedicines = camps.reduce((sum, c) => sum + (c.medicines_distributed || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-gradient-to-r from-emerald-800 to-teal-800 rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
            <CheckCircle2 className="w-4 h-4" />
            Verified Rural Impact Archive
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Completed Health Camps & Impact Reports</h1>
          <p className="text-sm text-emerald-100 mt-1">
            Review past camps conducted across Kalaburagi villages, participating hospitals, and admin-approved impact statistics.
          </p>
        </div>

        <div className="flex gap-4 shrink-0">
          <div className="bg-white/10 rounded-xl px-5 py-3 text-center border border-white/15">
            <div className="text-2xl font-extrabold">{totalServed}</div>
            <div className="text-xs text-emerald-100">People Served</div>
          </div>
          <div className="bg-white/10 rounded-xl px-5 py-3 text-center border border-white/15">
            <div className="text-2xl font-extrabold">{totalMedicines}</div>
            <div className="text-xs text-emerald-100">Medicine Kits</div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {camps.map((camp) => (
              <CampCard key={camp.id} camp={camp} onSelectCamp={setSelectedCamp} onRegisterCamp={() => {}} />
            ))}
          </div>

          {/* Admin-Approved Public Camp Reports */}
          <div className="space-y-4 pt-4">
            <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-700" />
              Approved Public Camp Reports
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-teal-700 uppercase">{r.rural_area} • {r.camp_date}</span>
                      <h3 className="text-base font-bold text-slate-900">{r.camp_title}</h3>
                      <div className="text-xs text-slate-500">Submitted by {r.hospital_name} ({r.submitted_by})</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 shrink-0">
                      Approved
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">{r.summary}</p>
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-center text-xs">
                    <div className="bg-slate-50 rounded-lg p-2">
                      <div className="font-bold text-slate-900">{r.people_attended}</div>
                      <div className="text-slate-500 text-[10px]">Attended</div>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2">
                      <div className="font-bold text-slate-900">{r.screenings_done}</div>
                      <div className="text-slate-500 text-[10px]">Screenings</div>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2">
                      <div className="font-bold text-slate-900">{r.referrals_count}</div>
                      <div className="text-slate-500 text-[10px]">Referrals</div>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2">
                      <div className="font-bold text-slate-900">{r.medicines_distributed}</div>
                      <div className="text-slate-500 text-[10px]">Med Kits</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <CampDetailModal camp={selectedCamp} onClose={() => setSelectedCamp(null)} onRegister={() => {}} />
    </div>
  );
}
