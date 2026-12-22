import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Printer, Clock, Users, BookOpen } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';

const DAYS = [
  { id: 1, label: 'Monday' }, { id: 2, label: 'Tuesday' }, { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' }, { id: 5, label: 'Friday' }, { id: 6, label: 'Saturday' },
];

const getTodayIsoDay = () => {
  const d = new Date().getDay();
  return d === 0 ? 7 : d;
};

export default function PortalTimetableViewer({ roleMode = 'student' }) {
  const [data, setData] = useState({ entries: [], periods: [], holidays: [], substitutions: [], children: [], faculty: null, student: null });
  const [loading, setLoading] = useState(true);
  const todayIsoDay = getTodayIsoDay();
  const [activeDay, setActiveDay] = useState(todayIsoDay <= 6 ? todayIsoDay : 1);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = { portal: roleMode };
    if (roleMode === 'parent' && selectedStudentId) params.studentId = selectedStudentId;
    apiClient
      .get('/timetables/v2/portal/my-timetable', { params })
      .then((res) => {
        const d = res.data?.data || res.data || { entries: [], periods: [], holidays: [], children: [] };
        setData(d);
        if (roleMode === 'parent' && !selectedStudentId && d.student?.id) {
          setSelectedStudentId(String(d.student.id));
        }
      })
      .catch(() => setData({ entries: [], periods: [], holidays: [], children: [] }))
      .finally(() => setLoading(false));
  }, [roleMode, selectedStudentId]);

  const todaysClasses = useMemo(
    () =>
      (data.entries || [])
        .filter((e) => Number(e.day_of_week) === todayIsoDay)
        .sort((a, b) => Number(a.period_number || 0) - Number(b.period_number || 0)),
    [data.entries, todayIsoDay]
  );

  const facultySummary = useMemo(() => {
    if (roleMode !== 'faculty') return null;
    const weeklyCount = (data.entries || []).length;
    const maxWeekly = Number(data.faculty?.max_weekly_periods || 24);
    const sections = new Set((data.entries || []).map((e) => e.section_code).filter(Boolean)).size;
    const subjects = new Set((data.entries || []).map((e) => e.subject_name || e.subject_code).filter(Boolean)).size;
    return { weeklyCount, maxWeekly, freeSlots: Math.max(0, maxWeekly - weeklyCount), sections, subjects };
  }, [roleMode, data.entries, data.faculty]);

  const uniquePeriods = useMemo(() => {
    const map = new Map();
    for (const p of data.periods || []) {
      const k = Number(p.period_number);
      if (!map.has(k)) map.set(k, p);
    }
    return [...map.values()].sort((a, b) => a.period_number - b.period_number);
  }, [data.periods]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              {roleMode === 'faculty' ? 'Faculty Teaching Timetable' : roleMode === 'parent' ? "Linked Child's Published Timetable" : 'Class Published Timetable'}
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">Weekly Schedule & Holiday Notices</h1>
            {data.student && (
              <p className="text-xs text-slate-500 mt-0.5">
                {data.student.first_name} {data.student.last_name} ({data.student.admission_number || 'Enrolled'})
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {roleMode === 'parent' && (data.children || []).length > 1 && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
              >
                {data.children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name} {c.last_name} ({c.admission_number || 'Ward'})
                  </option>
                ))}
              </select>
            )}
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl hover:bg-slate-50">
              <Printer className="w-3.5 h-3.5" /> Print Schedule
            </button>
          </div>
        </div>

        {/* Today's Classes Highlight Strip */}
        {!loading && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" /> Today&apos;s Classes ({DAYS.find((d) => d.id === todayIsoDay)?.label || 'Sunday'})
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">{todaysClasses.length} session(s)</span>
            </div>
            {todaysClasses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {todaysClasses.map((ce) => (
                  <div key={ce.id} className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs">
                    <div className="flex justify-between font-bold text-blue-900">
                      <span>{ce.period_name || `P${ce.period_number}`}</span>
                      <span className="font-medium text-blue-700">{String(ce.start_time || '').slice(0, 5)}–{String(ce.end_time || '').slice(0, 5)}</span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1">{ce.subject_name || ce.subject_code}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {roleMode === 'faculty' ? `Sec ${ce.section_code}` : ce.faculty_name} • Room {ce.room_number || 'TBA'}
                    </div>
                    {ce.active_substitution_id && (
                      <div className="mt-1 text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded inline-block">
                        Sub: {ce.substitute_faculty_name}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No regular classes scheduled for today.</p>
            )}
          </div>
        )}

        {/* Faculty Workload Summary */}
        {!loading && facultySummary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-blue-600" /> Weekly Load</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{facultySummary.weeklyCount} / {facultySummary.maxWeekly}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500">Free Capacity</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{facultySummary.freeSlots} periods</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-indigo-600" /> Assigned Sections</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{facultySummary.sections}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1"><BookOpen className="w-3.5 h-3.5 text-violet-600" /> Assigned Subjects</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{facultySummary.subjects}</div>
            </div>
          </div>
        )}

        {(data.holidays || []).length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
            <div>
              <div className="font-bold">Upcoming Non-Working / Special Days:</div>
              <div className="mt-0.5 space-x-3">
                {data.holidays.slice(0, 4).map((h) => (
                  <span key={h.id}><strong>{h.holiday_name}</strong> ({String(h.start_date || '').slice(0, 10)})</span>
                ))}
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">Loading published timetable...</div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            {/* Desktop Weekly Matrix */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-2.5 text-left font-bold text-slate-700">Period</th>
                    {DAYS.map((d) => <th key={d.id} className="p-2.5 text-left font-bold text-slate-700 border-l border-slate-200">{d.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {uniquePeriods.map((p) => (
                    <tr key={p.period_number} className={`border-b border-slate-200 ${p.is_break ? 'bg-amber-50/50' : ''}`}>
                      <td className="p-2.5 font-semibold text-slate-800 whitespace-nowrap">
                        <div>{p.period_name}</div>
                        <div className="text-[10px] text-slate-500">{String(p.start_time || '').slice(0, 5)} – {String(p.end_time || '').slice(0, 5)}</div>
                      </td>
                      {p.is_break ? (
                        <td colSpan={6} className="p-2 text-center font-semibold text-amber-700">{p.period_name}</td>
                      ) : (
                        DAYS.map((d) => {
                          const hits = (data.entries || []).filter((e) => Number(e.day_of_week) === d.id && Number(e.period_number) === Number(p.period_number));
                          return (
                            <td key={d.id} className="p-2 border-l border-slate-200 align-top">
                              {hits.map((ce) => (
                                <div key={ce.id} className="p-2 rounded-xl bg-blue-50/70 border border-blue-200">
                                  <div className="font-bold text-slate-900">{ce.subject_name || ce.subject_code}</div>
                                  <div className="text-[11px] text-slate-700">{roleMode === 'faculty' ? `Sec ${ce.section_code}` : ce.faculty_name}</div>
                                  <div className="text-[10px] text-slate-500">Room {ce.room_number || 'TBA'} • {ce.class_type}</div>
                                  {ce.active_substitution_id && <div className="mt-1 text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold">Sub: {ce.substitute_faculty_name}</div>}
                                </div>
                              ))}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Day-Wise Cards */}
            <div className="md:hidden space-y-3">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {DAYS.map((d) => (
                  <button key={d.id} onClick={() => setActiveDay(d.id)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${activeDay === d.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {uniquePeriods.map((p) => {
                  const hits = (data.entries || []).filter((e) => Number(e.day_of_week) === activeDay && Number(e.period_number) === Number(p.period_number));
                  return (
                    <div key={p.period_number} className={`p-3 rounded-xl border ${p.is_break ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="flex justify-between text-xs font-bold text-slate-800">
                        <span>{p.period_name}</span>
                        <span className="text-slate-500 font-normal">{String(p.start_time || '').slice(0, 5)}–{String(p.end_time || '').slice(0, 5)}</span>
                      </div>
                      {!p.is_break && (hits.length ? hits.map((ce) => (
                        <div key={ce.id} className="mt-2 bg-white p-2.5 rounded-lg border border-slate-200 text-xs">
                          <div className="font-bold text-slate-900">{ce.subject_name}</div>
                          <div className="text-slate-600">{roleMode === 'faculty' ? `Section ${ce.section_code}` : ce.faculty_name} • Room {ce.room_number || 'TBA'}</div>
                        </div>
                      )) : <div className="mt-1 text-[11px] text-slate-400">Free Period</div>)}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
