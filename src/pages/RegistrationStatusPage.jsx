import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Printer, QrCode, Search } from 'lucide-react';
import { apiFetch } from '../api.js';
import QrCodePass from '../components/QrCodePass.jsx';

export default function RegistrationStatusPage() {
  const [mode, setMode] = useState('code'); // 'code' | 'phone'
  const [query, setQuery] = useState('AC-1001');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLookup(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const param = mode === 'code' ? `code=${encodeURIComponent(query)}` : `phone=${encodeURIComponent(query)}`;
      const res = await apiFetch(`/api/registrations/lookup?${param}`);
      setResults(res.registrations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="bg-gradient-to-r from-teal-800 to-blue-900 rounded-2xl p-6 sm:p-8 text-white">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
          <QrCode className="w-4 h-4" />
          Patient Self-Service • No Login Required
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">Check Registration Status & QR Pass</h1>
        <p className="text-sm text-teal-100 mt-1">
          Enter your Reference ID (e.g. AC-1001) or registered 10-digit mobile number to view your camp schedule and QR pass.
        </p>
      </div>

      <form onSubmit={handleLookup} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => { setMode('code'); setQuery('AC-1001'); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'code' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
            }`}
          >
            By Reference ID
          </button>
          <button
            type="button"
            onClick={() => { setMode('phone'); setQuery(''); }}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'phone' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
            }`}
          >
            By Mobile Number
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'code' ? 'Enter Reference ID (e.g. AC-1001)' : 'Enter 10-digit mobile number'}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
          >
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </div>

        {error && <div className="text-xs text-red-700 font-medium">{error}</div>}
      </form>

      {results !== null && (
        <div className="space-y-4">
          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No camp registration found matching "{query}".
            </div>
          ) : (
            results.map((r) => (
              <div key={r.registration_code} className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xs">
                <div className="space-y-2 text-sm flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800 font-mono">
                      {r.registration_code}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        r.attendance_status === 'checked_in'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.attendance_status === 'cancelled'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      Status: {r.attendance_status}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">{r.camp_title}</h3>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div><strong>Patient:</strong> {r.patient_name} ({r.village})</div>
                    {r.preferred_service && <div><strong>Service:</strong> {r.preferred_service}</div>}
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-600" /> {r.camp_date} •
                      <Clock className="w-3.5 h-3.5 text-teal-600" /> {r.start_time} – {r.end_time}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-600" /> {r.venue} ({r.rural_area})
                    </div>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print QR Pass
                  </button>
                </div>
                <QrCodePass code={r.registration_code} subtitle={r.patient_name} size={120} />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
