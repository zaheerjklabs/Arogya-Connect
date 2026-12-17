import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Database,
  Hospital,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getRuntimeSupabaseConfig, setRuntimeSupabaseConfig } from '../lib/supabaseClient.js';

const HOSPITAL_DEMOS = [
  { name: 'Oxylife Hospital', badge: 'Official Partner', email: 'oxylife@arogyaconnect.org', pass: 'Oxylife@2026' },
  { name: 'QP Hospital', badge: 'Partner', email: 'qp@arogyaconnect.org', pass: 'QP@2026' },
  { name: 'Basaveshwar Hospital', badge: 'Partner', email: 'basaveshwar@arogyaconnect.org', pass: 'Basaveshwar@2026' },
  { name: 'United Hospital', badge: 'Partner', email: 'united@arogyaconnect.org', pass: 'United@2026' },
];

export default function LoginPortalPage() {
  const { user, supabaseReady, refreshSupabaseStatus, loginAdmin, loginHospital, loginPatient, registerPatient } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Admin state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminErr, setAdminErr] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  // Hospital state
  const [hospEmail, setHospEmail] = useState('');
  const [hospPass, setHospPass] = useState('');
  const [hospErr, setHospErr] = useState('');
  const [hospBusy, setHospBusy] = useState(false);

  // Patient state
  const [patientMode, setPatientMode] = useState('signin'); // 'signin' | 'signup'
  const [patName, setPatName] = useState('');
  const [patPhone, setPatPhone] = useState('');
  const [patVillage, setPatVillage] = useState('Nandoor');
  const [patEmail, setPatEmail] = useState('');
  const [patPass, setPatPass] = useState('');
  const [patErr, setPatErr] = useState('');
  const [patBusy, setPatBusy] = useState(false);

  // Optional runtime Supabase config
  const [showSupaConfig, setShowSupaConfig] = useState(false);
  const existingCfg = getRuntimeSupabaseConfig();
  const [supaUrl, setSupaUrl] = useState(existingCfg?.url || '');
  const [supaKey, setSupaKey] = useState(existingCfg?.anonKey || '');
  const [supaMsg, setSupaMsg] = useState('');

  const highlightTab = searchParams.get('tab');

  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') navigate('/admin', { replace: true });
    else if (user.role === 'hospital') navigate('/hospital', { replace: true });
    else if (user.role === 'patient') navigate('/patient', { replace: true });
  }, [user, navigate]);

  async function onAdminSubmit(e) {
    e.preventDefault();
    setAdminErr('');
    setAdminBusy(true);
    try {
      await loginAdmin(adminEmail, adminPass);
      navigate('/admin');
    } catch (err) {
      setAdminErr(err.message);
    } finally {
      setAdminBusy(false);
    }
  }

  async function onHospitalSubmit(e) {
    e.preventDefault();
    setHospErr('');
    setHospBusy(true);
    try {
      await loginHospital(hospEmail, hospPass);
      navigate('/hospital');
    } catch (err) {
      setHospErr(err.message);
    } finally {
      setHospBusy(false);
    }
  }

  async function onPatientSubmit(e) {
    e.preventDefault();
    setPatErr('');
    setPatBusy(true);
    try {
      if (patientMode === 'signup') {
        await registerPatient({
          full_name: patName,
          email: patEmail,
          password: patPass,
          phone: patPhone,
          village: patVillage,
        });
      } else {
        await loginPatient(patEmail, patPass);
      }
      navigate('/patient');
    } catch (err) {
      setPatErr(err.message);
    } finally {
      setPatBusy(false);
    }
  }

  async function handleSaveSupabase(e) {
    e.preventDefault();
    setRuntimeSupabaseConfig(supaUrl, supaKey);
    await refreshSupabaseStatus();
    setSupaMsg(supaUrl && supaKey ? 'Supabase Auth connected!' : 'Reverted to built-in demo auth.');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header + Supabase Auth Status */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-900 to-blue-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-emerald-300 mb-2">
            <Database className="w-3.5 h-3.5" />
            {supabaseReady ? 'Supabase Auth Connected' : 'Supabase Auth Ready (Built-in Sandbox Auth Active)'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">ArogyaConnect Portal Sign In</h1>
          <p className="text-xs sm:text-sm text-teal-100 mt-1">
            Choose your portal below: <strong>Admin</strong>, <strong>Hospitals</strong>, or <strong>Patients</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSupaConfig((v) => !v)}
          className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold self-start cursor-pointer"
        >
          {showSupaConfig ? 'Hide Supabase Setup' : 'Configure Supabase Keys'}
        </button>
      </div>

      {/* Optional Supabase Config Drawer */}
      {showSupaConfig && (
        <form onSubmit={handleSaveSupabase} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-600" />
              Connect Live Supabase Project (Auth)
            </h3>
            {supaMsg && <span className="text-xs font-bold text-emerald-700">{supaMsg}</span>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="url"
              value={supaUrl}
              onChange={(e) => setSupaUrl(e.target.value)}
              placeholder="Supabase Project URL (https://xxx.supabase.co)"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="text"
              value={supaKey}
              onChange={(e) => setSupaKey(e.target.value)}
              placeholder="Supabase Anon Key"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer">
              Save & Enable Supabase Auth
            </button>
            <button
              type="button"
              onClick={async () => {
                setSupaUrl('');
                setSupaKey('');
                setRuntimeSupabaseConfig('', '');
                await refreshSupabaseStatus();
                setSupaMsg('Cleared runtime Supabase config.');
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Use Demo Mode
            </button>
          </div>
        </form>
      )}

      {/* Three Separate Login Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* SECTION 1: ADMIN LOGIN */}
        <section
          className={`bg-white rounded-3xl border shadow-sm overflow-hidden flex flex-col justify-between ${
            highlightTab === 'admin' ? 'border-slate-900 ring-2 ring-slate-900/20' : 'border-slate-200'
          }`}
        >
          <div>
            <div className="bg-slate-900 px-6 py-5 text-white">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-teal-300 mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                Section 1 • Administrator
              </div>
              <h2 className="text-xl font-extrabold">Admin Login</h2>
              <p className="text-xs text-slate-300 mt-1">Manage camps, calendar, hospitals, villages & reports.</p>
            </div>

            <form onSubmit={onAdminSubmit} className="p-6 space-y-4">
              {adminErr && <div className="p-3 rounded-xl bg-red-50 text-xs font-medium text-red-700">{adminErr}</div>}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@arogyaconnect.org"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={adminBusy}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {adminBusy ? 'Signing in...' : 'Sign In as Admin'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="px-6 pb-6">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Demo Admin</span>
                <button
                  type="button"
                  onClick={() => {
                    setAdminEmail('admin@arogyaconnect.org');
                    setAdminPass('Admin@2026');
                    setAdminErr('');
                  }}
                  className="text-teal-700 font-bold underline cursor-pointer"
                >
                  Auto-fill
                </button>
              </div>
              <div className="font-mono text-[11px] text-slate-600">admin@arogyaconnect.org / Admin@2026</div>
            </div>
          </div>
        </section>

        {/* SECTION 2: HOSPITALS LOGIN */}
        <section
          className={`bg-white rounded-3xl border shadow-sm overflow-hidden flex flex-col justify-between ${
            highlightTab === 'hospital' ? 'border-teal-700 ring-2 ring-teal-700/20' : 'border-slate-200'
          }`}
        >
          <div>
            <div className="bg-teal-800 px-6 py-5 text-white">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-amber-200 mb-2">
                <Hospital className="w-3.5 h-3.5" />
                Section 2 • Partner Hospitals
              </div>
              <h2 className="text-xl font-extrabold">Hospital Login</h2>
              <p className="text-xs text-teal-100 mt-1">View assigned camps, check-in QR passes & submit reports.</p>
            </div>

            <form onSubmit={onHospitalSubmit} className="p-6 space-y-4">
              {hospErr && <div className="p-3 rounded-xl bg-red-50 text-xs font-medium text-red-700">{hospErr}</div>}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hospital Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={hospEmail}
                    onChange={(e) => setHospEmail(e.target.value)}
                    placeholder="oxylife@arogyaconnect.org"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={hospPass}
                    onChange={(e) => setHospPass(e.target.value)}
                    placeholder="Enter hospital password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={hospBusy}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {hospBusy ? 'Signing in...' : 'Sign In as Hospital'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="px-6 pb-6 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Quick Fill Collaborating Hospital</div>
            <div className="grid grid-cols-2 gap-1.5">
              {HOSPITAL_DEMOS.map((h) => (
                <button
                  key={h.email}
                  type="button"
                  onClick={() => {
                    setHospEmail(h.email);
                    setHospPass(h.pass);
                    setHospErr('');
                  }}
                  className="text-left p-2 rounded-xl border border-slate-200 hover:border-teal-400 bg-slate-50 text-[11px] cursor-pointer"
                >
                  <div className="font-bold text-slate-900 truncate flex items-center gap-1">
                    {h.badge === 'Official Partner' && <Award className="w-3 h-3 text-amber-500 shrink-0" />}
                    {h.name}
                  </div>
                  <div className="text-slate-500 truncate">{h.badge}</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: PATIENTS LOGIN */}
        <section
          className={`bg-white rounded-3xl border shadow-sm overflow-hidden flex flex-col justify-between ${
            highlightTab === 'patient' ? 'border-blue-700 ring-2 ring-blue-700/20' : 'border-slate-200'
          }`}
        >
          <div>
            <div className="bg-blue-700 px-6 py-5 text-white">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-blue-100 mb-2">
                <User className="w-3.5 h-3.5" />
                Section 3 • Rural Residents & Patients
              </div>
              <h2 className="text-xl font-extrabold">Patient Login</h2>
              <p className="text-xs text-blue-100 mt-1">Access your camp registrations, QR passes & quick booking.</p>
            </div>

            <div className="px-6 pt-4">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 w-full">
                <button
                  type="button"
                  onClick={() => { setPatientMode('signin'); setPatErr(''); }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    patientMode === 'signin' ? 'bg-white text-blue-800 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setPatientMode('signup'); setPatErr(''); }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    patientMode === 'signup' ? 'bg-white text-blue-800 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Create Patient Account
                </button>
              </div>
            </div>

            <form onSubmit={onPatientSubmit} className="p-6 space-y-3">
              {patErr && <div className="p-3 rounded-xl bg-red-50 text-xs font-medium text-red-700">{patErr}</div>}

              {patientMode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={patName}
                      onChange={(e) => setPatName(e.target.value)}
                      placeholder="e.g. Basavaraj Patil"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile</label>
                      <input
                        type="tel"
                        required
                        value={patPhone}
                        onChange={(e) => setPatPhone(e.target.value)}
                        placeholder="10-digit phone"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Village</label>
                      <input
                        type="text"
                        required
                        value={patVillage}
                        onChange={(e) => setPatVillage(e.target.value)}
                        placeholder="Nandoor"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={patEmail}
                    onChange={(e) => setPatEmail(e.target.value)}
                    placeholder="patient@arogyaconnect.org"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={patPass}
                    onChange={(e) => setPatPass(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={patBusy}
                className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {patBusy
                  ? 'Please wait...'
                  : patientMode === 'signup'
                    ? 'Create Patient Account'
                    : 'Sign In as Patient'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="px-6 pb-6">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-900">Demo Patient</span>
                <button
                  type="button"
                  onClick={() => {
                    setPatientMode('signin');
                    setPatEmail('patient@arogyaconnect.org');
                    setPatPass('Patient@2026');
                    setPatErr('');
                  }}
                  className="text-blue-700 font-bold underline cursor-pointer"
                >
                  Auto-fill
                </button>
              </div>
              <div className="font-mono text-[11px] text-blue-800">patient@arogyaconnect.org / Patient@2026</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
