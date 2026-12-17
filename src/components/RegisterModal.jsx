import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Printer, X } from 'lucide-react';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCampDate } from './CampCard.jsx';
import QrCodePass from './QrCodePass.jsx';

export default function RegisterModal({ camp, onClose, onSuccess }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    patient_name: '',
    phone: '',
    age: '',
    gender: 'Female',
    village: camp?.rural_area || '',
    preferred_service: camp?.services?.[0] || '',
    blood_group: '',
    allergies: '',
    chronic_conditions: '',
    health_concern: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!camp) return;
    setForm((prev) => ({
      ...prev,
      patient_name: user?.role === 'patient' ? user.full_name || prev.patient_name : prev.patient_name,
      phone: user?.role === 'patient' ? user.phone || prev.phone : prev.phone,
      village: (user?.role === 'patient' && user.village) || camp.rural_area || prev.village,
      preferred_service: camp.services?.[0] || '',
      blood_group: user?.blood_group || prev.blood_group,
      allergies: user?.allergies || prev.allergies,
      chronic_conditions: user?.chronic_conditions || prev.chronic_conditions,
    }));
  }, [camp, user]);

  if (!camp) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/camps/${camp.id}/register`, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          age: Number(form.age),
        }),
      });
      setReceipt(res.registration);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {receipt ? 'Registration Confirmed & Scannable QR Pass' : 'Register for Health Camp'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{camp.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              Synced to Patient Account • Unique QR Generated
            </div>

            <div>
              <QrCodePass
                code={receipt.registration_code}
                payload={{
                  code: receipt.registration_code,
                  campId: camp.id,
                  patient: receipt.patient_name,
                  phone: receipt.phone,
                }}
                subtitle={`${receipt.patient_name} • ${camp.rural_area}`}
                size={140}
              />
            </div>

            <div className="bg-slate-50 rounded-xl p-4 text-left text-xs space-y-1.5 border border-slate-200">
              <div>
                <span className="text-slate-500">Patient:</span>{' '}
                <span className="font-semibold text-slate-900">{receipt.patient_name}</span>
              </div>
              <div>
                <span className="text-slate-500">Village:</span>{' '}
                <span className="font-semibold text-slate-900">{receipt.village}</span>
              </div>
              {receipt.preferred_service && (
                <div>
                  <span className="text-slate-500">Service:</span>{' '}
                  <span className="font-semibold text-slate-900">{receipt.preferred_service}</span>
                </div>
              )}
              <div>
                <span className="text-slate-500">Date & Time:</span>{' '}
                <span className="font-semibold text-slate-900">
                  {formatCampDate(camp.camp_date)} • {camp.start_time} – {camp.end_time}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Venue:</span>{' '}
                <span className="font-semibold text-slate-900">{camp.venue}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500">
              Doctors at the camp will scan this QR code to fetch your registration and previous medical history automatically.
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print QR Pass
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white font-semibold text-xs hover:bg-teal-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
            <div className="bg-teal-50/70 border border-teal-100 rounded-xl p-3 text-xs space-y-1 text-teal-900">
              <div className="font-semibold flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-teal-700" />
                {formatCampDate(camp.camp_date)} • <Clock className="w-3.5 h-3.5 text-teal-700" />{' '}
                {camp.start_time} – {camp.end_time}
              </div>
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  {camp.rural_area}: {camp.venue}
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.patient_name}
                  onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
                  placeholder="e.g. Mallikarjun Patil"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="110"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Village / Area *</label>
                <input
                  type="text"
                  required
                  value={form.village}
                  onChange={(e) => setForm({ ...form, village: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Service</label>
                <select
                  value={form.preferred_service}
                  onChange={(e) => setForm({ ...form, preferred_service: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">General Checkup</option>
                  {camp.services?.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group (Optional)</label>
                <input
                  type="text"
                  value={form.blood_group}
                  onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                  placeholder="e.g. B+, O+"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Allergies (Optional)</label>
                <input
                  type="text"
                  value={form.allergies}
                  onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                  placeholder="e.g. None / Penicillin"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Symptoms / Existing Conditions
                </label>
                <textarea
                  rows={2}
                  value={form.health_concern}
                  onChange={(e) => setForm({ ...form, health_concern: e.target.value })}
                  placeholder="e.g. Eye screening, BP & diabetes check, joint pain"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Confirming...' : 'Confirm & Generate QR'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
