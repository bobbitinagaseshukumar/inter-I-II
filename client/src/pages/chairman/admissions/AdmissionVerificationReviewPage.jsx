import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FileCheck2, CheckCircle2, XCircle, HelpCircle, Calendar, Download, ArrowLeft, Shield } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

export const AdmissionVerificationReviewPage = ({ mode = 'verification' }) => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [dossier, setDossier] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [interviewForm, setInterviewForm] = useState({ interviewDate: new Date().toISOString().slice(0, 10), interviewTime: '10:30', location: 'Principal Boardroom', remarks: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'review' && applicationId) {
        const res = await apiClient.get(`/admissions/applications/${applicationId}`);
        setDossier(res?.data || null);
      } else if (mode === 'interviews') {
        const [intRes, appRes] = await Promise.all([
          apiClient.get('/admissions/interviews'),
          apiClient.get('/admissions/applications?limit=40'),
        ]);
        setInterviews(intRes?.data || []);
        setQueue(appRes?.data?.applications || []);
      } else {
        const res = await apiClient.get(
          mode === 'pending-verification'
            ? '/admissions/applications?verificationStatus=PENDING&limit=40'
            : '/admissions/applications?limit=40'
        );
        const rows = res?.data?.applications || [];
        setQueue(rows);
        if (rows[0] && !dossier) {
          const d = await apiClient.get(`/admissions/applications/${rows[0].id}`);
          setDossier(d?.data || null);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load verification workspace' });
    } finally {
      setLoading(false);
    }
  }, [mode, applicationId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectApplication = async (id) => {
    try {
      const d = await apiClient.get(`/admissions/applications/${id}`);
      setDossier(d?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load dossier' });
    }
  };

  const handleDocVerify = async (docId, verificationStatus) => {
    try {
      if (verificationStatus !== 'VERIFIED' && !remarks.trim()) {
        setNotice({ type: 'error', message: 'Please enter verification remarks / reason before rejecting or requesting resubmission.' });
        return;
      }
      await apiClient.post(`/admissions/documents/${docId}/verify`, { verificationStatus, remarks });
      setNotice({ type: 'success', message: `Document marked ${verificationStatus}.` });
      setRemarks('');
      if (dossier?.application?.id) selectApplication(dossier.application.id);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Document update failed' });
    }
  };

  const handleSignedDownload = async (docId) => {
    try {
      const res = await apiClient.get(`/admissions/documents/${docId}/download`);
      setNotice({
        type: 'success',
        message: `Private signed token generated for "${res?.data?.originalFilename}" (expires ${String(res?.data?.expiresAt).slice(11, 19)} UTC).`,
      });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to generate secure download' });
    }
  };

  const handleDecision = async (actionPath, payload = {}) => {
    try {
      await apiClient.post(
        `/admissions/applications/${dossier.application.id}/${actionPath}`,
        payload,
        { headers: { 'Idempotency-Key': `${actionPath}-${dossier.application.id}-${Date.now()}` } }
      );
      setNotice({ type: 'success', message: `Application decision (${actionPath}) recorded.` });
      selectApplication(dossier.application.id);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Action blocked by policy' });
    }
  };

  const handleScheduleInterview = async (e, targetAppId) => {
    e.preventDefault();
    try {
      await apiClient.post(`/admissions/applications/${targetAppId}/interview`, interviewForm);
      setNotice({ type: 'success', message: 'Interview scheduled and applicant notified.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to schedule interview' });
    }
  };

  if (mode === 'interviews') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Admission Management • Selection Board"
          title="Interview Management & Evaluation Desk"
          subtitle="Schedule selection interviews, track candidate attendance, and record panel evaluation scores."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Scheduled Interviews ({interviews.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2">Application</th>
                  <th className="px-3 py-2">Applicant</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">Venue / Link</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Evaluate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {interviews.map((iv) => (
                  <tr key={iv.id}>
                    <td className="px-3 py-2 font-mono font-semibold text-blue-700">{iv.application_number}</td>
                    <td className="px-3 py-2 font-semibold">{iv.applicant_name} ({iv.branch_code})</td>
                    <td className="px-3 py-2">{String(iv.interview_date).slice(0, 10)} · {iv.interview_time}</td>
                    <td className="px-3 py-2">{iv.location || iv.venue_or_link}</td>
                    <td className="px-3 py-2 font-bold">{iv.score ?? '—'}</td>
                    <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold text-[10px]">{iv.interview_status || 'SCHEDULED'}</span></td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiClient.patch(`/admissions/interviews/${iv.id}`, { interviewStatus: 'COMPLETED', score: 88, recommendation: 'RECOMMENDED' });
                          setNotice({ type: 'success', message: 'Interview scored cleanly.' });
                          loadData();
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold text-[11px]"
                      >
                        Mark Complete & Recommend
                      </button>
                    </td>
                  </tr>
                ))}
                {!interviews.length && <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">No interviews scheduled yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const app = dossier?.application;

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Admission Management • Verification & Review"
        title={mode === 'review' ? `Application Dossier ${app?.application_number || ''}` : 'Document Verification & Review Workspace'}
        subtitle="Verify private uploaded certificates securely, enforce mandatory rules, request corrections, or adjudicate admission offers."
        actions={
          mode === 'review' ? (
            <button type="button" onClick={() => navigate(-1)} className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold inline-flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : null
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <div className={`grid grid-cols-1 ${mode === 'review' ? '' : 'lg:grid-cols-12'} gap-5`}>
        {mode !== 'review' && (
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2 max-h-[650px] overflow-y-auto">
            <h3 className="text-xs font-bold uppercase text-slate-500 px-1">Applications Queue ({queue.length})</h3>
            {queue.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => selectApplication(q.id)}
                className={`w-full text-left p-3 rounded-xl border text-xs transition ${
                  app?.id === q.id ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{q.applicant_name}</span>
                  <span className="text-blue-700 font-mono">{q.branch_code}</span>
                </div>
                <div className="flex justify-between mt-1 text-[11px] text-slate-500">
                  <span>{q.application_number}</span>
                  <span>{q.verified_docs || 0}/{q.total_docs || 0} verified</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className={`${mode === 'review' ? '' : 'lg:col-span-8'} space-y-5`}>
          {loading && !app ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">Loading applicant dossier...</div>
          ) : !app ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">Select an application from the queue to inspect.</div>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs text-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="font-mono text-blue-700 font-bold">{app.application_number}</span>
                    <h2 className="text-lg font-bold text-slate-900">{app.applicant_name}</h2>
                    <p className="text-slate-500">
                      Branch: <strong>{app.allocated_branch_code || app.first_branch_code}</strong> · {app.academic_year_name} · Marks: <strong>{app.tenth_gpa_or_marks || app.previous_percentage}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleDecision('shortlist')} className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-semibold">Shortlist</button>
                    <button type="button" onClick={() => handleDecision('approve')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Approve</button>
                    <button
                      type="button"
                      onClick={() => handleDecision('request-correction', { instructions: remarks || 'Please upload a legible marks document.' })}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-semibold"
                    >
                      Request Correction
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!remarks.trim()) return setNotice({ type: 'error', message: 'Enter rejection reason in remarks below first.' });
                        handleDecision('reject', { reason: remarks });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl">
                  <div><span className="text-slate-400 block">Phone / Email</span><strong>{app.applicant_phone} · {app.applicant_email || '—'}</strong></div>
                  <div><span className="text-slate-400 block">Parent / Guardian</span><strong>{app.father_name} ({app.father_phone})</strong></div>
                  <div><span className="text-slate-400 block">Previous School</span><strong>{app.tenth_school_name || app.previous_institution} ({app.tenth_board})</strong></div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Reviewer Remarks / Rejection or Correction Reason</label>
                  <input
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter verification note, correction instructions, or rejection reason..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              {/* Uploaded Private Documents Workspace */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600" /> Private Uploaded Documents ({dossier.documents?.length || 0})
                </h3>
                {(dossier.documents || []).map((doc) => (
                  <div key={doc.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{doc.document_type} — {doc.original_filename}</p>
                      <p className="text-[11px] text-slate-500">
                        {doc.mime_type} · {doc.file_size_kb || 1} KB · Status: <strong className={doc.verification_status === 'VERIFIED' ? 'text-emerald-700' : 'text-amber-700'}>{doc.verification_status}</strong>
                      </p>
                      {doc.rejection_reason && <p className="text-[11px] text-rose-600 mt-0.5">Note: {doc.rejection_reason}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => handleSignedDownload(doc.id)} className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center gap-1">
                        <Download className="w-3 h-3" /> Secure Access
                      </button>
                      <button type="button" onClick={() => handleDocVerify(doc.id, 'VERIFIED')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">Verify</button>
                      <button type="button" onClick={() => handleDocVerify(doc.id, 'RESUBMISSION_REQUIRED')} className="px-2.5 py-1 rounded bg-amber-500 text-white font-semibold">Resubmit</button>
                      <button type="button" onClick={() => handleDocVerify(doc.id, 'REJECTED')} className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold">Reject</button>
                    </div>
                  </div>
                ))}
                {!dossier.documents?.length && <p className="text-slate-400">No documents uploaded on this application.</p>}
              </div>

              {/* Schedule Interview Inline Box */}
              <form onSubmit={(e) => handleScheduleInterview(e, app.id)} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Calendar className="w-4 h-4 text-blue-600" /> Schedule Admission Interview</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input type="date" value={interviewForm.interviewDate} onChange={(e) => setInterviewForm({ ...interviewForm, interviewDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                  <input type="time" value={interviewForm.interviewTime} onChange={(e) => setInterviewForm({ ...interviewForm, interviewTime: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
                  <input value={interviewForm.location} onChange={(e) => setInterviewForm({ ...interviewForm, location: e.target.value })} placeholder="Room / Meet URL" className="px-3 py-2 rounded-lg border border-slate-200" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Schedule Interview & Notify Applicant</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdmissionVerificationReviewPage;
