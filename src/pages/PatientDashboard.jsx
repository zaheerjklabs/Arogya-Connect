import React, { useEffect, useState } from 'react';
import { Calendar, Clock, FileText, HeartPulse, MapPin, QrCode, Radio, User } from 'lucide-react';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import QrCodePass from '../components/QrCodePass.jsx';
import CampCard from '../components/CampCard.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCamp, setSelectedCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    village: '',
    blood_group: '',
    allergies: '',
    chronic_conditions: '',
  });
  const [savedMsg, setSavedMsg] = useState('');

  async function loadPatient() {
    try {
      const res = await apiFetch('/api/patient/dashboard');
      setData(res);
      setProfileForm({
        full_name: res.patient.full_name || '',
        phone: res.patient.phone || '',
        village: res.patient.village || '',
        blood_group: res.patient.blood_group || '',
        allergies: res.patient.allergies || '',
        chronic_conditions: res.patient.chronic_conditions || '',
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPatient();

    // Real-time live sync via Server-Sent Events
    const es = new EventSource('/api/events');
    es.addEventListener('update', () => {
      loadPatient();
    });
    return () => es.close();
  }, []);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavedMsg('');
    await apiFetch('/api/patient/profile', {
      method: 'PUT',
      body: JSON.stringify(profileForm),
    });
    setSavedMsg('Health profile saved & synced for doctor QR scans.');
    loadPatient();
  }

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  const { registrations, upcoming_camps } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-gradient-to-r from-blue-800 to-teal-800 rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
            <Radio className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
            Live Synced Patient Account • {data.patient.village || 'Kalaburagi Rural'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Welcome, {data.patient.full_name}</h1>
          <p className="text-xs sm:text-sm text-blue-100 mt-1">
            Any camp you register for updates automatically here with your unique scannable QR code & doctor visit history.
          </p>
        </div>
        <div className="bg-white/10 rounded-xl px-5 py-3 text-center border border-white/15 shrink-0">
          <div className="text-2xl font-extrabold">{registrations.length}</div>
          <div className="text-xs text-blue-100">Camp Visits & Passes</div>
        </div>
      </div>

      {/* Patient Medical Profile (shared with Doctor QR Scan) */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-rose-600" />
            My Medical Profile (Visible When Doctor Scans Your QR)
          </h2>
          {savedMsg && <span className="text-xs font-bold text-emerald-700">{savedMsg}</span>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <input value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} placeholder="Full Name" className="px-3 py-2 rounded-xl border border-slate-300" />
          <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="Mobile" className="px-3 py-2 rounded-xl border border-slate-300" />
          <input value={profileForm.village} onChange={(e) => setProfileForm({ ...profileForm, village: e.target.value })} placeholder="Village" className="px-3 py-2 rounded-xl border border-slate-300" />
          <input value={profileForm.blood_group} onChange={(e) => setProfileForm({ ...profileForm, blood_group: e.target.value })} placeholder="Blood Group (e.g. B+)" className="px-3 py-2 rounded-xl border border-slate-300" />
          <input value={profileForm.allergies} onChange={(e) => setProfileForm({ ...profileForm, allergies: e.target.value })} placeholder="Allergies" className="px-3 py-2 rounded-xl border border-slate-300" />
          <input value={profileForm.chronic_conditions} onChange={(e) => setProfileForm({ ...profileForm, chronic_conditions: e.target.value })} placeholder="Conditions (BP, Diabetes)" className="px-3 py-2 rounded-xl border border-slate-300" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
          Save Medical Profile
        </button>
      </form>

      {/* Patient's Registrations, Unique QR Passes & Doctor Consultation Notes */}
      <div className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <QrCode className="w-5 h-5 text-blue-700" />
          My Camp Registrations, QR Passes & Doctor History
        </h2>
        {registrations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No registrations linked to your account yet. Choose any upcoming camp below to register!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {registrations.map((r) => (
              <div key={r.registration_code} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 text-xs flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-blue-100 text-blue-800">
                      {r.attendance_status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                      {r.camp_status}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.camp_title}</h3>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-teal-600" /> {r.camp_date} •
                    <Clock className="w-3.5 h-3.5 text-teal-600" /> {r.start_time}
                  </div>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" /> {r.venue} ({r.rural_area})
                  </div>
                  {r.vitals && (
                    <div className="mt-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <strong>Vitals:</strong> {r.vitals}
                    </div>
                  )}
                  {r.doctor_notes && (
                    <div className="p-2 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 flex items-start gap-1.5">
                      <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span><strong>Doctor Notes:</strong> {r.doctor_notes}</span>
                    </div>
                  )}
                </div>
                <QrCodePass
                  code={r.registration_code}
                  payload={{
                    code: r.registration_code,
                    campId: r.camp_id,
                    patient: r.patient_name,
                    phone: r.phone,
                  }}
                  subtitle={r.rural_area}
                  size={112}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Camps */}
      <div className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">Upcoming Rural Camps Open for Registration</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {upcoming_camps.map((c) => (
            <CampCard key={c.id} camp={c} onSelectCamp={setSelectedCamp} onRegisterCamp={setRegisterCamp} />
          ))}
        </div>
      </div>

      <CampDetailModal camp={selectedCamp} onClose={() => setSelectedCamp(null)} onRegister={setRegisterCamp} />
      <RegisterModal camp={registerCamp} onClose={() => setRegisterCamp(null)} onSuccess={loadPatient} />
    </div>
  );
}
