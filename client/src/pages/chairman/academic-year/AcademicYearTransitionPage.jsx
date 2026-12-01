import React, { useState, useEffect } from 'react';
import { ArrowRightLeft, Check, ShieldAlert, CheckCircle2, History } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';
import { formatINR, formatDate } from '../../../components/fees/feeUtils';

const TRANSITION_STEPS = [
  '1. Select Years',
  '2. Student Progression',
  '3. Branches & Sections',
  '4. Financial Safeguards',
  '5. Academic History',
  '6. Preview Summary',
  '7. Confirm & Finalize',
];

export const AcademicYearTransitionPage = () => {
  const [notice, setNotice] = useState(null);
  const [step, setStep] = useState(0);
  const [years, setYears] = useState([]);
  const [sourceId, setSourceId] = useState('');
  const [destId, setDestId] = useState('');

  const [preview, setPreview] = useState(null);
  const [decisions, setDecisions] = useState({});
  const [approveCarryForward, setApproveCarryForward] = useState(false);
  const [archiveSourceOnFinalize, setArchiveSourceOnFinalize] = useState(false);

  const [running, setRunning] = useState(false);
  const [executedLog, setExecutedLog] = useState(null);
  const [historyLogs, setHistoryLogs] = useState([]);

  useEffect(() => {
    Promise.allSettled([
      apiClient.get('/academic-years'),
      apiClient.get('/academic-year-transitions'),
    ]).then(([yRes, hRes]) => {
      const yList = yRes.status === 'fulfilled' ? (yRes.value?.data?.items || []) : [];
      setYears(yList);
      if (yList.length >= 2) {
        const cur = yList.find((y) => y.is_current) || yList[0];
        const other = yList.find((y) => y.id !== cur.id) || yList[1];
        setSourceId(String(cur.id));
        setDestId(String(other.id));
      }
      if (hRes.status === 'fulfilled') setHistoryLogs(hRes.value?.data || []);
    });
  }, []);

  const loadPreview = async () => {
    if (!sourceId || !destId) return;
    try {
      const res = await apiClient.post('/academic-year-transitions/preview', {
        source_academic_year_id: Number(sourceId),
        destination_academic_year_id: Number(destId),
      });
      if (res?.data) {
        setPreview(res.data);
        const initDecisions = {};
        (res.data.students || []).forEach((st) => {
          initDecisions[st.student_id] = {
            student_id: st.student_id,
            decision: 'promote',
            current_year_id: st.year_id,
            next_year_id: Math.min(2, Number(st.year_id || 1) + 1),
            branch_id: st.branch_id,
            next_branch_id: st.branch_id,
            section_id: st.section_id,
            next_section_id: st.section_id,
            roll_number: st.roll_number,
          };
        });
        setDecisions(initDecisions);
        setStep(1);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to preview transition.' });
    }
  };

  const executeTransition = async () => {
    setRunning(true);
    try {
      const idemKey = `ay-trans-${sourceId}-${destId}-${Date.now()}`;
      const res = await apiClient.post(
        '/academic-year-transitions',
        {
          source_academic_year_id: Number(sourceId),
          destination_academic_year_id: Number(destId),
          student_mappings: Object.values(decisions),
          approve_fee_carry_forward: approveCarryForward,
          idempotency_key: idemKey,
        },
        { headers: { 'Idempotency-Key': idemKey } }
      );
      setExecutedLog(res?.data || null);
      setNotice({ type: 'success', message: 'Year transition executed & tasks completed cleanly. Review task log below before finalizing.' });
      const hRes = await apiClient.get('/academic-year-transitions');
      setHistoryLogs(hRes?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Transition execution failed.' });
    } finally {
      setRunning(false);
    }
  };

  const finalizeTransition = async () => {
    if (!executedLog?.id) return;
    await apiClient.post(`/academic-year-transitions/${executedLog.id}/finalize`, {
      archive_source_year: archiveSourceOnFinalize,
    });
    setNotice({ type: 'success', message: 'Transition finalized & archived cleanly.' });
    const ref = await apiClient.get(`/academic-year-transitions/${executedLog.id}`);
    setExecutedLog(ref?.data || executedLog);
  };

  const decisionCounts = Object.values(decisions).reduce(
    (acc, d) => {
      acc[d.decision] = (acc[d.decision] || 0) + 1;
      return acc;
    },
    { promote: 0, repeat: 0, leave: 0, hold: 0 }
  );

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Part 9"
        title="Guided Academic Year Transition Centre"
        subtitle="Safely progress enrolled students, verify branch/section readiness, review verified vs unverified UTR balances, preserve historical academic records, and execute idempotent transitions."
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* 7-Step Progress Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {TRANSITION_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => preview && setStep(idx)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                step === idx ? 'bg-blue-600 text-white' : idx < step ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-400'
              }`}
            >
              {idx < step && <Check className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-xs space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Step 1: Select Source & Destination Academic Years</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Source Academic Year (Completed / Active)</label>
                <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white">
                  {years.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.status})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Destination Academic Year</label>
                <select value={destId} onChange={(e) => setDestId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {years.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.status})</option>)}
                </select>
              </div>
            </div>
            <button type="button" onClick={loadPreview} className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4" /> Analyze Records & Start Transition
            </button>
          </div>
        )}

        {step === 1 && preview && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Step 2: Individual Student Progression Decisions ({preview.students?.length || 0} enrolled)</h2>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr><th className="p-3">Roll No</th><th className="p-3">Student</th><th className="p-3">Current Placement</th><th className="p-3">Decision</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(preview.students || []).map((st) => (
                    <tr key={st.student_id}>
                      <td className="p-3 font-mono">{st.roll_number || st.admission_number}</td>
                      <td className="p-3 font-bold text-slate-900">{st.full_name}</td>
                      <td className="p-3 text-slate-600">{st.branch_code} • {st.study_year_name} • {st.section_name}</td>
                      <td className="p-3">
                        <select
                          value={decisions[st.student_id]?.decision || 'promote'}
                          onChange={(e) => setDecisions((p) => ({ ...p, [st.student_id]: { ...p[st.student_id], decision: e.target.value } }))}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                        >
                          <option value="promote">Continue / Promote to Next Year</option>
                          <option value="repeat">Repeat Current Year</option>
                          <option value="leave">Leaving Institution / Completed</option>
                          <option value="hold">Pending Manual Review (Hold)</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {(preview.students || []).length === 0 && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No active enrollments found in source academic year.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {step === 2 && preview && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Step 3: Branches, Sections & Faculty Readiness</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Destination Branches Ready</div><div className="text-lg font-bold">{preview.destinationBranches?.length ?? 0}</div></div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Destination Sections Ready</div><div className="text-lg font-bold">{preview.destinationSections?.length ?? 0}</div></div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200"><div className="text-slate-500">Active Faculty Assignments</div><div className="text-lg font-bold">{preview.facultyAssignmentsCount ?? 0}</div></div>
            </div>
          </div>
        )}

        {step === 3 && preview && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Step 4: Financial Safeguards & Carry-Forward Approval</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200"><div className="text-emerald-700">Verified Payments Collected</div><div className="text-lg font-bold text-emerald-900">{formatINR(preview.financialSummary?.totalVerifiedPaid || 0)}</div></div>
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200"><div className="text-rose-700">Outstanding Balances</div><div className="text-lg font-bold text-rose-900">{formatINR(preview.financialSummary?.totalOutstandingDues || 0)}</div></div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200"><div className="text-amber-700">Unverified UTRs (Excluded)</div><div className="text-lg font-bold text-amber-900">{preview.financialSummary?.unverifiedUtrCount || 0} ({formatINR(preview.financialSummary?.unverifiedUtrAmount || 0)})</div></div>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-800 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <input type="checkbox" checked={approveCarryForward} onChange={(e) => setApproveCarryForward(e.target.checked)} />
              <span>Explicitly approve carrying forward remaining verified outstanding dues to {preview.destinationYear?.name}</span>
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
            <div className="font-bold text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Step 5: Historical Record Preservation Verified</div>
            <p>Promoting students creates new enrollment rows linked to the destination academic year. Attendance sessions, examination marks, hall tickets, fee ledger entries, and payment receipts from the source year remain untouched and permanently queryable under Archives.</p>
          </div>
        )}

        {step === 5 && preview && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Step 6: Full Transition Summary & Warnings</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">Promote: <strong>{decisionCounts.promote}</strong></div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">Repeat: <strong>{decisionCounts.repeat}</strong></div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">Manual Hold: <strong>{decisionCounts.hold}</strong></div>
              <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">Leaving: <strong>{decisionCounts.leave}</strong></div>
            </div>
            {(preview.warnings || []).map((w, i) => (
              <div key={i} className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" /><span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Step 7: Explicit Chairman Confirmation & Execution</h2>
            {!executedLog ? (
              <button type="button" disabled={running} onClick={executeTransition} className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold">
                {running ? 'Running Idempotent Transition...' : 'Confirm & Execute Transition'}
              </button>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900">Transition Task Tracker — Status: <span className="uppercase text-emerald-700">{executedLog.transition_status}</span></div>
                  {(executedLog.tasks || []).map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                      <span><strong>{t.task_name}</strong> — {t.task_description}</span>
                      <span className="uppercase font-bold text-emerald-700">{t.task_status}</span>
                    </div>
                  ))}
                </div>

                {executedLog.transition_status !== 'finalized' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50">
                    <label className="inline-flex items-center gap-2 font-semibold text-amber-900">
                      <input type="checkbox" checked={archiveSourceOnFinalize} onChange={(e) => setArchiveSourceOnFinalize(e.target.checked)} />
                      <span>Also mark source academic year ({preview?.sourceYear?.name}) as ARCHIVED upon finalization</span>
                    </label>
                    <button type="button" onClick={finalizeTransition} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">
                      Finalize Transition
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step > 0 && (
          <div className="pt-3 border-t border-slate-100 flex justify-between">
            <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Previous</button>
            {step < 6 && <button type="button" onClick={() => setStep((s) => Math.min(6, s + 1))} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Continue</button>}
          </div>
        )}
      </div>

      {/* Transition Audit History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-bold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-blue-600" /> Previous Year Transition Logs ({historyLogs.length})
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {historyLogs.length === 0 ? (
            <div className="p-6 text-center text-slate-500">No historical transitions executed yet.</div>
          ) : historyLogs.map((l) => (
            <div key={l.id} className="px-5 py-3 flex items-center justify-between">
              <div><strong>{l.source_year_name} → {l.destination_year_name}</strong> <span className="text-slate-500 ml-2">{formatDate(l.created_at)}</span></div>
              <span className="uppercase font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">{l.transition_status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AcademicYearTransitionPage;
