import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarDays, HeartPulse, Hospital, LogIn, LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = ({ isActive }) =>
    `px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1 ${
      isActive
        ? 'bg-teal-50 text-teal-800 border border-teal-200 font-semibold'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-600 to-blue-700 text-white flex items-center justify-center shadow-sm">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-slate-900 leading-tight text-sm sm:text-base tracking-tight">
                ArogyaConnect
              </div>
              <div className="text-[10px] font-semibold text-teal-700 leading-tight hidden sm:block">
                Kalaburagi Rural Health Camp Network
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 min-w-0">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/calendar" className={navLinkClass}>
              <CalendarDays className="w-3.5 h-3.5" />
              Calendar
            </NavLink>
            <NavLink to="/upcoming-camps" className={navLinkClass}>
              Upcoming
            </NavLink>
            <NavLink to="/completed-camps" className={navLinkClass}>
              Completed
            </NavLink>
            <NavLink to="/hospitals" className={navLinkClass}>
              Hospitals
            </NavLink>
            <NavLink to="/locations" className={navLinkClass}>
              Locations
            </NavLink>
            <NavLink to="/registration-status" className={navLinkClass}>
              QR Status
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          {/* Always-visible Login / Portal Actions + Mobile Menu Button */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <Link
                  to={user.role === 'admin' ? '/admin' : user.role === 'hospital' ? '/hospital' : '/patient'}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    user.role === 'admin'
                      ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                      : user.role === 'hospital'
                        ? 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800'
                        : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                  }`}
                >
                  {user.role === 'admin' ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : user.role === 'hospital' ? (
                    <Hospital className="w-3.5 h-3.5" />
                  ) : (
                    <User className="w-3.5 h-3.5" />
                  )}
                  <span className="max-w-[120px] truncate">
                    {user.role === 'admin'
                      ? 'Admin Portal'
                      : user.role === 'hospital'
                        ? user.hospital?.name || 'Hospital Portal'
                        : 'Patient Portal'}
                  </span>
                </Link>
                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Login
              </Link>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Tablet/Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden py-3 border-t border-slate-200 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>Home</NavLink>
              <NavLink to="/calendar" className={navLinkClass} onClick={() => setMobileOpen(false)}>Calendar</NavLink>
              <NavLink to="/upcoming-camps" className={navLinkClass} onClick={() => setMobileOpen(false)}>Upcoming Camps</NavLink>
              <NavLink to="/completed-camps" className={navLinkClass} onClick={() => setMobileOpen(false)}>Completed Camps</NavLink>
              <NavLink to="/hospitals" className={navLinkClass} onClick={() => setMobileOpen(false)}>Hospitals</NavLink>
              <NavLink to="/locations" className={navLinkClass} onClick={() => setMobileOpen(false)}>Locations</NavLink>
              <NavLink to="/registration-status" className={navLinkClass} onClick={() => setMobileOpen(false)}>QR Status</NavLink>
              <NavLink to="/about" className={navLinkClass} onClick={() => setMobileOpen(false)}>About Us</NavLink>
              <NavLink to="/contact" className={navLinkClass} onClick={() => setMobileOpen(false)}>Contact</NavLink>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
