import React, { useState, useEffect, useCallback } from 'react';
import { Building, Shield, Clock, Wallet } from 'lucide-react';
import apiClient from '../../api/client';
import { PageTransition } from '../../components/common/PageTransition';
import { useToast } from '../../hooks';

export default function PortalHostelWorkspace({ role = 'student' }) {
  const toast = useToast();
  const [myData, setMyData] = useState(null);
  const [refs, setRefs] = useState({ hostels: [], settings: null });
  const [appForm, setAppForm] = useState({ preferred_hostel_id: '', preferred_room_type: 'double', parent_contact: '', special_requests: '' });
  const [outForm, setOutForm] = useState({ outpass_type: 'day_outing', departure_at: '', expected_return_at: '', destination: '', reason: '' });
  const [cmpForm, setCmpForm] = useState({ hostel_category: 'Room Maintenance', subject: '', description: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, myRes] = await Promise.all([
        apiClient.get('/hostel/v2/reference-options'),
        apiClient.get('/hostel/v2/my-overview'),
      ]);
      const rf = rfRes.data?.data || { hostels: [] };
      setRefs(rf);
      setMyData(myRes.data?.data || {});
      setAppForm((p) => ({ ...p, preferred_hostel_id: p.preferred_hostel_id || rf.hostels?.[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load hostel portal');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApply = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/applications', appForm);
      toast?.success('Hostel accommodation application submitted!');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Hostel application failed');
    }
  };

  const handleOutpassRequest = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/outpasses', outForm);
      toast?.success('Outpass request submitted for parent consent & warden review!');
      setOutForm({ outpass_type: 'day_outing', departure_at: '', expected_return_at: '', destination: '', reason: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not submit outpass request');
    }
  };

  const handleParentConsent = async (outId, action) => {
    try {
      await apiClient.post(`/hostel/v2/outpasses/${outId}/action`, { action });
      toast?.success(`Parent consent updated: ${action}`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not record parent consent');
    }
  };

  const handleComplaint = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/hostel/v2/complaints', cmpForm);
      toast?.success('Hostel complaint submitted.');
      setCmpForm({ hostel_category: 'Room Maintenance', subject: '', description: '' });
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to submit complaint');
    }
  };

  if (role === 'parent') {
    const children = myData?.children || [];
    return (
      <PageTransition>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Parent Hostel Oversight & Outpass Consent Portal</h1>
            <p className="text-sm text-slate-600">View your child&apos;s room allocation, hostel fees, emergency contacts & approve/reject outpasses.</p>
          </div>
          {children.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600">No linked student profile found.</div>
          ) : (
            children.map((ch) => (
              <div key={ch.student_id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <h2 className="font-semibold text-slate-900">{ch.student_name} ({ch.admission_number})</h2>
                {ch.active_allocation ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm">
                    <strong>Active Room:</strong> {ch.active_allocation.hostel_name} · {ch.active_allocation.block_name} · Room {ch.active_allocation.room_number} (Bed {ch.active_allocation.bed_number})
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Not currently residing in a college hostel.</p>
                )}

                <div className="overflow-x-auto">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">Outpass Consent Requests</h3>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr><th className="py-2 px-2">Pass #</th><th className="py-2 px-2">Destination</th><th className="py-2 px-2">Consent</th><th className="py-2 px-2">Status</th><th className="py-2 px-2">Decision</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(ch.outpasses || []).map((op) => (
                        <tr key={op.id}>
                          <td className="py-2 px-2 font-mono text-xs">{op.outpass_number}</td>
                          <td className="py-2 px-2">{op.destination} ({op.outpass_type})</td>
                          <td className="py-2 px-2">{op.parent_consent_status}</td>
                          <td className="py-2 px-2">{op.status}</td>
                          <td className="py-2 px-2 flex gap-1.5">
                            {op.parent_consent_status === 'pending' && (
                              <>
                                <button onClick={() => handleParentConsent(op.id, 'parent_approved')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Approve Consent</button>
                                <button onClick={() => handleParentConsent(op.id, 'parent_rejected')} className="px-2 py-1 bg-rose-600 text-white rounded text-xs">Deny</button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building className="w-6 h-6 text-indigo-600" /> Hostel & Accommodation Workspace ({role.replaceAll('_', ' ')})
          </h1>
          <p className="text-sm text-slate-600">
            Room allocation, mess menu, hostel fee dues, outpass applications & hostel support tickets.
          </p>
        </div>

        {myData?.active_allocation && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm text-emerald-950 flex flex-wrap justify-between gap-2">
            <div>
              <strong>Assigned Accommodation:</strong> {myData.active_allocation.hostel_name} · {myData.active_allocation.block_name} · Room {myData.active_allocation.room_number} · Bed {myData.active_allocation.bed_number}
            </div>
            <div className="text-xs font-mono">{myData.active_allocation.allocation_number}</div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleApply} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Apply for Hostel Accommodation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={appForm.preferred_hostel_id} onChange={(e) => setAppForm({ ...appForm, preferred_hostel_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Hostel Building</option>
                {refs.hostels?.map((h) => <option key={h.id} value={h.id}>{h.hostel_name} ({h.gender_eligibility})</option>)}
              </select>
              <select value={appForm.preferred_room_type} onChange={(e) => setAppForm({ ...appForm, preferred_room_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="three_sharing">Three Sharing</option>
                <option value="four_sharing">Four Sharing</option>
              </select>
              <input required placeholder="Parent Phone" value={appForm.parent_contact} onChange={(e) => setAppForm({ ...appForm, parent_contact: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Special Needs / Requests" value={appForm.special_requests} onChange={(e) => setAppForm({ ...appForm, special_requests: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Submit Application</button>
          </form>

          <form onSubmit={handleOutpassRequest} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Clock className="w-4 h-4 text-amber-600" /> Request Hostel Outpass / Leave Permission</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select value={outForm.outpass_type} onChange={(e) => setOutForm({ ...outForm, outpass_type: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="day_outing">Day Outing</option>
                <option value="overnight">Overnight</option>
                <option value="weekend">Weekend Home Visit</option>
                <option value="emergency">Emergency</option>
              </select>
              <input required placeholder="Destination" value={outForm.destination} onChange={(e) => setOutForm({ ...outForm, destination: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="datetime-local" value={outForm.departure_at} onChange={(e) => setOutForm({ ...outForm, departure_at: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="datetime-local" value={outForm.expected_return_at} onChange={(e) => setOutForm({ ...outForm, expected_return_at: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required placeholder="Reason" value={outForm.reason} onChange={(e) => setOutForm({ ...outForm, reason: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Request Outpass</button>
          </form>
        </div>

        <form onSubmit={handleComplaint} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 items-center text-sm">
          <select value={cmpForm.hostel_category} onChange={(e) => setCmpForm({ ...cmpForm, hostel_category: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="Room Maintenance">Room Maintenance</option>
            <option value="Water / Electricity">Water / Electricity</option>
            <option value="Food / Mess Hygiene">Food / Mess Hygiene</option>
            <option value="Security Concern">Security Concern</option>
          </select>
          <input required placeholder="Subject" value={cmpForm.subject} onChange={(e) => setCmpForm({ ...cmpForm, subject: e.target.value })} className="border rounded-lg px-3 py-2" />
          <input required placeholder="Details" value={cmpForm.description} onChange={(e) => setCmpForm({ ...cmpForm, description: e.target.value })} className="border rounded-lg px-3 py-2" />
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium flex items-center justify-center gap-1"><Shield className="w-4 h-4" /> File Complaint</button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><Wallet className="w-4 h-4 text-sky-600" /> My Applications, Outpasses & Published Mess Menus</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Applications ({myData?.applications?.length ?? 0})</h3>
              {(myData?.applications || []).map((a) => <div key={a.id} className="py-1 border-b text-xs">{a.application_number}: {a.status}</div>)}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Outpasses ({myData?.outpasses?.length ?? 0})</h3>
              {(myData?.outpasses || []).map((o) => <div key={o.id} className="py-1 border-b text-xs">{o.outpass_number}: Consent={o.parent_consent_status} · {o.status}</div>)}
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Published Mess Menus</h3>
              {(myData?.menus || []).slice(0, 6).map((m) => <div key={m.id} className="py-1 border-b text-xs"><strong>{m.meal_type}:</strong> {m.menu_items}</div>)}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
