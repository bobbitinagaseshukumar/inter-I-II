import React, { useState, useEffect, useCallback } from 'react';
import { Award, Calendar, Ticket, Printer, Send } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalResultsViewer({ roleMode = 'student', defaultSection = 'results' }) {
  const toast = useToast();
  const [tab, setTab] = useState(defaultSection);
  const [exams, setExams] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [results, setResults] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [hallTicket, setHallTicket] = useState(null);
  const [revaluations, setRevaluations] = useState([]);
  const [revalReason, setRevalReason] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [exRes, resRes, revRes] = await Promise.all([
        apiClient.get('/examinations/v2/exams'),
        apiClient.get('/examinations/v2/portal/my-results'),
        apiClient.get('/examinations/v2/revaluations').catch(() => ({ data: { data: [] } })),
      ]);
      const exList = (exRes.data?.data || exRes.data || []).filter((e) => e.schedule_published || e.results_published || e.is_published);
      setExams(exList);
      setResults(resRes.data?.data || resRes.data || []);
      setRevaluations(revRes.data?.data || []);
      if (!selectedExamId && exList[0]?.id) setSelectedExamId(String(exList[0].id));
    } catch {
      toast.error('Unable to load examination portal data');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedExamId) return;
    apiClient.get('/examinations/v2/schedule', { params: { examinationId: selectedExamId } }).then((res) => setSchedules(res.data?.data || res.data || []));
    if (roleMode === 'student') {
      apiClient.get(`/examinations/v2/my/hall-ticket/${selectedExamId}`).then((res) => setHallTicket(res.data?.data || null)).catch(() => setHallTicket(null));
    }
  }, [selectedExamId, roleMode]);

  const submitRevaluation = async (e) => {
    e.preventDefault();
    if (!selectedExamId || !revalReason.trim()) return toast.error('Select examination and enter a valid reason');
    try {
      await apiClient.post('/examinations/v2/revaluations', {
        examinationId: Number(selectedExamId),
        requestType: 'revaluation',
        reason: revalReason,
      });
      toast.success('Revaluation request submitted to the Examination Office');
      setRevalReason('');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to submit revaluation request');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap justify-between items-center gap-4 print:hidden">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {roleMode === 'parent' ? 'Ward Examination Schedules & Published Results' : 'My Examinations, Hall Ticket & Official Results'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Only officially published schedules and verified institutional results are visible here</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTab('results')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'results' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Published Results</button>
            <button onClick={() => setTab('exams')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === 'exams' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Published Schedule & Hall Ticket</button>
          </div>
        </div>

        {tab === 'exams' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Calendar className="w-4 h-4 text-indigo-600" /> Published Examination Timetable</h2>
                <select className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
                  {exams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                </select>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2.5">Date & Session</th>
                    <th className="p-2.5">Branch</th>
                    <th className="p-2.5">Subject</th>
                    <th className="p-2.5">Max / Pass</th>
                    <th className="p-2.5">Room / Venue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedules.map((s) => (
                    <tr key={s.id}>
                      <td className="p-2.5 font-semibold">{String(s.exam_date).slice(0, 10)} ({String(s.start_time || '').slice(0, 5)}–{String(s.end_time || '').slice(0, 5)})</td>
                      <td className="p-2.5">{s.branch_code}</td>
                      <td className="p-2.5 font-semibold">{s.subject_code} — {s.subject_name}</td>
                      <td className="p-2.5">{s.maximum_marks} / {s.passing_marks}</td>
                      <td className="p-2.5">{s.room_name || 'Main Hall'}</td>
                    </tr>
                  ))}
                  {!schedules.length && <tr><td colSpan={5} className="p-6 text-center text-slate-400">No published examination timetable available yet.</td></tr>}
                </tbody>
              </table>
            </div>

            {hallTicket && (
              <div className="bg-white rounded-xl border-2 border-indigo-700 p-6 shadow-sm flex justify-between items-center">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1"><Ticket className="w-3.5 h-3.5" /> Official Hall Ticket Issued</span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-1">{hallTicket.hall_ticket_number}</h3>
                  <p className="text-xs text-slate-600">Roll #: {hallTicket.roll_number} • Seat: {hallTicket.seat_number} • Status: {hallTicket.status}</p>
                </div>
                <button onClick={() => window.print()} className="print:hidden px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5" /> Print Admit Card
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'results' && (
          <div className="space-y-6">
            {results.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap justify-between items-center border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2"><Award className="w-4 h-4 text-indigo-600" /> {r.exam_title}</h2>
                    <p className="text-xs text-slate-500">{r.first_name} {r.last_name} ({r.admission_number}) • {r.branch_code} {r.section_code}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-indigo-700">{r.percentage}% ({r.grade})</span>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${r.result_status === 'PASS' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{r.result_status}</span>
                    <button onClick={() => window.print()} className="print:hidden p-2 rounded-lg border border-slate-200 hover:bg-slate-50"><Printer className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="p-2">Subject</th>
                      <th className="p-2">Obtained / Max</th>
                      <th className="p-2">%</th>
                      <th className="p-2">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(r.subject_breakdown_json || []).map((sb, idx) => {
                      const obt = sb.obtainedMarks ?? sb.obtained;
                      const pct = sb.percentage ?? sb.pct ?? 0;
                      const st = sb.status || (sb.passed ? 'PASS' : 'FAIL');
                      return (
                        <tr key={idx}>
                          <td className="p-2 font-semibold">{sb.subjectCode} — {sb.subjectName}</td>
                          <td className="p-2 font-bold">{obt ?? '—'} / {sb.maxMarks}</td>
                          <td className="p-2">{pct}%</td>
                          <td className={`p-2 font-bold ${st === 'PASS' ? 'text-emerald-700' : 'text-rose-700'}`}>{st}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
            {!results.length && (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
                No published examination results available yet. Unpublished or draft marks are strictly hidden until official publication.
              </div>
            )}

            <form onSubmit={submitRevaluation} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 print:hidden">
              <h3 className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5"><Send className="w-3.5 h-3.5 text-indigo-600" /> Apply for Revaluation / Recounting</h3>
              <div className="flex flex-wrap gap-3">
                <select className="rounded-lg border border-slate-300 px-3 py-2 text-xs" value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
                  {exams.filter((e) => e.results_published || e.is_published).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                </select>
                <input required placeholder="Specify subject and clear reason for revaluation request..." className="flex-1 min-w-[240px] rounded-lg border border-slate-300 px-3 py-2 text-xs" value={revalReason} onChange={(e) => setRevalReason(e.target.value)} />
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Submit Revaluation Request</button>
              </div>
              {revaluations.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-700">My Submitted Revaluation Requests</div>
                  {revaluations.map((rv) => (
                    <div key={rv.id} className="flex flex-wrap justify-between items-center py-1.5 border-b border-slate-100">
                      <span><strong>{rv.exam_title}</strong> • {rv.request_type} — {rv.reason}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-[10px]">{rv.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
