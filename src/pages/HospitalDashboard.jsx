import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Building2,
  CalendarDays,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  History,
  Hospital,
  LayoutDashboard,
  MapPin,
  Plus,
  QrCode,
  Radio,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCampDate } from '../components/CampCard.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Hospital Dashboard', icon: LayoutDashboard },
  { id: 'scanner', label: 'Doctor QR Scanner', icon: QrCode },
  { id: 'camps', label: 'Add / Update Camps', icon: CalendarPlus },
  { id: 'calendar', label: 'My Camp Calendar', icon: CalendarDays },
  { id: 'registrations', label: 'Patient Registrations', icon: Users },
  { id: 'doctors', label: 'Doctors & Team', icon: Stethoscope },
  { id: 'reports', label: 'Camp Reports', icon: FileText },
  { id: 'profile', label: 'Hospital Profile', icon: Building2 },
  { id: 'notifications', label: 'Admin Notifications', icon: Bell },
];

const EMPTY_CAMP_FORM = {
  title: '',
  status: 'upcoming',
  camp_date: '2026-12-31',
  start_time: '09:00 AM',
  end_time: '02:00 PM',
  rural_area: 'Nandoor',
  venue: '',
  address_details: '',
  services: 'General Physician, BP & Sugar Check, Free Medicines',
  capacity: 150,
  patients_treated: 0,
  medicines_distributed: 0,
  coordinator_name: '',
  coordinator_phone: '',
  description: '',
  hospital_notes: '',
  registration_open: true,
};

export default function HospitalDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState('dashboard');

  // Add/Update Camp Modal
  const [campModalOpen, setCampModalOpen] = useState(false);
  const [editingCampId, setEditingCampId] = useState(null);
  const [campForm, setCampForm] = useState(EMPTY_CAMP_FORM);
  const [savingCamp, setSavingCamp] = useState(false);
  const [campErr, setCampErr] = useState('');

  // Doctor QR Scanner & Consultation
  const [scanInput, setScanInput] = useState('AC-1001');
  const [scanData, setScanData] = useState(null);
  const [scanErr, setScanErr] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [consultForm, setConsultForm] = useState({
    vitals: '',
    doctor_notes: '',
    blood_group: '',
    allergies: '',
    chronic_conditions: '',
    attendance_status: 'checked_in',
  });
  const [consultSaved, setConsultSaved] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [doctorForm, setDoctorForm] = useState({ full_name: '', specialty: '', qualification: 'MD', phone: '' });
  const [reportForm, setReportForm] = useState({
    camp_id: '', people_registered: 0, people_attended: 0, screenings_done: 0, referrals_count: 0, medicines_distributed: 0, summary: '',
  });
  const [profileForm, setProfileForm] = useState({ address: '', contact_phone: '', contact_email: '', description: '' });

  async function loadDashboard() {
    try {
      const res = await apiFetch('/api/hospital/dashboard');
      setData(res);
      setProfileForm({
        address: res.hospital.address || '',
        contact_phone: res.hospital.contact_phone || '',
        contact_email: res.hospital.contact_email || '',
        description: res.hospital.description || '',
      });
      if (!reportForm.camp_id && res.assigned_camps?.length) {
        setReportForm((p) => ({ ...p, camp_id: res.assigned_camps[0].id }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    const es = new EventSource('/api/events');
    es.addEventListener('update', () => {
      loadDashboard();
    });
    return () => {
      es.close();
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCameraScanner() {
    setScanErr('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanErr('Camera API unavailable in this browser. Enter or paste the QR code below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 100);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const raw = codes[0].rawValue;
              setScanInput(raw);
              stopCamera();
              runQrLookup(raw);
              return;
            }
          } catch {
            // Keep scanning
          }
          if (streamRef.current) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        setScanErr('Camera opened! Note: Live auto-decode requires BarcodeDetector (Chrome/Edge); enter AC-XXXX manually if needed.');
      }
    } catch (err) {
      setScanErr('Could not access camera: ' + err.message);
    }
  }

  async function runQrLookup(codeOverride) {
    const code = String(codeOverride ?? scanInput).trim();
    if (!code) return;
    setScanErr('');
    setConsultSaved('');
    setScanLoading(true);
    try {
      const res = await apiFetch(`/api/hospital/scan/${encodeURIComponent(code)}`);
      setScanData(res);
      const cur = res.current_registration;
      const prof = res.patient_profile;
      setConsultForm({
        vitals: cur.vitals || '',
        doctor_notes: cur.doctor_notes || '',
        blood_group: cur.blood_group || prof.blood_group || '',
        allergies: cur.allergies || prof.allergies || '',
        chronic_conditions: cur.chronic_conditions || prof.chronic_conditions || '',
        attendance_status: 'checked_in',
      });
    } catch (err) {
      setScanData(null);
      setScanErr(err.message);
    } finally {
      setScanLoading(false);
    }
  }

  async function handleSaveConsultation(e) {
    e.preventDefault();
    if (!scanData?.current_registration) return;
    setConsultSaved('');
    await apiFetch(`/api/hospital/registrations/${scanData.current_registration.id}/consultation`, {
      method: 'PATCH',
      body: JSON.stringify(consultForm),
    });
    setConsultSaved('Consultation notes & vitals saved and synced to patient account.');
    await runQrLookup(scanData.current_registration.registration_code);
    await loadDashboard();
  }

  function openNewCampModal() {
    setEditingCampId(null);
    setCampForm({
      ...EMPTY_CAMP_FORM,
      coordinator_name: user?.full_name || '',
      coordinator_phone: data?.hospital?.contact_phone || '',
      rural_area: data?.villages?.[0] || 'Nandoor',
    });
    setCampErr('');
    setCampModalOpen(true);
  }

  function openEditCampModal(c) {
    setEditingCampId(c.id);
    setCampForm({
      title: c.title,
      status: c.status,
      camp_date: c.camp_date,
      start_time: c.start_time,
      end_time: c.end_time,
      rural_area: c.rural_area,
      venue: c.venue,
      address_details: c.address_details,
      services: (c.services || []).join(', '),
      capacity: c.capacity,
      patients_treated: c.patients_treated || 0,
      medicines_distributed: c.medicines_distributed || 0,
      coordinator_name: c.coordinator_name,
      coordinator_phone: c.coordinator_phone,
      description: c.description,
      hospital_notes: c.hospital_notes || '',
      registration_open: c.registration_open,
    });
    setCampErr('');
    setCampModalOpen(true);
  }

  async function handleSaveCamp(e) {
    e.preventDefault();
    setCampErr('');
    setSavingCamp(true);
    try {
      const payload = {
        ...campForm,
        capacity: Number(campForm.capacity),
        patients_treated: Number(campForm.patients_treated),
        medicines_distributed: Number(campForm.medicines_distributed),
      };
      if (editingCampId) {
        await apiFetch(`/api/hospital/camps/${editingCampId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/hospital/camps', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setCampModalOpen(false);
      await loadDashboard();
    } catch (err) {
      setCampErr(err.message);
    } finally {
      setSavingCamp(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  const { hospital, assigned_camps, registrations, doctors, reports, notifications, villages = [] } = data;
  const isOfficial = hospital.tier === 'official_partner';
  const upcomingAssigned = assigned_camps.filter((c) => c.status === 'upcoming');
  const completedAssigned = assigned_camps.filter((c) => c.status === 'completed');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hospital Sidebar */}
        <aside className="lg:col-span-3 bg-teal-950 text-white rounded-2xl p-4 space-y-4 lg:sticky lg:top-20">
          <div className="px-2 pt-1 pb-3 border-b border-teal-900">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-amber-300">
              {isOfficial ? <Award className="w-3.5 h-3.5" /> : <Hospital className="w-3.5 h-3.5" />}
              {hospital.badge_label}
            </div>
            <div className="font-extrabold text-base mt-1.5">{hospital.name}</div>
            <div className="text-xs text-teal-300 truncate flex items-center gap-1 mt-0.5">
              <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
              Live Realtime Sync Active
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  section === id ? 'bg-teal-600 text-white' : 'text-teal-100/80 hover:bg-teal-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            ))}
          </nav>

          <button
            onClick={openNewCampModal}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Health Camp
          </button>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. Dashboard Overview */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-2xl font-extrabold text-blue-700">{upcomingAssigned.length}</div>
                  <div className="text-xs font-medium text-slate-500">Assigned Upcoming</div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-2xl font-extrabold text-emerald-700">{completedAssigned.length}</div>
                  <div className="text-xs font-medium text-slate-500">Completed Camps</div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-2xl font-extrabold text-teal-700">{registrations.length}</div>
                  <div className="text-xs font-medium text-slate-500">Patient Registrations</div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-2xl font-extrabold text-slate-900">{doctors.length}</div>
                  <div className="text-xs font-medium text-slate-500">Camp Doctors</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => setSection('scanner')}
                  className="text-left bg-gradient-to-br from-teal-700 to-blue-800 text-white rounded-2xl p-5 space-y-1.5 hover:shadow-md transition-shadow cursor-pointer"
                >
                  <div className="flex items-center gap-2 font-extrabold text-base">
                    <QrCode className="w-5 h-5 text-amber-300" />
                    Open Doctor QR Scanner
                  </div>
                  <p className="text-xs text-teal-100">
                    Scan any patient's QR pass (`AC-XXXX`) to pull their profile, blood group, allergies & all previous camp visit notes.
                  </p>
                </button>

                <button
                  onClick={openNewCampModal}
                  className="text-left bg-slate-900 text-white rounded-2xl p-5 space-y-1.5 hover:shadow-md transition-shadow cursor-pointer"
                >
                  <div className="flex items-center gap-2 font-extrabold text-base">
                    <CalendarPlus className="w-5 h-5 text-amber-400" />
                    Add New or Update Camp Details
                  </div>
                  <p className="text-xs text-slate-300">
                    Publish a new rural health camp or update schedule, venue, services, and completion stats directly.
                  </p>
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-extrabold text-slate-900">Upcoming Camps Assigned to {hospital.name}</h3>
                {upcomingAssigned.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-teal-700">{formatCampDate(c.camp_date)} • {c.start_time} – {c.end_time} • {c.rural_area}</div>
                      <div className="font-bold text-slate-900">{c.title}</div>
                      <div className="text-xs text-slate-500">{c.venue}</div>
                    </div>
                    <button
                      onClick={() => openEditCampModal(c)}
                      className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Update Details
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Doctor QR Scanner & Previous Patient Details */}
          {section === 'scanner' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <QrCode className="w-5 h-5 text-teal-700" />
                      Doctor QR Scanner & Patient History Fetch
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Scan a patient's QR code with your camera or enter their reference ID (e.g. <span className="font-mono font-bold">AC-1001</span>) to fetch current & previous camp medical details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (cameraActive ? stopCamera() : startCameraScanner())}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      cameraActive ? 'bg-red-600 text-white' : 'bg-slate-900 text-white'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    {cameraActive ? 'Stop Camera' : 'Scan with Camera'}
                  </button>
                </div>

                {cameraActive && (
                  <div className="rounded-xl overflow-hidden bg-black max-w-sm mx-auto border border-slate-300">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-56 object-cover" />
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runQrLookup();
                  }}
                  className="flex flex-col sm:flex-row gap-3"
                >
                  <input
                    required
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder='Enter AC-1001 or paste scanned QR JSON...'
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    disabled={scanLoading}
                    className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer"
                  >
                    {scanLoading ? 'Fetching...' : 'Fetch Patient & History'}
                  </button>
                </form>

                {scanErr && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">{scanErr}</div>}
              </div>

              {scanData && (
                <div className="space-y-5">
                  {/* Patient Profile + Current Camp Visit */}
                  <div className="bg-white rounded-2xl border border-teal-200 p-6 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-teal-100 text-teal-900">
                          {scanData.current_registration.registration_code}
                        </span>
                        <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                          {scanData.current_registration.patient_name}{' '}
                          <span className="text-sm font-medium text-slate-500">
                            ({scanData.current_registration.age}y • {scanData.current_registration.gender})
                          </span>
                        </h3>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Phone: <strong>{scanData.current_registration.phone}</strong> • Village:{' '}
                          <strong>{scanData.current_registration.village}</strong>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                        {scanData.current_registration.camp_title} ({scanData.current_registration.camp_date})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                        <div className="font-bold text-rose-800 uppercase text-[10px]">Blood Group</div>
                        <div className="font-extrabold text-slate-900 text-sm mt-0.5">
                          {scanData.patient_profile.blood_group || 'Not specified'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                        <div className="font-bold text-amber-800 uppercase text-[10px]">Known Allergies</div>
                        <div className="font-bold text-slate-900 mt-0.5">
                          {scanData.patient_profile.allergies || 'None reported'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                        <div className="font-bold text-blue-800 uppercase text-[10px]">Chronic Conditions</div>
                        <div className="font-bold text-slate-900 mt-0.5">
                          {scanData.patient_profile.chronic_conditions || 'None reported'}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <strong>Current Camp Concern:</strong>{' '}
                      {scanData.current_registration.preferred_service || 'General'} —{' '}
                      {scanData.current_registration.health_concern || 'Routine checkup'}
                    </div>

                    {/* Doctor Consultation Entry */}
                    <form onSubmit={handleSaveConsultation} className="pt-3 border-t border-slate-200 space-y-3">
                      <h4 className="text-sm font-extrabold text-slate-900">Record Doctor Consultation & Check-In</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <input
                          value={consultForm.blood_group}
                          onChange={(e) => setConsultForm({ ...consultForm, blood_group: e.target.value })}
                          placeholder="Blood Group (e.g. B+)"
                          className="px-3 py-2 rounded-xl border border-slate-300"
                        />
                        <input
                          value={consultForm.allergies}
                          onChange={(e) => setConsultForm({ ...consultForm, allergies: e.target.value })}
                          placeholder="Allergies"
                          className="px-3 py-2 rounded-xl border border-slate-300"
                        />
                        <input
                          value={consultForm.chronic_conditions}
                          onChange={(e) => setConsultForm({ ...consultForm, chronic_conditions: e.target.value })}
                          placeholder="Chronic Conditions"
                          className="px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <input
                        value={consultForm.vitals}
                        onChange={(e) => setConsultForm({ ...consultForm, vitals: e.target.value })}
                        placeholder="Today's Vitals (e.g. BP: 130/80 mmHg | Sugar: 112 mg/dL | SpO2: 98%)"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={consultForm.doctor_notes}
                        onChange={(e) => setConsultForm({ ...consultForm, doctor_notes: e.target.value })}
                        placeholder="Doctor diagnosis, prescription & follow-up instructions..."
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {consultSaved && <span className="text-xs font-bold text-emerald-700">{consultSaved}</span>}
                        <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer ml-auto">
                          Save Consultation & Mark Checked-In
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Previous Camp Visits & History */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                    <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <History className="w-5 h-5 text-teal-700" />
                      Previous Camp Visits & Clinical History ({scanData.previous_visits.length})
                    </h4>
                    {scanData.previous_visits.length === 0 ? (
                      <p className="text-xs text-slate-500">First recorded camp visit for this patient.</p>
                    ) : (
                      <div className="space-y-3">
                        {scanData.previous_visits.map((pv) => (
                          <div key={pv.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">
                                {pv.camp_title} ({pv.camp_date})
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-mono font-bold">
                                {pv.registration_code} • {pv.lead_hospital_name}
                              </span>
                            </div>
                            <div className="text-slate-600">
                              Area: {pv.rural_area} • Service: {pv.preferred_service || 'General'} • Concern: {pv.health_concern}
                            </div>
                            {pv.vitals && <div className="font-semibold text-emerald-800">Vitals: {pv.vitals}</div>}
                            {pv.doctor_notes && (
                              <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-800">
                                <strong>Previous Doctor Notes:</strong> {pv.doctor_notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Add New & Update Camps */}
          {section === 'camps' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold text-slate-900">Assigned Health Camps ({assigned_camps.length})</h2>
                  <p className="text-xs text-slate-500">Add a new rural health camp or update details of any camp your hospital conducts.</p>
                </div>
                <button
                  onClick={openNewCampModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add New Camp
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {assigned_camps.map((c) => (
                  <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-teal-50 text-teal-800">{c.rural_area}</span>
                        <span className="font-bold uppercase text-slate-500">{c.status}</span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{c.title}</h3>
                      <div className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-teal-600" /> {formatCampDate(c.camp_date)} • {c.start_time} – {c.end_time}
                      </div>
                      <div className="text-xs text-slate-600 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" /> {c.venue}
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {c.services?.map((s) => <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-[11px] text-slate-700">{s}</span>)}
                      </div>
                    </div>
                    <button
                      onClick={() => openEditCampModal(c)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Update Camp Details
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Hospital Camp Calendar */}
          {section === 'calendar' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-extrabold text-slate-900">{hospital.name} Camp Schedule</h2>
              <div className="space-y-3">
                {assigned_camps.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-center min-w-[115px]">
                        <div className="text-xs font-bold text-teal-800">{formatCampDate(c.camp_date)}</div>
                        <div className="text-[11px] text-slate-600">{c.start_time}</div>
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{c.title}</div>
                        <div className="text-xs text-slate-500">{c.rural_area} • {c.venue}</div>
                      </div>
                    </div>
                    <button onClick={() => openEditCampModal(c)} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold cursor-pointer">
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Patient Registrations */}
          {section === 'registrations' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 font-extrabold text-slate-900 flex items-center justify-between">
                <span>Registered Patients ({registrations.length})</span>
                <button onClick={() => setSection('scanner')} className="text-xs font-bold text-teal-700 underline cursor-pointer">
                  Open Doctor QR Scanner →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">QR Code</th>
                      <th className="px-3 py-3">Patient</th>
                      <th className="px-3 py-3">Village</th>
                      <th className="px-3 py-3">Camp</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Scan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registrations.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">{r.registration_code}</td>
                        <td className="px-3 py-3">
                          <div className="font-semibold">{r.patient_name}</div>
                          <div className="text-xs text-slate-500">{r.age}y • {r.gender} • {r.phone}</div>
                        </td>
                        <td className="px-3 py-3 text-xs">{r.village}</td>
                        <td className="px-3 py-3 text-xs">{r.camp_title} ({r.camp_date})</td>
                        <td className="px-3 py-3">
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100">{r.attendance_status}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setScanInput(r.registration_code);
                              setSection('scanner');
                              runQrLookup(r.registration_code);
                            }}
                            className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-bold cursor-pointer"
                          >
                            View History
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. Doctors & Team */}
          {section === 'doctors' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/hospital/doctors', { method: 'POST', body: JSON.stringify(doctorForm) });
                  setDoctorForm({ full_name: '', specialty: '', qualification: 'MD', phone: '' });
                  loadDashboard();
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <input required placeholder="Doctor Name" value={doctorForm.full_name} onChange={(e) => setDoctorForm({ ...doctorForm, full_name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <input required placeholder="Specialty" value={doctorForm.specialty} onChange={(e) => setDoctorForm({ ...doctorForm, specialty: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <input placeholder="Qualification" value={doctorForm.qualification} onChange={(e) => setDoctorForm({ ...doctorForm, qualification: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <input placeholder="Phone" value={doctorForm.phone} onChange={(e) => setDoctorForm({ ...doctorForm, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <button type="submit" className="py-2 px-4 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">+ Add Doctor</button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {doctors.map((d) => (
                  <div key={d.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{d.full_name}</div>
                      <div className="text-teal-700 font-semibold">{d.specialty} • {d.qualification} • {d.phone}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/hospital/doctors/${d.id}`, { method: 'DELETE' });
                        loadDashboard();
                      }}
                      className="text-red-600 p-1.5 rounded-lg hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. Camp Reports */}
          {section === 'reports' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/hospital/reports', { method: 'POST', body: JSON.stringify(reportForm) });
                  setReportForm({ ...reportForm, summary: '', people_attended: 0, screenings_done: 0, referrals_count: 0, medicines_distributed: 0 });
                  loadDashboard();
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <h3 className="font-bold text-slate-900">Submit Camp Impact Report</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={reportForm.camp_id} onChange={(e) => setReportForm({ ...reportForm, camp_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white sm:col-span-3">
                    {assigned_camps.map((c) => <option key={c.id} value={c.id}>{c.camp_date} — {c.title}</option>)}
                  </select>
                  <input type="number" placeholder="Attended" value={reportForm.people_attended} onChange={(e) => setReportForm({ ...reportForm, people_attended: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <input type="number" placeholder="Screenings Done" value={reportForm.screenings_done} onChange={(e) => setReportForm({ ...reportForm, screenings_done: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <input type="number" placeholder="Medicine Kits" value={reportForm.medicines_distributed} onChange={(e) => setReportForm({ ...reportForm, medicines_distributed: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <textarea required rows={2} placeholder="Post-camp summary & referrals..." value={reportForm.summary} onChange={(e) => setReportForm({ ...reportForm, summary: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <button type="submit" className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">Submit Report for Admin Approval</button>
              </form>

              <div className="space-y-3">
                {reports.map((r) => (
                  <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 text-xs">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{r.camp_title}</span>
                      <span className={r.approved_for_public ? 'text-emerald-700' : 'text-amber-700'}>
                        {r.approved_for_public ? 'Approved Publicly' : 'Pending Admin Approval'}
                      </span>
                    </div>
                    <p className="text-slate-600">{r.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. Hospital Profile */}
          {section === 'profile' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/hospital/profile', { method: 'PUT', body: JSON.stringify(profileForm) });
                loadDashboard();
              }}
              className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
            >
              <h2 className="text-lg font-extrabold text-slate-900">{hospital.name} Profile</h2>
              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">Address</label>
                  <input value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Phone</label>
                    <input value={profileForm.contact_phone} onChange={(e) => setProfileForm({ ...profileForm, contact_phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Email</label>
                    <input value={profileForm.contact_email} onChange={(e) => setProfileForm({ ...profileForm, contact_email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">About Hospital</label>
                  <textarea rows={3} value={profileForm.description} onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">Save Hospital Profile</button>
            </form>
          )}

          {/* 9. Notifications */}
          {section === 'notifications' && (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div key={n.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="font-bold text-slate-900 text-sm">{n.title}</div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  <div className="text-[11px] text-slate-400 mt-2">From {n.created_by} • {n.channel}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Update Camp Details Modal */}
      {campModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCampId ? 'Update Health Camp Details' : `Add New Health Camp (${hospital.name})`}
              </h3>
              <button onClick={() => setCampModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCamp} className="p-6 space-y-4">
              {campErr && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 font-medium">{campErr}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Camp Title *</label>
                  <input required value={campForm.title} onChange={(e) => setCampForm({ ...campForm, title: e.target.value })} placeholder="e.g. Kotnoor Special Eye & Diabetes Camp" className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status *</label>
                  <select value={campForm.status} onChange={(e) => setCampForm({ ...campForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled / Postponed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Rural Area *</label>
                  <select value={campForm.rural_area} onChange={(e) => setCampForm({ ...campForm, rural_area: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    {villages.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Camp Date *</label>
                  <input type="date" required value={campForm.camp_date} onChange={(e) => setCampForm({ ...campForm, camp_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Start *</label>
                    <input required value={campForm.start_time} onChange={(e) => setCampForm({ ...campForm, start_time: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">End *</label>
                    <input required value={campForm.end_time} onChange={(e) => setCampForm({ ...campForm, end_time: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Venue *</label>
                  <input required value={campForm.venue} onChange={(e) => setCampForm({ ...campForm, venue: e.target.value })} placeholder="e.g. Kotnoor Govt School Grounds" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Address / Landmark</label>
                  <input value={campForm.address_details} onChange={(e) => setCampForm({ ...campForm, address_details: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Capacity</label>
                  <input type="number" value={campForm.capacity} onChange={(e) => setCampForm({ ...campForm, capacity: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Coordinator Phone</label>
                  <input value={campForm.coordinator_phone} onChange={(e) => setCampForm({ ...campForm, coordinator_phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                {campForm.status === 'completed' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Patients Treated</label>
                      <input type="number" value={campForm.patients_treated} onChange={(e) => setCampForm({ ...campForm, patients_treated: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Medicine Kits</label>
                      <input type="number" value={campForm.medicines_distributed} onChange={(e) => setCampForm({ ...campForm, medicines_distributed: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                    </div>
                  </>
                )}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Services (comma-separated)</label>
                  <input value={campForm.services} onChange={(e) => setCampForm({ ...campForm, services: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <textarea rows={2} value={campForm.description} onChange={(e) => setCampForm({ ...campForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Hospital Team Readiness Notes</label>
                  <textarea rows={2} value={campForm.hospital_notes} onChange={(e) => setCampForm({ ...campForm, hospital_notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCampModalOpen(false)} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingCamp} className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-teal-700 hover:bg-teal-800 cursor-pointer">
                  {savingCamp ? 'Saving...' : editingCampId ? 'Update Camp Details' : 'Publish New Camp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
