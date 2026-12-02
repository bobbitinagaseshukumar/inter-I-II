import React, { useState, useEffect, useCallback } from 'react';
import {
  User, ShieldCheck, KeyRound, FileText, Download, Printer,
  CheckCircle2, Clock, GraduationCap, Users, LogOut, Edit3
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../hooks';
import { Button } from '../../components/ui/Button/Button';
import { ChangePasswordModal } from '../../components/auth/ChangePasswordModal';

/**
 * Unified Profile, Documents, Profile Correction Requests & Account Security Settings Page
 * Connected cleanly to /api/v1/portal/* with strict role and parent-child ownership enforcement.
 */
export default function PortalProfileSettingsPage({ portalMode = 'student', initialSection = 'profile' }) {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const toast = useToast();
  const [section, setSection] = useState(initialSection);
  const [profileData, setProfileData] = useState(null);
  const [secData, setSecData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [corrForm, setCorrForm] = useState({
    fieldCategory: 'contact',
    fieldName: 'primary_phone',
    newValue: '',
    reason: '',
  });

  const [prefs, setPrefs] = useState({
    emailAlerts: true,
    smsAlerts: true,
    attendanceAlerts: true,
    feeReminders: true,
    examAlerts: true,
    assignmentAlerts: true,
    circularAlerts: true,
    eventAlerts: true,
  });

  useEffect(() => {
    setSection(initialSection);
    if (initialSection === 'logout') {
      logout?.();
    }
  }, [initialSection, logout]);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [apiClient.get('/portal/security').catch(() => null)];
      if (portalMode === 'student' || portalMode === 'parent') {
        requests.unshift(apiClient.get('/portal/profile').catch(() => null));
      } else {
        requests.unshift(Promise.resolve(null));
      }
      const [profRes, secRes] = await Promise.all(requests);
      if (profRes?.data?.data) setProfileData(profRes.data.data);
      if (secRes?.data?.data) {
        setSecData(secRes.data.data);
        const p = secRes.data.data.preferences || {};
        setPrefs({
          emailAlerts: p.email_alerts ?? true,
          smsAlerts: p.sms_alerts ?? true,
          attendanceAlerts: p.attendance_alerts ?? true,
          feeReminders: p.fee_reminders ?? true,
          examAlerts: p.exam_alerts ?? true,
          assignmentAlerts: p.assignment_alerts ?? true,
          circularAlerts: p.circular_alerts ?? true,
          eventAlerts: p.event_alerts ?? true,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [portalMode]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const submitCorrectionRequest = async (e) => {
    e.preventDefault();
    if (!corrForm.newValue.trim()) return toast.error('Enter the proposed new value');
    try {
      await apiClient.post('/portal/profile-change-requests', {
        studentId: profileData?.student?.id || null,
        fieldCategory: corrForm.fieldCategory,
        proposedChanges: { [corrForm.fieldName]: corrForm.newValue.trim() },
        reason: corrForm.reason,
      });
      toast.success('Profile correction request submitted for Principal review');
      setCorrForm((p) => ({ ...p, newValue: '', reason: '' }));
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to submit correction request');
    }
  };

  const handleDownloadDoc = async (docId) => {
    try {
      const res = await apiClient.get(`/students/documents/${docId}/download`);
      const url = res.data?.data?.signedUrl || res.data?.data?.file_url;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else toast.info('Private file access token issued cleanly.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unauthorized or unavailable document');
    }
  };

  const handleSavePrefs = async () => {
    try {
      await apiClient.put('/portal/preferences', prefs);
      toast.success('Notification preferences persisted cleanly');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save preferences');
    }
  };

  const handleRevokeSessions = async () => {
    try {
      await apiClient.post('/portal/security/revoke-sessions');
      toast.success('All active refresh tokens invalidated cleanly');
      loadWorkspace();
    } catch {
      toast.error('Failed to revoke active sessions');
    }
  };

  const stu = profileData?.student;
  const displayName = stu ? `${stu.first_name || ''} ${stu.last_name || ''}`.trim() : user?.name || 'Portal Member';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block mb-1">
            {portalMode.toUpperCase()} ACCOUNT & GOVERNANCE
          </span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {section === 'documents'
              ? 'Authorized Student Documents & ID Card'
              : section === 'settings' || section === 'login-history'
              ? 'Security Settings, Sessions & Login History'
              : portalMode === 'parent'
              ? 'Child & Guardian Institutional Profile'
              : 'My Institutional Profile & Correction Requests'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'profile', label: 'Profile', icon: User },
            ...(portalMode === 'student' || portalMode === 'parent' ? [{ id: 'documents', label: 'Documents & ID', icon: FileText }] : []),
            { id: 'settings', label: 'Security & History', icon: ShieldCheck },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSection(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                section === t.id || (section === 'login-history' && t.id === 'settings')
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading && <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">Loading profile & security workspace...</div>}

      {!loading && section === 'profile' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{displayName}</h2>
                <p className="text-xs text-slate-500">{user?.email || stu?.college_email || stu?.personal_email}</p>
                {stu && (
                  <p className="text-xs text-slate-600 mt-1">
                    Admission No: <strong className="font-mono">{stu.admission_number}</strong> • Roll: <strong className="font-mono">{stu.enrollment_roll_number || stu.roll_number || '—'}</strong> • Status: <span className="font-bold text-emerald-700">{stu.status}</span>
                  </p>
                )}
              </div>
            </div>

            {stu ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5"><GraduationCap className="w-4 h-4 text-blue-600" /> Official Academic Records (Locked)</div>
                  <div><strong>Academic Year:</strong> {stu.academic_year_name || 'Current'}</div>
                  <div><strong>Branch / Year / Section:</strong> {stu.branch_name || stu.branch_code} • {stu.year_name} • {stu.section_code || stu.section_name}</div>
                  <div><strong>Date of Birth:</strong> {stu.date_of_birth ? String(stu.date_of_birth).slice(0, 10) : '—'}</div>
                  <div><strong>Blood Group:</strong> {stu.blood_group || '—'}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5"><Users className="w-4 h-4 text-indigo-600" /> Contact & Guardian Details</div>
                  <div><strong>Primary Phone:</strong> {stu.primary_phone || '—'}</div>
                  <div><strong>Emergency Contact:</strong> {stu.emergency_contact || '—'}</div>
                  <div><strong>Present Address:</strong> {stu.present_address || '—'}</div>
                  <div><strong>Permanent Address:</strong> {stu.permanent_address || '—'}</div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">Logged in as {user?.email} ({user?.role}).</div>
            )}
          </div>

          {stu && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={submitCorrectionRequest} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Edit3 className="w-4 h-4 text-blue-600" /> Request Contact / Address Correction</h3>
                <p className="text-[11px] text-slate-500">Submitted → Under Review → Approved by Principal/Admin updates canonical student record automatically.</p>
                <div className="grid grid-cols-2 gap-2">
                  <select value={corrForm.fieldCategory} onChange={(e) => setCorrForm((p) => ({ ...p, fieldCategory: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                    <option value="contact">Contact Details</option>
                    <option value="address">Address Update</option>
                    <option value="emergency">Emergency Contact</option>
                  </select>
                  <select value={corrForm.fieldName} onChange={(e) => setCorrForm((p) => ({ ...p, fieldName: e.target.value }))} className="px-3 py-2 border border-slate-200 rounded-xl">
                    <option value="primary_phone">Primary Phone</option>
                    <option value="personal_email">Personal Email</option>
                    <option value="present_address">Present Address</option>
                    <option value="permanent_address">Permanent Address</option>
                    <option value="emergency_contact">Emergency Phone</option>
                    <option value="blood_group">Blood Group</option>
                  </select>
                </div>
                <input value={corrForm.newValue} onChange={(e) => setCorrForm((p) => ({ ...p, newValue: e.target.value }))} placeholder="Proposed new value..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
                <textarea value={corrForm.reason} onChange={(e) => setCorrForm((p) => ({ ...p, reason: e.target.value }))} rows={2} placeholder="Reason for update (min 5 characters)..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" required />
                <button type="submit" className="w-full py-2.5 font-semibold rounded-xl bg-blue-600 text-white">Submit Correction Request</button>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900">Profile Correction Request History</h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {(profileData?.changeRequests || []).map((cr) => (
                    <div key={cr.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{Object.keys(cr.proposed_changes || {}).join(', ')}</span>
                        <span className={cr.status === 'APPROVED' ? 'text-emerald-700' : cr.status === 'REJECTED' ? 'text-rose-700' : 'text-amber-700'}>{cr.status}</span>
                      </div>
                      <div className="text-slate-600 mt-0.5">{cr.reason}</div>
                    </div>
                  ))}
                  {!(profileData?.changeRequests || []).length && <p className="text-slate-400 py-4 text-center">No correction requests submitted yet.</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && section === 'documents' && (
        <div className="space-y-6">
          {stu && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">{settings?.institutionName || 'Institutional'} Digital Student ID</h2>
                <p className="text-xs text-slate-500 mt-1">{displayName} • Adm No: {stu.admission_number} • {stu.branch_code} {stu.section_code}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="w-3.5 h-3.5 mr-1.5" /> Print ID Summary</Button>
            </div>
          )}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Authorized Verified Student Documents</h2>
            {(profileData?.documents || []).length > 0 ? (
              <div className="space-y-2">
                {profileData.documents.map((d) => (
                  <div key={d.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{d.document_title || d.file_name}</div>
                      <div className="text-slate-500">{d.document_category} • Status: {d.verification_status}</div>
                    </div>
                    <button onClick={() => handleDownloadDoc(d.id)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-semibold">
                      <Download className="w-3.5 h-3.5" /> Secure Download
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">No uploaded private documents on record yet.</p>
            )}
          </div>
        </div>
      )}

      {!loading && (section === 'settings' || section === 'login-history') && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600"><KeyRound className="w-5 h-5" /></div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Account Security & Sessions</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Account Status: <strong className="text-emerald-700">{secData?.account?.account_status || 'active'}</strong> • Active Sessions: <strong>{secData?.activeSessionsCount ?? 1}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => setPasswordModalOpen(true)}>Change Password</Button>
              <Button variant="outline" size="sm" onClick={handleRevokeSessions}>Revoke Other Sessions</Button>
              <Button variant="outline" size="sm" onClick={logout}><LogOut className="w-3.5 h-3.5 mr-1" /> Logout</Button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Persistent Portal Notification Preferences</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'emailAlerts', label: 'Email Alerts (Results & Circulars)' },
                { key: 'smsAlerts', label: 'SMS Alerts (Urgent Notices)' },
                { key: 'attendanceAlerts', label: 'Daily Attendance & Shortage Alerts' },
                { key: 'feeReminders', label: 'Fee Installment & Receipt Reminders' },
                { key: 'examAlerts', label: 'Examination Schedule & Hall Tickets' },
                { key: 'assignmentAlerts', label: 'Assignment Deadlines & Evaluation' },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked={Boolean(prefs[opt.key])} onChange={(e) => setPrefs((p) => ({ ...p, [opt.key]: e.target.checked }))} />
                  <span className="font-semibold text-slate-800">{opt.label}</span>
                </label>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={handleSavePrefs}>Save Notification Preferences</Button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto text-xs">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-slate-600" /> Recent Login & Security Audit History</h2>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Module</th>
                  <th className="py-2 pr-3">IP Address</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {(secData?.loginAndAuditHistory || []).map((a, idx) => (
                  <tr key={idx} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-semibold text-slate-900">{a.action}</td>
                    <td className="py-2 pr-3">{a.module}</td>
                    <td className="py-2 pr-3 font-mono">{a.ip_address || '—'}</td>
                    <td className="py-2">{a.created_at ? new Date(a.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
                {!(secData?.loginAndAuditHistory || []).length && (
                  <tr><td colSpan={4} className="py-6 text-center text-slate-400">No login/security audit events recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {passwordModalOpen && <ChangePasswordModal onClose={() => setPasswordModalOpen(false)} />}
    </div>
  );
}
