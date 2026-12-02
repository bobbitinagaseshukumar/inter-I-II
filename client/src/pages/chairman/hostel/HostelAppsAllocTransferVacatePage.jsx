import React, { useState, useEffect, useCallback } from 'react';
import { Users, CheckSquare, FileCheck } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function HostelAppsAllocTransferVacatePage({ mode = 'applications' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ hostels: [], rooms: [], beds: [] });
  const [apps, setApps] = useState([]);
  const [allocs, setAllocs] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [vacating, setVacating] = useState([]);
  const [allocForm, setAllocForm] = useState({ application_id: '', student_id: '', bed_id: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, apRes, alRes, trRes, vcRes] = await Promise.all([
        apiClient.get('/hostel/v2/reference-options'),
        apiClient.get('/hostel/v2/applications'),
        apiClient.get('/hostel/v2/allocations'),
        apiClient.get('/hostel/v2/transfers'),
        apiClient.get('/hostel/v2/vacating'),
      ]);
      setRefs(rfRes.data?.data || { hostels: [], rooms: [], beds: [] });
      setApps(apRes.data?.data || []);
      setAllocs(alRes.data?.data || []);
      setTransfers(trRes.data?.data || []);
      setVacating(vcRes.data?.data || []);
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load hostel allocation records');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleReviewApp = async (appId, decision) => {
    try {
      await apiClient.post(`/hostel/v2/applications/${appId}/review`, { decision });
      toast?.success(`Application marked ${decision}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Application review failed');
    }
  };

  const handleAllocateBed = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/allocations', {
        ...allocForm,
        application_id: allocForm.application_id || null,
      });
      toast?.success('Bed allocated & room occupancy synchronized!');
      setAllocForm({ application_id: '', student_id: '', bed_id: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Bed allocation failed');
    }
  };

  const handleTransferDecision = async (reqId, decision) => {
    try {
      await apiClient.post(`/hostel/v2/transfers/${reqId}/decision`, { decision });
      toast?.success(`Transfer request ${decision}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Transfer update failed');
    }
  };

  const handleVacateProcess = async (vacId, action) => {
    try {
      await apiClient.post(`/hostel/v2/vacating/${vacId}/process`, {
        action,
        room_inspected: true,
        property_returned: true,
        dues_cleared: true,
      });
      toast?.success(`Vacating clearance ${action}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Vacating process failed');
    }
  };

  const availableBeds = (refs.beds || []).filter((b) => b.status === 'available');

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" />
            Hostel Applications, Bed Allocations, Transfers & Vacating ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Verify eligibility, approve applications, lock race-safe bed allocations, process transfers, and clear checkout vacating.
          </p>
        </div>

        <form onSubmit={handleAllocateBed} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-sm">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Approved Application</label>
            <select
              value={allocForm.application_id}
              onChange={(e) => {
                const chosen = apps.find((a) => a.id === e.target.value);
                setAllocForm((p) => ({ ...p, application_id: e.target.value, student_id: chosen?.student_id || p.student_id }));
              }}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="">Manual Student ID / Optional App</option>
              {apps.filter((a) => a.status === 'approved').map((a) => (
                <option key={a.id} value={a.id}>{a.application_number} — {a.student_name} ({a.preferred_room_type})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Student Profile UUID</label>
            <input required value={allocForm.student_id} onChange={(e) => setAllocForm({ ...allocForm, student_id: e.target.value })} placeholder="Student UUID" className="w-full border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Available Bed</label>
            <select required value={allocForm.bed_id} onChange={(e) => setAllocForm({ ...allocForm, bed_id: e.target.value })} className="w-full border rounded-lg px-3 py-2">
              <option value="">Select Available Bed</option>
              {availableBeds.map((b) => <option key={b.id} value={b.id}>{b.bed_code} ({b.bed_type})</option>)}
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Allocate Bed</button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><CheckSquare className="w-4 h-4 text-indigo-600" /> Student Hostel Applications</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 px-3">App #</th>
                <th className="py-2 px-3">Student (Gender)</th>
                <th className="py-2 px-3">Preferred Hostel & Room Type</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apps.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-3 font-mono text-xs">{a.application_number}</td>
                  <td className="py-2 px-3">{a.student_name} ({a.admission_number} · {a.gender || 'N/A'})</td>
                  <td className="py-2 px-3">{a.preferred_hostel_name || 'Any'} · {a.preferred_room_type}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{a.status}</span></td>
                  <td className="py-2 px-3 flex flex-wrap gap-1.5">
                    {['pending', 'under_review', 'forwarded_to_principal'].includes(a.status) && (
                      <>
                        <button onClick={() => handleReviewApp(a.id, 'approved')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Approve</button>
                        <button onClick={() => handleReviewApp(a.id, 'waitlisted')} className="px-2 py-1 bg-amber-500 text-white rounded text-xs">Waitlist</button>
                        <button onClick={() => handleReviewApp(a.id, 'rejected')} className="px-2 py-1 bg-rose-600 text-white rounded text-xs">Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><FileCheck className="w-4 h-4 text-emerald-600" /> Resident Allocations & Room Profiles</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="py-2 px-3">Alloc #</th>
                <th className="py-2 px-3">Resident</th>
                <th className="py-2 px-3">Hostel / Block / Room / Bed</th>
                <th className="py-2 px-3">Allocated On</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allocs.map((al) => (
                <tr key={al.id}>
                  <td className="py-2 px-3 font-mono text-xs">{al.allocation_number}</td>
                  <td className="py-2 px-3 font-medium">{al.student_name} ({al.admission_number})</td>
                  <td className="py-2 px-3">{al.hostel_name} · {al.block_name} · Rm {al.room_number} · Bed {al.bed_number}</td>
                  <td className="py-2 px-3">{String(al.allocation_date || '').slice(0, 10)}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs">{al.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3">Room / Hostel Transfer Requests</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase">
                <tr><th className="py-2 px-2">Student</th><th className="py-2 px-2">Reason</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 px-2">{t.student_name}</td>
                    <td className="py-2 px-2 text-xs">{t.reason}</td>
                    <td className="py-2 px-2 text-xs">{t.status}</td>
                    <td className="py-2 px-2 flex gap-1">
                      {t.status !== 'approved' && t.status !== 'rejected' && (
                        <>
                          <button onClick={() => handleTransferDecision(t.id, 'approved')} className="px-2 py-1 bg-indigo-600 text-white rounded text-xs">Approve</button>
                          <button onClick={() => handleTransferDecision(t.id, 'rejected')} className="px-2 py-1 bg-rose-600 text-white rounded text-xs">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="font-semibold text-slate-900 mb-3">Vacating & Clearance Queue</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase">
                <tr><th className="py-2 px-2">Student</th><th className="py-2 px-2">Hostel</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Clearance</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vacating.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2 px-2">{v.student_name}</td>
                    <td className="py-2 px-2 text-xs">{v.hostel_name}</td>
                    <td className="py-2 px-2 text-xs">{v.status}</td>
                    <td className="py-2 px-2">
                      {v.status !== 'completed' && v.status !== 'rejected' && (
                        <button onClick={() => handleVacateProcess(v.id, 'completed')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Complete & Free Bed</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
