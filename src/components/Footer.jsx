import React from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white text-base">ArogyaConnect — Kalaburagi Rural Health Camp Network</div>
              <div className="text-xs text-teal-400">Oxylife Hospital (Official Partner) & Collaborating Hospitals</div>
            </div>
          </div>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            Connecting rural residents in Nandoor, Kamalapur, Nandikur RTC, Jewargi Road RTC, and Aland Road RTC
            with Oxylife Hospital, QP Hospital, Basaveshwar Hospital, and United Hospital.
          </p>
          <div className="flex flex-wrap gap-4 text-xs text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-400" />
              Kalaburagi District, Karnataka
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-teal-400" />
              Helpline: +91 8472-245100
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Platform Pages</h4>
          <ul className="space-y-2 text-xs">
            <li><Link to="/calendar" className="hover:text-teal-400">Health Camp Calendar</Link></li>
            <li><Link to="/upcoming-camps" className="hover:text-teal-400">Upcoming Camps</Link></li>
            <li><Link to="/completed-camps" className="hover:text-teal-400">Completed Camps & Reports</Link></li>
            <li><Link to="/hospitals" className="hover:text-teal-400">Partner Hospitals</Link></li>
            <li><Link to="/locations" className="hover:text-teal-400">Camp Locations Map</Link></li>
            <li><Link to="/registration-status" className="hover:text-teal-400">Check Registration & QR Pass</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Portals & Support</h4>
          <ul className="space-y-2 text-xs">
            <li><Link to="/hospital/login" className="hover:text-teal-400">Hospital Partner Login</Link></li>
            <li><Link to="/admin/login" className="hover:text-teal-400">Administrator Login</Link></li>
            <li><Link to="/about" className="hover:text-teal-400">About ArogyaConnect</Link></li>
            <li><Link to="/contact" className="hover:text-teal-400">Contact & WhatsApp Support</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        ArogyaConnect • Kalaburagi Rural Health Camp Network • Serving Nandoor, Kamalapur, Nandikur RTC & Villages
      </div>
    </footer>
  );
}
