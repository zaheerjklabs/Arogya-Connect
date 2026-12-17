import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Hospital,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Printer,
  Users,
  ArrowRight,
  Columns,
} from 'lucide-react';
import { apiFetch } from '../api.js';
import { formatCampDate } from '../components/CampCard.jsx';
import CampDetailModal from '../components/CampDetailModal.jsx';
import RegisterModal from '../components/RegisterModal.jsx';
import RuralMap from '../components/RuralMap.jsx';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getCampColorClasses(camp) {
  if (camp.status === 'cancelled') {
    return {
      pill: 'bg-red-600 text-white',
      badge: 'bg-red-50 text-red-700 border-red-200',
      label: 'Cancelled / Postponed',
    };
  }
  if (camp.status === 'completed') {
    return {
      pill: 'bg-emerald-600 text-white',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      label: 'Completed',
    };
  }
  if (camp.registration_open) {
    return {
      pill: 'bg-amber-500 text-white',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      label: 'Registration Open',
    };
  }
  return {
    pill: 'bg-blue-600 text-white',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    label: 'Upcoming Camp',
  };
}

function toIsoDate(dt) {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const [camps, setCamps] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [villages, setVillages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [currentMonth, setCurrentMonth] = useState(() => new Date(2026, 11, 1));
  const [selectedDate, setSelectedDate] = useState('2026-12-20');
  const [areaFilter, setAreaFilter] = useState('all');
  const [hospitalFilter, setHospitalFilter] = useState('all');
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week' | 'list' | 'map'

  const [detailCamp, setDetailCamp] = useState(null);
  const [registerCamp, setRegisterCamp] = useState(null);

  async function loadCalendarData() {
    setLoading(true);
    try {
      const [campsRes, hospRes, vilRes] = await Promise.all([
        apiFetch('/api/camps'),
        apiFetch('/api/hospitals'),
        apiFetch('/api/villages'),
      ]);
      setCamps(campsRes.camps || []);
      setHospitals(hospRes.hospitals || []);
      setVillages(vilRes.villages || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCalendarData();
  }, []);

  const allSpecialties = useMemo(() => {
    const s = new Set();
    camps.forEach((c) => c.services?.forEach((svc) => s.add(svc)));
    return Array.from(s).sort();
  }, [camps]);

  const filteredCamps = useMemo(() => {
    return camps.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (areaFilter !== 'all' && c.rural_area.toLowerCase() !== areaFilter.toLowerCase()) return false;
      if (hospitalFilter !== 'all') {
        const hId = Number(hospitalFilter);
        if (c.lead_hospital_id !== hId && !c.partner_hospital_ids.includes(hId)) return false;
      }
      if (specialtyFilter !== 'all' && !c.services?.includes(specialtyFilter)) return false;
      return true;
    });
  }, [camps, statusFilter, areaFilter, hospitalFilter, specialtyFilter]);

  const campsByDate = useMemo(() => {
    const map = new Map();
    for (const c of filteredCamps) {
      if (!map.has(c.camp_date)) map.set(c.camp_date, []);
      map.get(c.camp_date).push(c);
    }
    return map;
  }, [filteredCamps]);

  const year = currentMonth.getFullYear();
  const monthIdx = currentMonth.getMonth();
  const monthLabel = currentMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, monthIdx, 1).getDay();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr, camps: campsByDate.get(dateStr) || [] });
    }
    return cells;
  }, [year, monthIdx, campsByDate]);

  // 7-day week centered on selectedDate
  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const sel = new Date(y, m - 1, d);
    const sunday = new Date(sel);
    sunday.setDate(sel.getDate() - sel.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(sunday);
      dt.setDate(sunday.getDate() + i);
      const dateStr = toIsoDate(dt);
      return {
        label: dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
        dateStr,
        camps: campsByDate.get(dateStr) || [],
      };
    });
  }, [selectedDate, campsByDate]);

  function downloadCsvSchedule() {
    const headers = ['Date', 'Start Time', 'End Time', 'Rural Area', 'Camp Title', 'Venue', 'Status', 'Hospitals'];
    const rows = filteredCamps.map((c) => [
      c.camp_date,
      c.start_time,
      c.end_time,
      c.rural_area,
      `"${c.title.replace(/"/g, '""')}"`,
      `"${c.venue.replace(/"/g, '""')}"`,
      c.status,
      `"${c.partner_hospitals.map((h) => h.name).join('; ')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalaburagi-health-camp-schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const selectedDayCamps = campsByDate.get(selectedDate) || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-blue-900 rounded-2xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-teal-100 text-xs font-semibold">
            <CalendarDays className="w-4 h-4" />
            Dedicated Health Camp Calendar
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Kalaburagi Rural Health Camp Schedule
          </h1>
          <p className="text-sm text-teal-100 max-w-2xl">
            Switch between Monthly, Weekly, List, and Map views. Filter by village, hospital, or medical specialty, and register directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl border border-white/15">
            {[
              { id: 'month', label: 'Month', Icon: LayoutGrid },
              { id: 'week', label: 'Week', Icon: Columns },
              { id: 'list', label: 'List', Icon: List },
              { id: 'map', label: 'Map', Icon: MapIcon },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setViewMode(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === id ? 'bg-white text-teal-900' : 'text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={downloadCsvSchedule}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer border border-white/20"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer border border-white/20"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Color-coded Legend + Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-full bg-amber-500" /> Registration Open (Orange)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-full bg-blue-600" /> Upcoming Camp (Blue)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-full bg-emerald-600" /> Completed Camp (Green)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-full bg-red-600" /> Cancelled / Postponed (Red)
            </span>
          </div>

          <div className="text-xs font-bold text-teal-800">
            Showing {filteredCamps.length} camps
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white">
            <option value="all">All Villages / Areas</option>
            {villages.map((v) => (
              <option key={v.id} value={v.name}>{v.name}</option>
            ))}
          </select>

          <select value={hospitalFilter} onChange={(e) => setHospitalFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white">
            <option value="all">All Partner Hospitals</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>

          <select value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white">
            <option value="all">All Medical Specialties</option>
            {allSpecialties.map((sp) => (
              <option key={sp} value={sp}>{sp}</option>
            ))}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white">
            <option value="all">All Camp Statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled / Postponed</option>
          </select>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (!e.target.value) return;
              setSelectedDate(e.target.value);
              const [y, m] = e.target.value.split('-').map(Number);
              setCurrentMonth(new Date(y, m - 1, 1));
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-96 rounded-2xl bg-slate-200/70 animate-pulse" />
      ) : viewMode === 'map' ? (
        <RuralMap
          villages={villages}
          camps={filteredCamps}
          hospitals={hospitals}
          onSelectCamp={(c) => setDetailCamp(c)}
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-4">
          {filteredCamps.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              No camps found for your filters.
            </div>
          ) : (
            filteredCamps.map((camp) => {
              const color = getCampColorClasses(camp);
              return (
                <div
                  key={camp.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className={`rounded-xl px-4 py-3 text-center shrink-0 min-w-[135px] border ${color.badge}`}>
                      <div className="text-xs font-bold uppercase">{formatCampDate(camp.camp_date)}</div>
                      <div className="text-xs font-semibold mt-1">{camp.start_time} – {camp.end_time}</div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${color.badge}`}>
                          {color.label}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {camp.rural_area}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{camp.title}</h3>
                      <div className="text-xs text-slate-600 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                        {camp.venue}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {camp.partner_hospitals?.map((h) => (
                          <span key={h.id} className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700">
                            {h.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => setDetailCamp(camp)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                      Camp Details
                    </button>
                    {camp.status === 'upcoming' && camp.registration_open && (
                      <button onClick={() => setRegisterCamp(camp)} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer">
                        Register <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : viewMode === 'week' ? (
        /* Weekly View */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Weekly View (Week of {weekDays[0].label})
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const [y, m, d] = selectedDate.split('-').map(Number);
                  setSelectedDate(toIsoDate(new Date(y, m - 1, d - 7)));
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                ← Prev Week
              </button>
              <button
                onClick={() => {
                  const [y, m, d] = selectedDate.split('-').map(Number);
                  setSelectedDate(toIsoDate(new Date(y, m - 1, d + 7)));
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Next Week →
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {weekDays.map((wd) => (
              <div key={wd.dateStr} className="min-h-[220px] p-3 space-y-2">
                <div
                  onClick={() => setSelectedDate(wd.dateStr)}
                  className={`text-xs font-bold px-2 py-1 rounded-lg cursor-pointer text-center ${
                    selectedDate === wd.dateStr ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {wd.label}
                </div>
                {wd.camps.length === 0 ? (
                  <div className="text-[11px] text-slate-400 text-center pt-6">No camps</div>
                ) : (
                  wd.camps.map((c) => {
                    const color = getCampColorClasses(c);
                    return (
                      <div
                        key={c.id}
                        onClick={() => setDetailCamp(c)}
                        className={`p-2 rounded-xl text-[11px] space-y-1 cursor-pointer shadow-2xs ${color.pill}`}
                      >
                        <div className="font-bold leading-tight">{c.rural_area}</div>
                        <div className="opacity-90 leading-tight line-clamp-2">{c.title}</div>
                        <div className="text-[10px] opacity-85">{c.start_time}</div>
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Monthly Calendar Grid + Selected Date Side Panel */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">{monthLabel}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentMonth((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentMonth(new Date(2026, 11, 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Dec 2026
                </button>
                <button
                  onClick={() => setCurrentMonth(new Date(2027, 0, 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Jan 2027
                </button>
                <button
                  onClick={() => setCurrentMonth((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-2.5 text-center text-xs font-bold uppercase text-slate-500">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`e-${idx}`} className="min-h-[96px] sm:min-h-[112px] bg-slate-50/60 border-b border-r border-slate-100" />;
                }
                const isSelected = cell.dateStr === selectedDate;
                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={`min-h-[96px] sm:min-h-[112px] p-1.5 border-b border-r border-slate-100 cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/80 ring-2 ring-inset ring-teal-600' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                          isSelected ? 'bg-teal-700 text-white' : 'text-slate-700'
                        }`}
                      >
                        {cell.day}
                      </span>
                    </div>
                    <div className="mt-1 space-y-1">
                      {cell.camps.map((c) => {
                        const color = getCampColorClasses(c);
                        return (
                          <div
                            key={c.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDate(cell.dateStr);
                              setDetailCamp(c);
                            }}
                            className={`px-1.5 py-1 rounded-md text-[10px] leading-tight shadow-2xs ${color.pill}`}
                          >
                            <div className="font-bold truncate">{c.rural_area}</div>
                            <div className="opacity-90 truncate hidden sm:block">{c.start_time}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Schedule Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-teal-700">Selected Date</div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{formatCampDate(selectedDate)}</h3>
              </div>

              {selectedDayCamps.length === 0 ? (
                <div className="py-6 text-center space-y-2">
                  <CalendarDays className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-600">No health camps on this date.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedDayCamps.map((camp) => {
                    const color = getCampColorClasses(camp);
                    return (
                      <div key={camp.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${color.badge}`}>
                            {color.label}
                          </span>
                          <span className="text-xs font-bold text-slate-700">{camp.rural_area}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-base leading-snug">{camp.title}</h4>
                        <div className="space-y-1 text-xs text-slate-700">
                          <div className="flex items-center gap-2 font-semibold">
                            <Clock className="w-4 h-4 text-teal-700" />
                            {camp.start_time} – {camp.end_time}
                          </div>
                          <div className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                            <span>{camp.venue}</span>
                          </div>
                          {camp.status === 'upcoming' && (
                            <div className="flex items-center gap-2 text-teal-800 font-semibold">
                              <Users className="w-4 h-4 text-teal-700" />
                              {Math.max(0, camp.capacity - (camp.registered_count || 0))} slots available
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {camp.partner_hospitals?.map((h) => (
                            <span key={h.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                              {h.tier === 'official_partner' ? <Award className="w-3 h-3 text-amber-600" /> : <Hospital className="w-3 h-3 text-teal-600" />}
                              {h.name}
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => setDetailCamp(camp)} className="flex-1 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                            Details
                          </button>
                          {camp.status === 'upcoming' && camp.registration_open && (
                            <button onClick={() => setRegisterCamp(camp)} className="flex-1 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer">
                              Register Free
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CampDetailModal camp={detailCamp} onClose={() => setDetailCamp(null)} onRegister={(c) => setRegisterCamp(c)} />
      <RegisterModal camp={registerCamp} onClose={() => setRegisterCamp(null)} onSuccess={loadCalendarData} />
    </div>
  );
}
