import React, { useState, useEffect, useCallback } from 'react';
import { FileSignature, History, CheckCircle2, Send, Users, CalendarClock } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FeeAgreementsInstallmentsPage({ mode = 'agreements' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ academicYears: [], branches: [], structures: [] });
  const [students, setStudents] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [form, setForm] = useState({
    studentId: '',
    feeStructureId: '',
    negotiatedAdmissionFee: 5000,
    negotiatedTuitionFee: 30000,
    otherAgreedCharges: 7000,
    concessionAmount: 8000,
    scholarshipAmount: 0,
    finalAgreedAmount: 42000,
    initialPaymentAmount: 12000,
    concessionReason: 'Principal discussion with parent during admission',
    installments: [
      { name: 'Initial Admission Installment', amount: 12000, dueDate: '2026-07-15', isInitialPayment: true },
      { name: 'Second Installment', amount: 15000, dueDate: '2026-10-15', isInitialPayment: false },
      { name: 'Final Installment', amount: 15000, dueDate: '2027-01-15', isInitialPayment: false },
    ],
  });
  const [reviseForm, setReviseForm] = useState({ finalAgreedAmount: '', concessionAmount: 0, changeReason: '' });

  const loadData = useCallback(async () => {
    try {
      const [rRes, stRes, agRes] = await Promise.all([
        apiClient.get('/fees/v2/reference-options'),
        apiClient.get('/students', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/fees/v2/agreements'),
      ]);
      const rData = rRes.data?.data || rRes.data || {};
      const stList = stRes.data?.data?.students || stRes.data?.data || [];
      setRefs(rData);
      setStudents(stList);
      const agList = agRes.data?.data || agRes.data || [];
      setAgreements(agList);
      if (!form.studentId && stList[0]?.id) setForm((p) => ({ ...p, studentId: stList[0].id }));
      if (!form.feeStructureId && rData.structures?.[0]?.id) setForm((p) => ({ ...p, feeStructureId: String(rData.structures[0].id) }));
    } catch {
      toast.error('Failed to load fee agreements workspace');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const inspectDetail = async (id) => {
    try {
      const res = await apiClient.get(`/fees/v2/agreements/${id}`);
      const d = res.data?.data || res.data;
      setSelectedDetail(d);
      setReviseForm({ finalAgreedAmount: d.agreement.final_agreed_amount, concessionAmount: d.agreement.concession_amount || 0, changeReason: '' });
    } catch {
      toast.error('Unable to load student fee ledger & version history');
    }
  };

  const handleSaveAgreement = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/fees/v2/agreements', {
        ...form,
        feeStructureId: form.feeStructureId ? Number(form.feeStructureId) : null,
        negotiatedAdmissionFee: Number(form.negotiatedAdmissionFee),
        negotiatedTuitionFee: Number(form.negotiatedTuitionFee),
        otherAgreedCharges: Number(form.otherAgreedCharges),
        concessionAmount: Number(form.concessionAmount),
        scholarshipAmount: Number(form.scholarshipAmount),
        finalAgreedAmount: Number(form.finalAgreedAmount),
        initialPaymentAmount: Number(form.initialPaymentAmount),
        installments: form.installments.map((it) => ({ ...it, amount: Number(it.amount) })),
      });
      const out = res.data?.data || {};
      toast.success(out.requiresChairmanApproval ? 'Agreement submitted for Chairman Concession Approval' : 'Student Fee Agreement Approved & Ledger Initialized');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Agreement validation failed');
    }
  };

  const handleWorkflow = async (id, action) => {
    try {
      await apiClient.post(`/fees/v2/agreements/${id}/workflow`, { action });
      toast.success(`Agreement transitioned (${action})`);
      loadData();
      if (selectedDetail?.agreement?.id === id) inspectDetail(id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Workflow action failed');
    }
  };

  const handleRevise = async (e) => {
    e.preventDefault();
    if (!selectedDetail?.agreement?.id) return;
    try {
      await apiClient.put(`/fees/v2/agreements/${selectedDetail.agreement.id}`, {
        finalAgreedAmount: Number(reviseForm.finalAgreedAmount),
        concessionAmount: Number(reviseForm.concessionAmount),
        changeReason: reviseForm.changeReason,
      });
      toast.success('Agreement revised & previous version preserved in audit history');
      inspectDetail(selectedDetail.agreement.id);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Revision failed');
    }
  };

  const titles = {
    agreements: 'Principal Student-Wise Fee Agreements',
    'individual-assign': 'Individual Student Fee Assignment',
    'admission-fees': 'Admission-Time Fee Negotiation & Assignment',
    installments: 'Student Installment Schedule Manager',
    'student-ledger': 'Student Financial Account & Version History Ledger',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{titles[mode] || 'Student Fee Agreements'}</h1>
          <p className="text-xs text-slate-500 mt-1">Record negotiated parent fee agreements alongside standard branch structures without altering historical receipts</p>
        </div>

        {['agreements', 'individual-assign', 'admission-fees'].includes(mode) && (
          <form onSubmit={handleSaveAgreement} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><FileSignature className="w-4 h-4 text-indigo-600" /> Create Student Fee Agreement (Principal / Chairman)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Student</label>
                <select required className="w-full rounded-lg border border-slate-300 px-3 py-2" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                  <option value="">Select student...</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.admission_number} — {s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Standard Branch Structure</label>
                <select className="w-full rounded-lg border border-slate-300 px-3 py-2" value={form.feeStructureId} onChange={(e) => setForm({ ...form, feeStructureId: e.target.value })}>
                  <option value="">Custom Negotiated Agreement</option>
                  {(refs.structures || []).map((st) => <option key={st.id} value={st.id}>{st.name} ({inr(st.total_amount)})</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Final Agreed Payable Amount (INR)</label>
                <input type="number" required className="w-full rounded-lg border border-slate-300 px-3 py-2 font-bold" value={form.finalAgreedAmount} onChange={(e) => setForm({ ...form, finalAgreedAmount: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Concession / Discount (INR)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={form.concessionAmount} onChange={(e) => setForm({ ...form, concessionAmount: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Initial Admission Payment (INR)</label>
                <input type="number" className="w-full rounded-lg border border-slate-300 px-3 py-2" value={form.initialPaymentAmount} onChange={(e) => setForm({ ...form, initialPaymentAmount: e.target.value })} />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Discussion / Concession Reason</label>
                <input className="w-full rounded-lg border border-slate-300 px-3 py-2" value={form.concessionReason} onChange={(e) => setForm({ ...form, concessionReason: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1"><CalendarClock className="w-4 h-4 text-indigo-600" /> Negotiated Installment Plan (Must equal Final Agreed Amount)</span>
                <button type="button" onClick={() => setForm({ ...form, installments: [...form.installments, { name: `Installment ${form.installments.length + 1}`, amount: 0, dueDate: '2027-02-15', isInitialPayment: false }] })} className="text-indigo-600">+ Add Installment</button>
              </div>
              {form.installments.map((inst, i) => (
                <div key={i} className="grid grid-cols-3 gap-2 text-xs">
                  <input className="rounded border border-slate-300 px-2.5 py-1.5" value={inst.name} onChange={(e) => { const n = [...form.installments]; n[i].name = e.target.value; setForm({ ...form, installments: n }); }} />
                  <input type="number" className="rounded border border-slate-300 px-2.5 py-1.5" value={inst.amount} onChange={(e) => { const n = [...form.installments]; n[i].amount = e.target.value; setForm({ ...form, installments: n }); }} />
                  <input type="date" className="rounded border border-slate-300 px-2.5 py-1.5" value={inst.dueDate} onChange={(e) => { const n = [...form.installments]; n[i].dueDate = e.target.value; setForm({ ...form, installments: n }); }} />
                </div>
              ))}
            </div>
            <button type="submit" className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Save Student Fee Agreement</button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2"><Users className="w-4 h-4 text-indigo-600" /> Active & Pending Fee Agreements</h2>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="p-2.5">Agreement #</th>
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Standard → Agreed</th>
                  <th className="p-2.5">Paid / Balance</th>
                  <th className="p-2.5">Workflow</th>
                  <th className="p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agreements.map((ag) => (
                  <tr key={ag.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-indigo-700">{ag.agreement_number}</td>
                    <td className="p-2.5 font-semibold">{ag.student_name}<div className="text-[10px] text-slate-500">{ag.admission_number} • {ag.branch_code}</div></td>
                    <td className="p-2.5">{inr(ag.original_fee_amount)} → <strong>{inr(ag.final_agreed_amount)}</strong></td>
                    <td className="p-2.5"><span className="text-emerald-700 font-bold">{inr(ag.total_paid)}</span> / <span className="text-rose-700 font-bold">{inr(ag.remaining_balance)}</span></td>
                    <td className="p-2.5 uppercase text-[10px] font-bold">{ag.workflow_status}</td>
                    <td className="p-2.5 flex flex-wrap gap-1">
                      <button onClick={() => inspectDetail(ag.id)} className="px-2 py-1 rounded bg-slate-100 text-slate-800 font-semibold">Ledger/History</button>
                      {ag.workflow_status === 'pending_approval' && (
                        <button onClick={() => handleWorkflow(ag.id, 'APPROVE')} className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                      )}
                      {ag.workflow_status === 'approved' && (
                        <button onClick={() => handleWorkflow(ag.id, 'SHARE_WITH_PARENT')} className="px-2 py-1 rounded bg-indigo-600 text-white font-semibold flex items-center gap-1"><Send className="w-3 h-3" /> Share</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!agreements.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No fee agreements recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2"><History className="w-4 h-4 text-amber-600" /> Agreement Revision & Installments</h2>
            {selectedDetail ? (
              <div className="space-y-4 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-900">{selectedDetail.agreement.student_name} ({selectedDetail.agreement.agreement_number})</div>
                  <div className="text-slate-600 mt-1">Version v{selectedDetail.agreement.version} • Payable: <strong>{inr(selectedDetail.agreement.final_agreed_amount)}</strong></div>
                </div>
                <div>
                  <p className="font-bold text-slate-700 mb-1.5">Installments</p>
                  <div className="space-y-1.5">
                    {(selectedDetail.installments || []).map((i) => (
                      <div key={i.id} className="flex justify-between p-2 rounded border border-slate-200">
                        <span>{i.installment_name || `#${i.installment_number}`} ({String(i.due_date).slice(0, 10)})</span>
                        <span className="font-bold">{inr(i.balance_amount)} due ({i.status})</span>
                      </div>
                    ))}
                  </div>
                </div>
                <form onSubmit={handleRevise} className="space-y-2 border-t border-slate-200 pt-3">
                  <p className="font-bold text-slate-700">Audited Agreement Amendment</p>
                  <input type="number" required placeholder="Revised Payable Amount" className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={reviseForm.finalAgreedAmount} onChange={(e) => setReviseForm({ ...reviseForm, finalAgreedAmount: e.target.value })} />
                  <input required placeholder="Mandatory written reason for revision..." className="w-full rounded border border-slate-300 px-2.5 py-1.5" value={reviseForm.changeReason} onChange={(e) => setReviseForm({ ...reviseForm, changeReason: e.target.value })} />
                  <button type="submit" className="w-full py-1.5 rounded bg-amber-600 text-white font-semibold">Record Audited Amendment</button>
                </form>
                {(selectedDetail.versions || []).length > 0 && (
                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <p className="font-bold text-slate-700">Change History</p>
                    {selectedDetail.versions.map((v) => (
                      <div key={v.id} className="p-2 rounded bg-slate-50 text-[11px]">v{v.version_number}: {inr(v.previous_amount)} → {inr(v.new_amount)} ({v.change_reason})</div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">Select any agreement row to inspect its version history, installments, or file an audited revision.</div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
