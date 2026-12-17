import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Hospital,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCampDate } from '../components/CampCard.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard & Analytics', icon: LayoutDashboard },
  { id: 'camps', label: 'Manage Camps', icon: CalendarPlus },
  { id: 'calendar', label: 'Admin Camp Calendar', icon: CalendarDays },
  { id: 'hospitals', label: 'Hospital Management', icon: Hospital },
  { id: 'registrations', label: 'Registrations', icon: Users },
  { id: 'villages', label: 'Village Management', icon: MapPin },
  { id: 'doctors', label: 'Doctors & Staff', icon: Stethoscope },
  { id: 'reports', label: 'Camp Reports', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'content', label: 'Content & Enquiries', icon: MessageSquare },
];

const EMPTY_CAMP = {
  title: '',
  status: 'upcoming',
  camp_date: '2026-12-29',
  start_time: '09:00 AM',
  end_time: '02:30 PM',
  rural_area: 'Nandoor',
  venue: '',
  address_details: '',
  lead_hospital_id: '',
  partner_hospital_ids: [],
  services: 'General Medicine, Blood Sugar & BP Check, Free Medicines',
  capacity: 180,
  patients_treated: 0,
  medicines_distributed: 0,
  coordinator_name: 'Dr. Anand Kulkarni',
  coordinator_phone: '+91 98451 11204',
  description: '',
  hospital_notes: '',
  registration_open: true,
  repeat_count: 1,
  repeat_interval_days: 7,
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState('dashboard');

  const [regCampFilter, setRegCampFilter] = useState('all');
  const [regSearch, setRegSearch] = useState('');

  const [campModalOpen, setCampModalOpen] = useState(false);
  const [editingCampId, setEditingCampId] = useState(null);
  const [campForm, setCampForm] = useState(EMPTY_CAMP);
  const [savingCamp, setSavingCamp] = useState(false);
  const [formError, setFormError] = useState('');

  const [hospitalModalOpen, setHospitalModalOpen] = useState(false);
  const [hospitalForm, setHospitalForm] = useState({
    name: '', tier: 'partner', specialties: 'General Medicine, Pediatrics',
    address: '', contact_phone: '', contact_email: '', description: '', login_email: '', login_password: '',
  });

  const [villageForm, setVillageForm] = useState({
    name: '', taluk: 'Kalaburagi', cluster_type: 'Rural Village', population_estimate: 6000, underserved: false, notes: '',
  });
  const [doctorForm, setDoctorForm] = useState({
    hospital_id: '', full_name: '', specialty: '', qualification: 'MD', phone: '',
  });
  const [notifForm, setNotifForm] = useState({
    title: '', message: '', target_audience: 'all', channel: 'sms_whatsapp',
  });
  const [bannerText, setBannerText] = useState('');
  const [savedBannerMsg, setSavedBannerMsg] = useState('');

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/overview');
      setData(res);
      setBannerText(res.settings?.announcement_banner || '');
      if (!doctorForm.hospital_id && res.hospitals?.length) {
        setDoctorForm((prev) => ({ ...prev, hospital_id: res.hospitals[0].id }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  function openNewCampModal() {
    const defaultLead = data?.hospitals?.[0]?.id || 1;
    setEditingCampId(null);
    setCampForm({
      ...EMPTY_CAMP,
      lead_hospital_id: defaultLead,
      partner_hospital_ids: [defaultLead],
    });
    setFormError('');
    setCampModalOpen(true);
  }

  function openEditCampModal(camp) {
    setEditingCampId(camp.id);
    setCampForm({
      title: camp.title,
      status: camp.status,
      camp_date: camp.camp_date,
      start_time: camp.start_time,
      end_time: camp.end_time,
      rural_area: camp.rural_area,
      venue: camp.venue,
      address_details: camp.address_details,
      lead_hospital_id: camp.lead_hospital_id,
      partner_hospital_ids: camp.partner_hospital_ids || [],
      services: (camp.services || []).join(', '),
      capacity: camp.capacity,
      patients_treated: camp.patients_treated || 0,
      medicines_distributed: camp.medicines_distributed || 0,
      coordinator_name: camp.coordinator_name,
      coordinator_phone: camp.coordinator_phone,
      description: camp.description,
      hospital_notes: camp.hospital_notes || '',
      registration_open: camp.registration_open,
      repeat_count: 1,
      repeat_interval_days: 7,
    });
    setFormError('');
    setCampModalOpen(true);
  }

  async function handleSaveCamp(e) {
    e.preventDefault();
    setFormError('');
    setSavingCamp(true);
    try {
      const payload = {
        ...campForm,
        lead_hospital_id: Number(campForm.lead_hospital_id),
        capacity: Number(campForm.capacity),
        patients_treated: Number(campForm.patients_treated),
        medicines_distributed: Number(campForm.medicines_distributed),
      };
      if (editingCampId) {
        await apiFetch(`/api/admin/camps/${editingCampId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/admin/camps', { method: 'POST', body: JSON.stringify(payload) });
      }
      setCampModalOpen(false);
      await loadOverview();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingCamp(false);
    }
  }

  async function quickRescheduleCamp(campId, newDate, newStatus) {
    await apiFetch(`/api/admin/camps/${campId}`, {
      method: 'PUT',
      body: JSON.stringify({ camp_date: newDate, status: newStatus }),
    });
    await loadOverview();
  }

  async function handleDeleteCamp(campId) {
    if (!window.confirm('Delete this health camp and its registrations?')) return;
    await apiFetch(`/api/admin/camps/${campId}`, { method: 'DELETE' });
    await loadOverview();
  }

  async function updateRegistrationStatus(regId, attendance_status) {
    await apiFetch(`/api/admin/registrations/${regId}`, {
      method: 'PATCH',
      body: JSON.stringify({ attendance_status }),
    });
    await loadOverview();
  }

  function exportRegistrationsCsv(rows) {
    const headers = ['Code', 'Patient', 'Phone', 'Age', 'Gender', 'Village', 'Camp', 'Date', 'Status'];
    const csvRows = rows.map((r) => [
      r.registration_code,
      `"${r.patient_name}"`,
      r.phone,
      r.age,
      r.gender,
      `"${r.village}"`,
      `"${r.camp_title}"`,
      r.camp_date,
      r.attendance_status,
    ]);
    const csv = [headers.join(','), ...csvRows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arogyaconnect-registrations.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  const { stats, camps, registrations, hospitals, villages, doctors, reports, notifications, enquiries } = data;
  const filteredRegs = registrations.filter((r) => {
    if (regCampFilter !== 'all' && String(r.camp_id) !== String(regCampFilter)) return false;
    if (regSearch.trim()) {
      const q = regSearch.trim().toLowerCase();
      return (
        r.patient_name.toLowerCase().includes(q) ||
        r.registration_code.toLowerCase().includes(q) ||
        r.phone.includes(q) ||
        r.village.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Super Admin Sidebar */}
        <aside className="lg:col-span-3 bg-slate-900 text-white rounded-2xl p-4 space-y-4 lg:sticky lg:top-20">
          <div className="px-2 pt-1 pb-3 border-b border-slate-800">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-400">
              <ShieldCheck className="w-4 h-4" />
              Super Admin Portal
            </div>
            <div className="font-bold text-base mt-1">{user?.full_name}</div>
            <div className="text-xs text-slate-400 truncate">{user?.email}</div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  section === id
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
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
            <CalendarPlus className="w-4 h-4" />
            Schedule New Camp
          </button>
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. Dashboard & Analytics */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Camps', value: stats.total_camps, color: 'text-slate-900' },
                  { label: 'Upcoming Camps', value: stats.upcoming_camps, color: 'text-blue-700' },
                  { label: 'Registrations', value: stats.total_registrations, color: 'text-teal-700' },
                  { label: 'People Served', value: stats.total_patients_treated, color: 'text-emerald-700' },
                  { label: 'Partner Hospitals', value: stats.partner_hospitals, color: 'text-amber-700' },
                  { label: 'Villages Covered', value: stats.villages_covered, color: 'text-indigo-700' },
                  { label: 'Completed Camps', value: stats.completed_camps, color: 'text-emerald-800' },
                  { label: 'Postponed', value: stats.cancelled_camps, color: 'text-red-700' },
                ].map((k) => (
                  <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className={`text-2xl font-extrabold ${k.color}`}>{k.value}</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">{k.label}</div>
                  </div>
                ))}
              </div>

              {/* Analytics by Village */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-teal-700" />
                  Rural Coverage & Camp Analytics by Area
                </h3>
                <div className="space-y-3">
                  {villages.map((v) => {
                    const areaCamps = camps.filter((c) => c.rural_area.toLowerCase() === v.name.toLowerCase());
                    const pct = Math.min(100, Math.round((areaCamps.length / Math.max(1, camps.length)) * 250));
                    return (
                      <div key={v.id} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-800">{v.name} ({v.taluk})</span>
                          <span className="text-teal-700">{areaCamps.length} camps</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. Manage Camps */}
          {section === 'camps' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-extrabold text-slate-900">Manage Rural Health Camps ({camps.length})</h2>
                <button
                  onClick={openNewCampModal}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> New / Recurring Camp
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Camp & Venue</th>
                      <th className="px-3 py-3">Area</th>
                      <th className="px-3 py-3">Date & Time</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {camps.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{c.title}</div>
                          <div className="text-xs text-slate-500">{c.venue}</div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-teal-800">{c.rural_area}</td>
                        <td className="px-3 py-3 text-xs whitespace-nowrap">
                          <div className="font-semibold">{formatCampDate(c.camp_date)}</div>
                          <div className="text-slate-500">{c.start_time} – {c.end_time}</div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              c.status === 'upcoming'
                                ? 'bg-blue-100 text-blue-800'
                                : c.status === 'completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            onClick={() => openEditCampModal(c)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 inline mr-1" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteCamp(c.id)}
                            className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. Admin Camp Calendar (Quick Date & Status Editor) */}
          {section === 'calendar' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Admin Camp Schedule & Date Rescheduler</h2>
                  <p className="text-xs text-slate-500">Directly adjust scheduled camp dates or change status (Upcoming / Completed / Cancelled).</p>
                </div>
              </div>
              <div className="space-y-3">
                {camps.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50">
                    <div>
                      <div className="text-xs font-bold text-teal-700">{c.rural_area} • {c.start_time} – {c.end_time}</div>
                      <div className="font-bold text-slate-900 text-sm">{c.title}</div>
                      <div className="text-xs text-slate-500">{c.venue}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        defaultValue={c.camp_date}
                        onChange={(e) => quickRescheduleCamp(c.id, e.target.value, c.status)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <select
                        value={c.status}
                        onChange={(e) => quickRescheduleCamp(c.id, c.camp_date, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled / Postponed</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Hospital Management */}
          {section === 'hospitals' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200">
                <h2 className="font-extrabold text-slate-900">Partner Hospital Management</h2>
                <button
                  onClick={() => setHospitalModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Hospital
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hospitals.map((h) => (
                  <div key={h.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900">{h.name}</h3>
                        <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${h.tier === 'official_partner' ? 'bg-amber-500 text-white' : 'bg-teal-100 text-teal-800'}`}>
                          {h.badge_label}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${h.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                        {h.active ? 'Approved' : 'Suspended'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{h.description}</p>
                    <div className="flex gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={async () => {
                          await apiFetch(`/api/admin/hospitals/${h.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ active: !h.active }),
                          });
                          loadOverview();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {h.active ? 'Suspend' : 'Approve'}
                      </button>
                      <button
                        onClick={async () => {
                          await apiFetch(`/api/admin/hospitals/${h.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ tier: h.tier === 'official_partner' ? 'partner' : 'official_partner' }),
                          });
                          loadOverview();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer"
                      >
                        Toggle Official Partner
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Registration Management */}
          {section === 'registrations' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2 flex-1">
                  <input
                    type="text"
                    value={regSearch}
                    onChange={(e) => setRegSearch(e.target.value)}
                    placeholder="Search code, name, phone, village..."
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm min-w-[200px]"
                  />
                  <select
                    value={regCampFilter}
                    onChange={(e) => setRegCampFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                  >
                    <option value="all">All Camps ({registrations.length})</option>
                    {camps.map((c) => (
                      <option key={c.id} value={c.id}>{c.camp_date} — {c.title}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => exportRegistrationsCsv(filteredRegs)}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Code</th>
                        <th className="px-3 py-3">Patient</th>
                        <th className="px-3 py-3">Village</th>
                        <th className="px-3 py-3">Camp</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRegs.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">{r.registration_code}</td>
                          <td className="px-3 py-3">
                            <div className="font-semibold text-slate-900">{r.patient_name}</div>
                            <div className="text-xs text-slate-500">{r.age}y • {r.gender} • {r.phone}</div>
                          </td>
                          <td className="px-3 py-3 text-xs">{r.village}</td>
                          <td className="px-3 py-3 text-xs">
                            <div className="font-semibold">{r.camp_title}</div>
                            <div className="text-slate-500">{r.camp_date}</div>
                          </td>
                          <td className="px-3 py-3">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800">{r.attendance_status}</span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                            <button onClick={() => updateRegistrationStatus(r.id, 'checked_in')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer">Check In</button>
                            <button onClick={() => updateRegistrationStatus(r.id, 'absent')} className="px-2 py-1 rounded bg-amber-50 text-amber-800 text-xs font-semibold cursor-pointer">Absent</button>
                            <button onClick={() => updateRegistrationStatus(r.id, 'cancelled')} className="px-2 py-1 rounded bg-red-50 text-red-700 text-xs font-semibold cursor-pointer">Cancel</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. Village Management */}
          {section === 'villages' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/villages', { method: 'POST', body: JSON.stringify(villageForm) });
                  setVillageForm({ name: '', taluk: 'Kalaburagi', cluster_type: 'Rural Village', population_estimate: 6000, underserved: false, notes: '' });
                  loadOverview();
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1">Village / Area Name *</label>
                  <input required value={villageForm.name} onChange={(e) => setVillageForm({ ...villageForm, name: e.target.value })} placeholder="e.g. Chincoli Rural" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Taluk</label>
                  <input value={villageForm.taluk} onChange={(e) => setVillageForm({ ...villageForm, taluk: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Notes</label>
                  <input value={villageForm.notes} onChange={(e) => setVillageForm({ ...villageForm, notes: e.target.value })} placeholder="PHC / Landmark" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                </div>
                <button type="submit" className="py-2 px-4 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">
                  + Add Village
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {villages.map((v) => (
                  <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{v.name}</div>
                      <div className="text-xs text-slate-500">{v.taluk} • {v.cluster_type}</div>
                      <div className="text-xs text-slate-600 mt-1">{v.notes}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/admin/villages/${v.id}`, { method: 'DELETE' });
                        loadOverview();
                      }}
                      className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. Doctors & Staff */}
          {section === 'doctors' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/doctors', { method: 'POST', body: JSON.stringify(doctorForm) });
                  setDoctorForm({ ...doctorForm, full_name: '', specialty: '', phone: '' });
                  loadOverview();
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <select value={doctorForm.hospital_id} onChange={(e) => setDoctorForm({ ...doctorForm, hospital_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
                  {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
                <input required value={doctorForm.full_name} onChange={(e) => setDoctorForm({ ...doctorForm, full_name: e.target.value })} placeholder="Doctor Name" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <input required value={doctorForm.specialty} onChange={(e) => setDoctorForm({ ...doctorForm, specialty: e.target.value })} placeholder="Specialty" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <input value={doctorForm.qualification} onChange={(e) => setDoctorForm({ ...doctorForm, qualification: e.target.value })} placeholder="MD / MS" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <button type="submit" className="py-2 px-4 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">+ Assign Doctor</button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {doctors.map((d) => (
                  <div key={d.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">{d.full_name}</span>{' '}
                      <span className="text-teal-700 font-semibold">({d.specialty})</span>
                      <div className="text-slate-500">{d.hospital_name} • {d.qualification} • {d.phone}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/admin/doctors/${d.id}`, { method: 'DELETE' });
                        loadOverview();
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

          {/* 8. Camp Reports */}
          {section === 'reports' && (
            <div className="space-y-4">
              {reports.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-teal-700">{r.hospital_name} • {r.camp_date} ({r.rural_area})</div>
                    <div className="font-bold text-slate-900">{r.camp_title}</div>
                    <p className="text-xs text-slate-600">{r.summary}</p>
                    <div className="text-xs text-slate-500">Attended: {r.people_attended} • Screenings: {r.screenings_done} • Referrals: {r.referrals_count} • Meds: {r.medicines_distributed}</div>
                  </div>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/admin/reports/${r.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ approved_for_public: !r.approved_for_public }),
                      });
                      loadOverview();
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
                      r.approved_for_public ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {r.approved_for_public ? 'Published Publicly' : 'Approve for Public'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 9. Notifications */}
          {section === 'notifications' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/notifications', { method: 'POST', body: JSON.stringify(notifForm) });
                  setNotifForm({ title: '', message: '', target_audience: 'all', channel: 'sms_whatsapp' });
                  loadOverview();
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <h3 className="font-bold text-slate-900">Send Camp Announcement / SMS-WhatsApp Reminder</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input required value={notifForm.title} onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })} placeholder="Announcement Title" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <select value={notifForm.target_audience} onChange={(e) => setNotifForm({ ...notifForm, target_audience: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
                    <option value="all">All (Hospitals & Public)</option>
                    <option value="hospitals">Partner Hospitals Only</option>
                  </select>
                  <select value={notifForm.channel} onChange={(e) => setNotifForm({ ...notifForm, channel: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
                    <option value="sms_whatsapp">WhatsApp / SMS + Portal</option>
                    <option value="portal">Portal Notice Only</option>
                  </select>
                </div>
                <textarea required rows={2} value={notifForm.message} onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })} placeholder="Notification message..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <button type="submit" className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer">Send Notification</button>
              </form>

              <div className="space-y-3">
                {notifications.map((n) => (
                  <div key={n.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{n.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-semibold">{n.channel} • {n.target_audience}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. Content & Enquiries */}
          {section === 'content' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-bold text-slate-900">Homepage Announcement Banner</h3>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    value={bannerText}
                    onChange={(e) => setBannerText(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <button
                    onClick={async () => {
                      await apiFetch('/api/admin/settings', {
                        method: 'PUT',
                        body: JSON.stringify({ announcement_banner: bannerText }),
                      });
                      setSavedBannerMsg('Banner updated.');
                      loadOverview();
                    }}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Save Banner
                  </button>
                </div>
                {savedBannerMsg && <div className="text-xs text-emerald-700 font-semibold">{savedBannerMsg}</div>}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="font-bold text-slate-900">Support & Hospital Collaboration Enquiries ({enquiries.length})</h3>
                {enquiries.length === 0 ? (
                  <p className="text-xs text-slate-500">No enquiries submitted yet.</p>
                ) : (
                  <div className="space-y-3">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
                        <div className="text-xs space-y-1">
                          <div className="font-bold text-slate-900">{enq.name} ({enq.phone}) — <span className="text-teal-700">{enq.enquiry_type}</span></div>
                          <div className="text-slate-600">{enq.message}</div>
                        </div>
                        <button
                          onClick={async () => {
                            await apiFetch(`/api/admin/enquiries/${enq.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: enq.status === 'new' ? 'reviewed' : 'new' }),
                            });
                            loadOverview();
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${enq.status === 'reviewed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                        >
                          {enq.status}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit / Recurring Camp Modal */}
      {campModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCampId ? 'Edit Health Camp' : 'Schedule New / Recurring Health Camp'}
              </h3>
              <button onClick={() => setCampModalOpen(false)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCamp} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 font-medium">{formError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Camp Title *</label>
                  <input required value={campForm.title} onChange={(e) => setCampForm({ ...campForm, title: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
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
                  <label className="block text-xs font-semibold mb-1">Village / Rural Area *</label>
                  <select value={campForm.rural_area} onChange={(e) => setCampForm({ ...campForm, rural_area: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    {villages.map((v) => <option key={v.id} value={v.name}>{v.name}</option>)}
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
                {!editingCampId && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Recurring Count (1 = Single)</label>
                      <input type="number" min="1" max="6" value={campForm.repeat_count} onChange={(e) => setCampForm({ ...campForm, repeat_count: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Repeat Every (Days)</label>
                      <select value={campForm.repeat_interval_days} onChange={(e) => setCampForm({ ...campForm, repeat_interval_days: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                        <option value={7}>Weekly (7 days)</option>
                        <option value={14}>Bi-weekly (14 days)</option>
                        <option value={30}>Monthly (30 days)</option>
                      </select>
                    </div>
                  </>
                )}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Venue *</label>
                  <input required value={campForm.venue} onChange={(e) => setCampForm({ ...campForm, venue: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Lead Hospital *</label>
                  <select value={campForm.lead_hospital_id} onChange={(e) => setCampForm({ ...campForm, lead_hospital_id: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Capacity</label>
                  <input type="number" value={campForm.capacity} onChange={(e) => setCampForm({ ...campForm, capacity: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Collaborating Hospitals</label>
                  <div className="flex flex-wrap gap-2">
                    {hospitals.map((h) => {
                      const active = campForm.partner_hospital_ids.includes(h.id) || Number(campForm.lead_hospital_id) === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            const exists = campForm.partner_hospital_ids.includes(h.id);
                            setCampForm({
                              ...campForm,
                              partner_hospital_ids: exists
                                ? campForm.partner_hospital_ids.filter((id) => id !== h.id)
                                : [...campForm.partner_hospital_ids, h.id],
                            });
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                            active ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {h.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Medical Services (comma-separated)</label>
                  <input value={campForm.services} onChange={(e) => setCampForm({ ...campForm, services: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <textarea rows={2} value={campForm.description} onChange={(e) => setCampForm({ ...campForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCampModalOpen(false)} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingCamp} className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-slate-900 cursor-pointer">
                  {savingCamp ? 'Saving...' : 'Save Health Camp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Hospital Modal */}
      {hospitalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Add Partner Hospital</h3>
              <button onClick={() => setHospitalModalOpen(false)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/admin/hospitals', { method: 'POST', body: JSON.stringify(hospitalForm) });
                setHospitalModalOpen(false);
                loadOverview();
              }}
              className="space-y-3"
            >
              <input required placeholder="Hospital Name *" value={hospitalForm.name} onChange={(e) => setHospitalForm({ ...hospitalForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <select value={hospitalForm.tier} onChange={(e) => setHospitalForm({ ...hospitalForm, tier: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="partner">Partner Hospital</option>
                <option value="official_partner">Official Partner</option>
              </select>
              <input required placeholder="Address *" value={hospitalForm.address} onChange={(e) => setHospitalForm({ ...hospitalForm, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Phone *" value={hospitalForm.contact_phone} onChange={(e) => setHospitalForm({ ...hospitalForm, contact_phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required type="email" placeholder="Contact Email *" value={hospitalForm.contact_email} onChange={(e) => setHospitalForm({ ...hospitalForm, contact_email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <input type="email" placeholder="Portal Login Email (Optional)" value={hospitalForm.login_email} onChange={(e) => setHospitalForm({ ...hospitalForm, login_email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input type="password" placeholder="Portal Login Password (Optional)" value={hospitalForm.login_password} onChange={(e) => setHospitalForm({ ...hospitalForm, login_password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer">Add Hospital</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
