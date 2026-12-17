import React from 'react';
import { Link } from 'react-router-dom';
import { Award, HeartHandshake, Hospital, MapPin, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="bg-gradient-to-br from-teal-900 to-slate-900 rounded-3xl p-8 sm:p-10 text-white space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-amber-200">
          <Award className="w-4 h-4" />
          About ArogyaConnect Kalaburagi
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold">
          Bridging Urban Hospital Excellence & Rural Kalaburagi Healthcare
        </h1>
        <p className="text-sm sm:text-base text-teal-100 leading-relaxed max-w-3xl">
          ArogyaConnect is a centralized rural health camp coordination platform for Kalaburagi district,
          uniting Official Partner Oxylife Hospital alongside QP Hospital, Basaveshwar Hospital, and United Hospital
          to bring free diagnostics, specialist consultations, and essential medicines directly to villages.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <MapPin className="w-7 h-7 text-teal-700" />
          <h3 className="text-lg font-bold text-slate-900">Rural Reach</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Focused outreach across Nandoor, Kamalapur, Nandikur RTC, Jewargi Road RTC, Aland Road RTC, and Shahabad rural clusters so families don't have to travel far for initial screenings.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <Hospital className="w-7 h-7 text-amber-600" />
          <h3 className="text-lg font-bold text-slate-900">Multi-Hospital Alliance</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Oxylife Hospital serves as our Official Partner alongside QP Hospital, Basaveshwar Hospital, and United Hospital, pooling doctors, mobile labs, and referral care.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2.5">
          <ShieldCheck className="w-7 h-7 text-blue-700" />
          <h3 className="text-lg font-bold text-slate-900">Privacy & Transparency</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Public pages share verified camp impact statistics without exposing personal medical records. Hospitals only access registrations for camps they operate.
          </p>
        </div>
      </div>

      <div className="bg-teal-50 border border-teal-200 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <HeartHandshake className="w-8 h-8 text-teal-700 shrink-0" />
          <div>
            <h4 className="font-bold text-slate-900">Want to collaborate or host a village camp?</h4>
            <p className="text-xs text-slate-600">Hospitals, Gram Panchayats, and rural volunteers can connect with our district coordinator.</p>
          </div>
        </div>
        <Link to="/contact" className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold shrink-0">
          Contact Coordination Desk
        </Link>
      </div>
    </div>
  );
}
