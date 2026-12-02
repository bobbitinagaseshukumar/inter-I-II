import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function EventsAttResultsCertGalleryPage({ mode = 'attendance' }) {
  const toast = useToast();
  const [results, setResults] = useState([]);
  const [certs, setCerts] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [regs, setRegs] = useState([]);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifiedData, setVerifiedData] = useState(null);

  const loadData = useCallback(async () => {
    try {
      if (mode === 'attendance') setRegs((await apiClient.get('/events/v2/registrations')).data?.data || []);
      else if (mode === 'results') setResults((await apiClient.get('/events/v2/results')).data?.data || []);
      else if (mode === 'certificates') setCerts((await apiClient.get('/events/v2/certificates')).data?.data || []);
      else if (mode === 'gallery') setGallery((await apiClient.get('/events/v2/gallery')).data?.data || []);
    } catch {
      toast.error('Failed to load records');
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const markPresent = async (r) => {
    try {
      await apiClient.post(`/events/v2/events/${r.event_id}/attendance`, { entries: [{ studentId: r.student_id, attendanceStatus: 'present' }] });
      toast.success('Event attendance recorded cleanly (academic attendance untouched)');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Attendance failed');
    }
  };

  const issueCert = async (r) => {
    try {
      await apiClient.post(`/events/v2/events/${r.event_id}/certificates`, { studentId: r.student_id, awardCategory: 'Participation' });
      toast.success('Verifiable certificate issued');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Issuance blocked (verify attendance first)');
    }
  };

  const checkVerify = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.get(`/events/v2/certificates/verify/${verifyCode.trim()}`);
      setVerifiedData(res.data?.data || null);
    } catch {
      setVerifiedData({ invalid: true });
    }
  };

  const titles = {
    attendance: 'Event Attendance Check-In (Isolated from Academic Ledger)',
    results: 'Official Event Results & Winners',
    certificates: 'Verifiable Certificate Issuance & Public Verification',
    gallery: 'Consent-Gated Event Photo & Media Gallery',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Participation & Credentials</span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
        </div>

        {mode === 'attendance' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {regs.map((r) => (
              <div key={r.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                <div><div className="font-bold text-slate-900">{r.student_name}</div><div className="text-slate-500">{r.event_title} • Status: {r.status}</div></div>
                <div className="flex gap-1.5">
                  <button onClick={() => markPresent(r)} className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold">Mark Present</button>
                  <button onClick={() => issueCert(r)} className="px-3 py-1 rounded bg-blue-600 text-white font-semibold">Issue Certificate</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {mode === 'results' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5 text-xs">
            {results.map((res) => (
              <div key={res.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                <div><div className="font-bold text-slate-900">{res.position_label} — {res.participant_name}</div><div className="text-slate-500">{res.event_title} • Score: {res.score ?? 'N/A'}</div></div>
                <span className="px-2 py-0.5 rounded bg-slate-100 font-bold uppercase">{res.status}</span>
              </div>
            ))}
            {!results.length && <p className="text-slate-400 py-8 text-center">No results recorded yet.</p>}
          </div>
        )}

        {mode === 'certificates' && (
          <div className="space-y-4 text-xs">
            <form onSubmit={checkVerify} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap gap-2 items-center">
              <input value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} placeholder="Enter Certificate No or Verification Code (VER-...)" className="flex-1 min-w-[220px] px-3 py-2 border border-slate-200 rounded-xl" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Verify Authenticity</button>
              {verifiedData && (
                <div className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 mt-1">
                  {verifiedData.invalid ? 'Invalid or unknown certificate code.' : `VALID: ${verifiedData.certificate_number} • ${verifiedData.student_name} • ${verifiedData.event_title} (${verifiedData.award_category})`}
                </div>
              )}
            </form>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2.5">
              {certs.map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                  <div><div className="font-bold text-slate-900">{c.certificate_number} • {c.student_name}</div><div className="text-slate-500">{c.event_title} • Code: {c.verification_code}</div></div>
                  <span className="text-emerald-700 font-bold">{c.award_category}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'gallery' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {gallery.map((g) => (
              <div key={g.id} className="p-3 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900">{g.event_title}</div>
                <div className="text-slate-500 mt-1">{g.caption || g.file_url} • {g.is_published ? 'Published' : 'Draft / Private'}</div>
              </div>
            ))}
            {!gallery.length && <p className="text-slate-400 py-8 text-center col-span-full">No event gallery uploads yet.</p>}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
