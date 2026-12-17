import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, Hospital, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const PARTNER_ACCOUNTS = [
  {
    name: 'Oxylife Hospital',
    badge: 'Official Partner',
    official: true,
    email: 'oxylife@arogyaconnect.org',
    pass: 'Oxylife@2026',
  },
  {
    name: 'QP Hospital',
    badge: 'Partner Hospital',
    official: false,
    email: 'qp@arogyaconnect.org',
    pass: 'QP@2026',
  },
  {
    name: 'Basaveshwar Hospital',
    badge: 'Partner Hospital',
    official: false,
    email: 'basaveshwar@arogyaconnect.org',
    pass: 'Basaveshwar@2026',
  },
  {
    name: 'United Hospital',
    badge: 'Partner Hospital',
    official: false,
    email: 'united@arogyaconnect.org',
    pass: 'United@2026',
  },
];

export default function HospitalLoginPage() {
  const { user, loginHospital } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role === 'hospital') {
      navigate('/hospital', { replace: true });
    }
  }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginHospital(email, password);
      navigate('/hospital');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-gradient-to-br from-teal-50 via-slate-50 to-emerald-50">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        {/* Left: Login Form */}
        <div className="md:col-span-7 p-8 sm:p-10 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold mb-3">
              <Hospital className="w-4 h-4" />
              Collaborating Hospital Portal
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Hospital Partner Sign In</h1>
            <p className="text-xs text-slate-500 mt-1">
              View upcoming & completed camp schedules, patient registrations, and update medical team notes.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hospital Account Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hospital@kalaburagihc.org"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter hospital password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign In to Hospital Portal'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 text-center">
            <p className="text-xs text-slate-500">
              Camp Organizer / District Admin?{' '}
              <Link to="/admin/login" className="font-bold text-slate-900 hover:underline">
                Go to Separate Admin Login →
              </Link>
            </p>
          </div>
        </div>

        {/* Right: Quick Partner Selector */}
        <div className="md:col-span-5 bg-teal-900 text-white p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-teal-200">
              Quick Hospital Partner Select
            </h2>
            <p className="text-xs text-teal-100/80">
              Click any collaborating hospital below to fill its demo portal credentials:
            </p>

            <div className="space-y-2.5 pt-1">
              {PARTNER_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError('');
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    email === acc.email
                      ? 'bg-white text-slate-900 border-white shadow-md'
                      : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm flex items-center gap-1.5">
                      {acc.official && <Award className="w-4 h-4 text-amber-400 shrink-0" />}
                      {acc.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        acc.official
                          ? 'bg-amber-400 text-slate-950'
                          : email === acc.email
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-teal-700 text-teal-100'
                      }`}
                    >
                      {acc.badge}
                    </span>
                  </div>
                  <div
                    className={`text-[11px] font-mono mt-1 ${
                      email === acc.email ? 'text-slate-600' : 'text-teal-200'
                    }`}
                  >
                    {acc.email} • {acc.pass}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="text-[11px] text-teal-200/80 border-t border-white/15 pt-4">
            Separate authentication ensures hospitals only access hospital collaboration tools while admins manage master schedules.
          </div>
        </div>
      </div>
    </div>
  );
}
