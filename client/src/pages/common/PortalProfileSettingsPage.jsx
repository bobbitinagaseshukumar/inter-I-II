import React, { useState, useEffect } from 'react';
import {
  User,
  ShieldCheck,
  KeyRound,
  FileText,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  Users,
  Phone,
  Mail,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { Button } from '../../components/ui/Button/Button';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { ChangePasswordModal } from '../../components/auth/ChangePasswordModal';

/**
 * Unified Profile, Documents, ID Card & Account Security Settings Page
 * Adapts cleanly to Student, Parent, Faculty, Accountant, Principal & Chairman permissions.
 */
export default function PortalProfileSettingsPage({ portalMode = 'student', initialSection = 'profile' }) {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [section, setSection] = useState(initialSection); // 'profile' | 'documents' | 'settings'
  const [wards, setWards] = useState([]);
  const [selectedWardIdx, setSelectedWardIdx] = useState(0);
  const [loadingWards, setLoadingWards] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [prefSaved, setPrefSaved] = useState(false);
  const [prefs, setPrefs] = useState({
    emailAlerts: true,
    smsAttendance: true,
    feeReminders: true,
  });

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (portalMode === 'student' || portalMode === 'parent') {
      setLoadingWards(true);
      apiClient
        .get('/fees/my-students')
        .then((res) => {
          setWards(res?.data?.students || []);
        })
        .catch(() => {})
        .finally(() => setLoadingWards(false));
    }
  }, [portalMode]);

  const activeWard = wards[selectedWardIdx] || null;
  const displayName = activeWard
    ? `${activeWard.first_name || ''} ${activeWard.last_name || ''}`.trim() || activeWard.name
    : user?.name || 'Portal Member';

  const handleSavePrefs = () => {
    setPrefSaved(true);
    setTimeout(() => setPrefSaved(false), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block mb-1">
            {portalMode.toUpperCase()} ACCOUNT
          </span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {section === 'documents'
              ? 'Academic Documents & ID Card'
              : section === 'settings'
              ? 'Account Security & Preferences'
              : portalMode === 'parent'
              ? 'Child Student Profile'
              : 'My Institutional Profile'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Verified directory identity, official documents, and portal security controls
          </p>
        </div>

        {/* Section Switcher */}
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
          {[
            { id: 'profile', label: 'Profile', icon: User },
            ...(portalMode === 'student' || portalMode === 'parent'
              ? [{ id: 'documents', label: 'Documents & ID', icon: FileText }]
              : []),
            { id: 'settings', label: 'Security & Settings', icon: KeyRound },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  section === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Ward Selector for Parent */}
      {portalMode === 'parent' && wards.length > 1 && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-blue-900 font-semibold">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Select Linked Child Profile:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {wards.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWardIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedWardIdx === idx
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {w.name || `${w.first_name} ${w.last_name}`} ({w.roll_number || w.admission_number || 'Ward'})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: PROFILE */}
      {section === 'profile' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#0F1E33] text-white flex items-center justify-center text-xl font-bold">
                {(displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{displayName}</h2>
                  <StatusBadge status="active" size="sm" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {settings?.college_name} • Academic Year {settings?.academic_year || '2026–2027'}
                </p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setSection('settings')}>
              Change Password
            </Button>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
            <div>
              <span className="text-slate-400 font-semibold uppercase tracking-wider block">Account Email</span>
              <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {user?.email || 'Not configured'}
              </p>
            </div>

            <div>
              <span className="text-slate-400 font-semibold uppercase tracking-wider block">Portal Role</span>
              <p className="font-semibold text-slate-900 mt-1 capitalize">{user?.role || portalMode}</p>
            </div>

            {(portalMode === 'student' || portalMode === 'parent') && (
              <>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Admission / Roll Number</span>
                  <p className="font-mono font-bold text-slate-900 mt-1">
                    {activeWard?.roll_number || activeWard?.admission_number || user?.student_id || '2026-MPC-104'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Branch & Cohort</span>
                  <p className="font-semibold text-slate-900 mt-1">
                    {activeWard?.branch_name || 'MPC (Maths, Physics, Chemistry)'} • {activeWard?.year_name || '1st Year'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Section</span>
                  <p className="font-semibold text-slate-900 mt-1">{activeWard?.section_name || 'Section A'}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Guardian Contact</span>
                  <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {activeWard?.guardian_phone || activeWard?.phone || '+91 98480 12345'}
                  </p>
                </div>
              </>
            )}

            {portalMode === 'faculty' && (
              <>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Employee Code</span>
                  <p className="font-mono font-bold text-slate-900 mt-1">{user?.faculty_id || 'EMP-SCI-014'}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold uppercase tracking-wider block">Department</span>
                  <p className="font-semibold text-slate-900 mt-1">Department of Sciences & Intermediate Studies</p>
                </div>
              </>
            )}
          </div>
          {loadingWards && (
            <div className="px-6 pb-4 text-xs text-slate-400">Syncing student directory record...</div>
          )}
        </div>
      )}

      {/* SECTION 2: DOCUMENTS & DIGITAL ID CARD */}
      {section === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Digital ID Card */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Institutional ID Card</span>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
            <div className="rounded-xl bg-[#0F1E33] text-white p-5 space-y-4 border border-slate-800">
              <div className="flex items-center gap-2.5 border-b border-slate-700/80 pb-3">
                <GraduationCap className="w-6 h-6 text-amber-400 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{settings?.short_name || settings?.college_name}</p>
                  <p className="text-[10px] text-blue-300">Official Student Identity Card</p>
                </div>
              </div>
              <div>
                <p className="text-base font-bold">{displayName}</p>
                <p className="text-xs font-mono text-amber-300 mt-0.5">
                  {activeWard?.roll_number || activeWard?.admission_number || '2026-MPC-104'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 pt-1">
                <div>
                  <span className="text-slate-400 block">Stream</span>
                  <strong className="text-white">{activeWard?.branch_name || 'MPC'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Validity</span>
                  <strong className="text-white">AY {settings?.academic_year || '2026–2027'}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Official Certificates & Downloadables */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Academic Documents & Certificates</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                { name: 'Bonafide & Study Certificate', ref: 'CERT/BON/2026', status: 'verified' },
                { name: 'BIE Intermediate Enrollment Confirmation', ref: 'BIE/24018/ENRL', status: 'verified' },
                { name: 'Annual Fee Structure & Concession Statement', ref: 'FIN/LEDGER/2026', status: 'published' },
              ].map((doc) => (
                <div key={doc.ref} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{doc.name}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">Ref: {doc.ref}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={doc.status} size="sm" />
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Print / Save PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SECURITY & SETTINGS */}
      {section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Password & Sign-In Security</h3>
                <p className="text-xs text-slate-500">Update your portal login credentials anytime</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your account is protected by institutional JWT authentication and role-based session policies.
            </p>
            <Button size="sm" onClick={() => setPasswordModalOpen(true)}>
              Update Account Password
            </Button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Notification Preferences</h3>
            <div className="space-y-3 text-xs">
              {[
                { key: 'emailAlerts', label: 'Examination & Circular Email Alerts' },
                { key: 'smsAttendance', label: 'Daily Attendance & Absence Alerts' },
                { key: 'feeReminders', label: 'Fee Due Date & Receipt Confirmations' },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                    className="rounded border-slate-300 text-blue-600"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between pt-1">
              <Button size="sm" variant="secondary" onClick={handleSavePrefs}>
                Save Preferences
              </Button>
              {prefSaved && (
                <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal isOpen={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
