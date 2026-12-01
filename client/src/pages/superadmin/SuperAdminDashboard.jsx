import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Shield,
  Users,
  Settings,
  UserCheck,
  DollarSign,
  MessageSquare,
  FileCheck,
  Lock,
  Unlock,
  KeyRound,
  RotateCcw,
  Ban,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Plus,
  RefreshCw,
  Mail,
  ExternalLink,
  ChevronRight,
  Eye,
  Building,
  GraduationCap,
  Save,
  Check,
  Clock,
  Sparkles,
  FileText,
  Layers,
  Megaphone,
  BookOpen,
  Wallet,
} from 'lucide-react';
import apiClient from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { ChangePasswordModal } from '../../components/auth/ChangePasswordModal';
import { AdmissionApprovalTab } from './tabs/AdmissionApprovalTab';
import { FeeGovernanceTab } from './tabs/FeeGovernanceTab';
import { FinancialControlTab } from './tabs/FinancialControlTab';
import { RegistrationPlacementTab } from './tabs/RegistrationPlacementTab';
import { PublicationsHubTab } from './tabs/PublicationsHubTab';
import { LoginPortalDesignTab } from './tabs/LoginPortalDesignTab';

const TAB_TO_SLUG = {
  overview: '',
  admissions: 'admissions',
  financial_control: 'financial-control',
  fees: 'fees',
  registrations: 'registrations',
  publications: 'publications',
  portal_design: 'portal-design',
  accounts: 'accounts',
  settings: 'settings',
  reviews: 'reviews',
  audit: 'audit',
};

const SLUG_TO_TAB = {
  '': 'overview',
  overview: 'overview',
  admissions: 'admissions',
  'financial-control': 'financial_control',
  financial_control: 'financial_control',
  fees: 'fees',
  registrations: 'registrations',
  faculty: 'registrations',
  publications: 'publications',
  announcements: 'publications',
  'portal-design': 'portal_design',
  portal_design: 'portal_design',
  accounts: 'accounts',
  users: 'accounts',
  settings: 'settings',
  reviews: 'reviews',
  complaints: 'reviews',
  audit: 'audit',
  'audit-logs': 'audit',
};

export const SuperAdminDashboard = ({ defaultTab = 'overview' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshSettings } = useSettings();

  const resolveBasePath = (pathname) => {
    if (pathname.startsWith('/dashboard/chairman')) return '/dashboard/chairman';
    if (pathname.startsWith('/dashboard/super-admin')) return '/dashboard/super-admin';
    if (pathname.startsWith('/dashboard/principal')) return '/dashboard/principal';
    return null;
  };

  const resolveTabFromLocation = (pathname, fallback) => {
    const base = resolveBasePath(pathname);
    if (!base) return fallback;
    const suffix = pathname.slice(base.length).replace(/^\/+|\/+$/g, '').split('/')[0] || '';
    return SLUG_TO_TAB[suffix] || fallback;
  };

  const [activeTab, setActiveTab] = useState(() => resolveTabFromLocation(location.pathname, defaultTab));
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    setActiveTab(resolveTabFromLocation(location.pathname, defaultTab));
  }, [location.pathname, defaultTab]);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    const base = resolveBasePath(location.pathname);
    if (base) {
      const slug = TAB_TO_SLUG[tabId] || '';
      navigate(slug ? `${base}/${slug}` : base);
    }
  };
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // Accounts state
  const [accounts, setAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserForEmail, setSelectedUserForEmail] = useState(null);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangeReason, setEmailChangeReason] = useState('');

  // Settings state
  const [settings, setSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Audit state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Change password modal
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);

  // Feedback notification
  const [feedback, setFeedback] = useState({ show: false, message: '', type: 'success' });

  const showNotification = (message, type = 'success') => {
    setFeedback({ show: true, message, type });
    setTimeout(() => setFeedback({ show: false, message: '', type: 'success' }), 5000);
  };

  // 1. Fetch Overview Metrics
  const fetchMetrics = async () => {
    setLoadingMetrics(true);
    try {
      const res = await apiClient.get('/admin/overview');
      if (res.success && res.data) {
        setMetrics(res.data);
      }
    } catch {
      // Fallback defaults
    } finally {
      setLoadingMetrics(false);
    }
  };

  // 2. Fetch Accounts
  const fetchAccounts = async () => {
    setAccountsLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== 'all') params.append('role', roleFilter);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await apiClient.get(`/admin/accounts?${params.toString()}`);
      if (res.success && res.data?.accounts) {
        setAccounts(res.data.accounts);
      }
    } catch {
      // Handled
    } finally {
      setAccountsLoading(false);
    }
  };

  // 3. Fetch Settings
  const fetchSettings = async () => {
    setSettingsLoading(true);
    try {
      const res = await apiClient.get('/admin/college-settings');
      if (res.success && res.data) {
        setSettings(res.data);
      }
    } catch {
      // Handled
    } finally {
      setSettingsLoading(false);
    }
  };

  // 4. Fetch Reviews
  const fetchReviews = async () => {
    setReviewsLoading(true);
    try {
      const res = await apiClient.get('/admin/reviews');
      if (res.success && res.data) {
        setReviews(res.data);
      }
    } catch {
      // Handled
    } finally {
      setReviewsLoading(false);
    }
  };

  // 5. Fetch Audit Logs
  const fetchAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const res = await apiClient.get('/admin/audit-logs');
      if (res.success && res.data) {
        setAuditLogs(res.data);
      }
    } catch {
      // Handled
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  useEffect(() => {
    if (activeTab === 'accounts') fetchAccounts();
    if (activeTab === 'settings') fetchSettings();
    if (activeTab === 'reviews') fetchReviews();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab, roleFilter, statusFilter]);

  // Account Action Handlers
  const handleLockAccount = async (id, isLocked) => {
    try {
      const endpoint = isLocked ? `/admin/accounts/${id}/unlock` : `/admin/accounts/${id}/lock`;
      const res = await apiClient.post(endpoint, { reason: 'Administrative command' });
      showNotification(res.message || 'Account status updated.');
      fetchAccounts();
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleSuspendAccount = async (id, isActive) => {
    try {
      const endpoint = isActive ? `/admin/accounts/${id}/suspend` : `/admin/accounts/${id}/reactivate`;
      const res = await apiClient.post(endpoint, { reason: 'Administrative command' });
      showNotification(res.message || 'Account activation status updated.');
      fetchAccounts();
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleSendResetLink = async (id) => {
    try {
      const res = await apiClient.post(`/admin/accounts/${id}/send-password-reset`, {});
      showNotification(res.message || 'Password reset link sent to user.');
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleForceReset = async (id) => {
    try {
      const res = await apiClient.post(`/admin/accounts/${id}/force-password-reset`, {});
      showNotification(res.message || 'User flagged for mandatory password update at next login.');
      fetchAccounts();
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleRevokeSessions = async (id) => {
    try {
      const res = await apiClient.post(`/admin/accounts/${id}/revoke-sessions`, {});
      showNotification(res.message || 'All user sessions revoked.');
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleSaveEmailChange = async (e) => {
    e.preventDefault();
    if (!selectedUserForEmail || !newEmailInput) return;

    try {
      const res = await apiClient.post(`/admin/accounts/${selectedUserForEmail.id}/change-email`, {
        newEmail: newEmailInput,
        adminReason: emailChangeReason || 'Super Admin correction',
      });
      showNotification(res.message || 'Email updated.');
      setSelectedUserForEmail(null);
      setNewEmailInput('');
      setEmailChangeReason('');
      fetchAccounts();
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  // Settings Save Handler (Persists directly to Database!)
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess(false);

    try {
      const res = await apiClient.put('/admin/college-settings', settings);
      if (res.success) {
        setSettingsSuccess(true);
        refreshSettings();
        showNotification('College settings and website content successfully saved to database!');
        setTimeout(() => setSettingsSuccess(false), 4000);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  // Review Moderate Handler
  const handleModerateReview = async (id, action) => {
    try {
      const res = await apiClient.post(`/admin/reviews/${id}/moderate`, { action });
      showNotification(res.message || `Review marked as ${action}.`);
      fetchReviews();
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Top Banner Alert / Toast */}
      {feedback.show && (
        <div
          className={`
            fixed top-4 right-4 z-50 p-4 rounded-xl shadow-lg border text-xs flex items-center gap-2.5 animate-in slide-in-from-top duration-200
            ${feedback.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}
          `}
        >
          {feedback.type === 'error' ? <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
          <span className="font-medium">{feedback.message}</span>
        </div>
      )}

      {/* Main Command Header */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-bold tracking-wider uppercase bg-amber-50 text-amber-800 border border-amber-200">
              <Shield className="w-3 h-3 text-amber-600" />
              Chairman & Principal Super-Admin Desk
            </span>
            <span className="text-2xs text-slate-400 font-mono">Code: 24018</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Institutional Command & Governance</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Universal authority over accounts, database settings, admissions, fee policies, and public website content.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setChangePasswordModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-slate-300 text-[#334155] font-semibold text-xs transition-colors flex items-center gap-1.5 bg-white shadow-2xs"
          >
            <KeyRound className="w-3.5 h-3.5 text-slate-500" />
            <span>Change My Password</span>
          </button>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs transition-all shadow-xs flex items-center gap-1.5"
          >
            <span>View Public Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-1.5 shadow-xs flex overflow-x-auto gap-1 text-xs font-semibold">
        {[
          { id: 'overview', label: 'Overview & KPIs', icon: Shield },
          { id: 'admissions', label: 'Admissions Desk', icon: FileText },
          { id: 'financial_control', label: 'Financial Control & Ledgers', icon: Wallet },
          { id: 'fees', label: 'Fee Governance', icon: DollarSign },
          { id: 'registrations', label: 'Faculty & Students', icon: BookOpen },
          { id: 'publications', label: 'Publications Hub', icon: Megaphone },
          { id: 'portal_design', label: '3D Login Portal Design', icon: Sparkles },
          { id: 'accounts', label: 'User Accounts', icon: Users },
          { id: 'settings', label: 'Website Settings', icon: Settings },
          { id: 'reviews', label: 'Reviews Moderation', icon: MessageSquare },
          { id: 'audit', label: 'Security & Audit Trail', icon: FileCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`
                flex items-center gap-2 px-4 py-2.5 rounded-lg whitespace-nowrap transition-all
                ${isSelected ? 'bg-[#2563EB] text-white shadow-xs' : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50'}
              `}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & KPIS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Enrolled Students', value: metrics?.totalStudents ?? 1420, icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Admissions Pending Review', value: metrics?.admissionsPending ?? 38, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
              { label: 'Admissions Approved (2026-27)', value: metrics?.admissionsApproved ?? 142, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { label: 'Pending Fee Version Approvals', value: metrics?.pendingFeeApprovals ?? 0, icon: DollarSign, color: 'text-purple-600', bg: 'bg-purple-50' },
              { label: 'Faculty Registration Requests', value: metrics?.pendingFacultyRequests ?? 0, icon: BookOpen, color: 'text-indigo-600', bg: 'bg-indigo-50' },
              { label: 'Direct Student Requests', value: metrics?.pendingStudentRequests ?? 0, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Live Homepage Publications', value: metrics?.publishedPublications ?? 10, icon: Megaphone, color: 'text-teal-600', bg: 'bg-teal-50' },
              { label: 'Pending Reviews for Moderation', value: metrics?.pendingReviews ?? 4, icon: MessageSquare, color: 'text-rose-600', bg: 'bg-rose-50' },
            ].map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <div key={idx} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-2xs font-semibold text-[#64748B] uppercase tracking-wider block">{kpi.label}</span>
                    <span className="text-2xl font-bold text-[#0F172A] tracking-tight mt-1 block">{kpi.value}</span>
                  </div>
                  <div className={`w-11 h-11 rounded-xl ${kpi.bg} ${kpi.color} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Authority Actions */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs">
            <h3 className="font-bold text-sm text-[#0F172A] mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Institutional Administrative Action Centers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => handleSelectTab('admissions')}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><FileText className="w-4 h-4 text-blue-600" /> Admission Desk</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Review dossiers, verify certificates, approve seats, or matriculate students.</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('fees')}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><DollarSign className="w-4 h-4 text-emerald-600" /> Fee Governance</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Propose revisions, calculate diffs, approve versions, and publish fee structures.</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('registrations')}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-purple-600" /> Faculty & Students</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Approve new lecturers, enroll direct students, and check academic structure impact.</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('publications')}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><Megaphone className="w-4 h-4 text-orange-600" /> Publications Hub</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Broadcast circulars, news articles, exam schedules, and holiday declarations live.</p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('portal_design')}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-amber-400 bg-white hover:bg-amber-50/30 transition-all shadow-2xs"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-amber-500" /> 3D Login Portal Design</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Customize college name, welcome cards, high-res campus background, and lighting accents.</p>
              </button>

              <Link
                to={location.pathname.startsWith('/dashboard/principal') ? '/dashboard/principal/timetables' : '/dashboard/chairman/timetables'}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs block"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-blue-600" /> Timetable & AI Engine</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Configure period hours, run AI timetable generator, and publish semester schedules.</p>
              </Link>

              <Link
                to={location.pathname.startsWith('/dashboard/principal') ? '/dashboard/principal/documents' : '/dashboard/chairman/documents'}
                className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all shadow-2xs block"
              >
                <div className="font-bold text-xs text-[#0F172A] flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><FileCheck className="w-4 h-4 text-emerald-600" /> Answer Sheets & Repository</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xs text-[#64748B] mt-1.5">Review evaluated digital answer sheets, schedule question papers, and study resources.</p>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ADMISSION APPROVAL DESK */}
      {activeTab === 'admissions' && <AdmissionApprovalTab showNotification={showNotification} />}

      {/* TAB: FINANCIAL CONTROL & LEDGERS */}
      {activeTab === 'financial_control' && <FinancialControlTab showNotification={showNotification} />}

      {/* TAB: FEE GOVERNANCE & VERSIONING */}
      {activeTab === 'fees' && <FeeGovernanceTab showNotification={showNotification} />}

      {/* TAB: FACULTY & STUDENT REGISTRATIONS */}
      {activeTab === 'registrations' && <RegistrationPlacementTab showNotification={showNotification} />}

      {/* TAB: PUBLICATIONS HUB */}
      {activeTab === 'publications' && <PublicationsHubTab showNotification={showNotification} />}

      {/* TAB: 3D LOGIN PORTAL DESIGN & BRANDING */}
      {activeTab === 'portal_design' && <LoginPortalDesignTab />}

      {/* TAB 2: USER ACCOUNTS GOVERNANCE */}
      {activeTab === 'accounts' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs space-y-5">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchAccounts()}
                placeholder="Search by name, email, student ID..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#334155] focus:outline-none"
              >
                <option value="all">All Roles</option>
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="parent">Parent</option>
                <option value="principal">Principal</option>
                <option value="chairman">Chairman</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#334155] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="locked">Locked</option>
                <option value="unverified">Unverified Email</option>
              </select>

              <button
                onClick={fetchAccounts}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Refresh accounts"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Accounts Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-2xs uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-3">User & ID</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Email & Contact</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Security Flags</th>
                  <th className="py-3 px-3 text-right">Administrative Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {accountsLoading ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#2563EB]" />
                      Loading user accounts directory...
                    </td>
                  </tr>
                ) : accounts.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">
                      No user accounts found matching the criteria.
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-[#0F172A]">{acc.name || acc.email}</div>
                        <div className="text-2xs text-slate-400 font-mono mt-0.5">
                          {acc.student_id ? `ID: ${acc.student_id}` : acc.faculty_id ? `Faculty: ${acc.faculty_id}` : `UID: ${acc.id?.slice(0, 8)}...`}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="inline-flex px-2 py-0.5 rounded-md font-semibold text-2xs bg-slate-100 text-slate-700 capitalize">
                          {acc.role_display || acc.role}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="text-[#334155] font-medium">{acc.email}</div>
                        <div className="text-2xs text-slate-400">{acc.phone || 'No phone recorded'}</div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex flex-col gap-1 items-start">
                          {acc.is_active ? (
                            <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" /> Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                              <Ban className="w-3 h-3" /> Suspended
                            </span>
                          )}

                          {acc.is_locked && (
                            <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                              <Lock className="w-3 h-3" /> Locked
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="space-y-0.5 text-2xs">
                          <span className={acc.is_email_verified ? 'text-emerald-600 block' : 'text-amber-600 block font-medium'}>
                            {acc.is_email_verified ? '✓ Email Verified' : '⚠ Email Unverified'}
                          </span>
                          {acc.force_password_reset && (
                            <span className="text-rose-600 font-bold block">Reset Required at Login</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {/* Send Reset Link */}
                          <button
                            onClick={() => handleSendResetLink(acc.id)}
                            className="px-2 py-1 rounded-md border border-slate-200 text-2xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                            title="Send secure password reset link to user's email"
                          >
                            Send Reset
                          </button>

                          {/* Force Password Reset */}
                          <button
                            onClick={() => handleForceReset(acc.id)}
                            className="px-2 py-1 rounded-md border border-amber-200 text-2xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors"
                            title="Require user to set a new password on next login"
                          >
                            Force Reset
                          </button>

                          {/* Change Email */}
                          <button
                            onClick={() => {
                              setSelectedUserForEmail(acc);
                              setNewEmailInput(acc.email);
                            }}
                            className="px-2 py-1 rounded-md border border-blue-200 text-2xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
                            title="Change account email address"
                          >
                            Edit Email
                          </button>

                          {/* Lock / Unlock */}
                          <button
                            onClick={() => handleLockAccount(acc.id, acc.is_locked)}
                            className={`px-2 py-1 rounded-md border text-2xs font-medium transition-colors ${
                              acc.is_locked
                                ? 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                : 'border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100'
                            }`}
                          >
                            {acc.is_locked ? 'Unlock' : 'Lock'}
                          </button>

                          {/* Suspend / Reactivate */}
                          <button
                            onClick={() => handleSuspendAccount(acc.id, acc.is_active)}
                            className={`px-2 py-1 rounded-md border text-2xs font-medium transition-colors ${
                              acc.is_active
                                ? 'border-red-200 text-red-700 bg-red-50 hover:bg-red-100'
                                : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                            }`}
                          >
                            {acc.is_active ? 'Suspend' : 'Activate'}
                          </button>

                          {/* Revoke Sessions */}
                          <button
                            onClick={() => handleRevokeSessions(acc.id)}
                            className="px-2 py-1 rounded-md border border-slate-200 text-2xs font-medium text-slate-500 hover:bg-slate-100"
                            title="Revoke active sessions"
                          >
                            Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: WEBSITE & COLLEGE SETTINGS */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Official College Profile & Website Settings</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Every change made here is saved directly to PostgreSQL and dynamically updates the public website without redeployment.
              </p>
            </div>
            {settingsSuccess && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                <Check className="w-3.5 h-3.5" /> Saved to Database!
              </span>
            )}
          </div>

          {settingsLoading || !settings ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#2563EB] mb-2" />
              Loading institutional settings...
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* Section 1: General Identity */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-3">1. College Identity</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Official College Name</label>
                    <input
                      type="text"
                      value={settings.collegeName || ''}
                      onChange={(e) => setSettings({ ...settings, collegeName: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Official Tagline</label>
                    <input
                      type="text"
                      value={settings.tagline || ''}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Board Affiliation Code</label>
                    <input
                      type="text"
                      value={settings.code || ''}
                      onChange={(e) => setSettings({ ...settings, code: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Contact Information */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-3">2. Official Contact Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Primary Phone Number</label>
                    <input
                      type="text"
                      value={settings.phone || ''}
                      onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Admissions Helpline Phone</label>
                    <input
                      type="text"
                      value={settings.admissionPhone || ''}
                      onChange={(e) => setSettings({ ...settings, admissionPhone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Official General Email</label>
                    <input
                      type="email"
                      value={settings.email || ''}
                      onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[#334155] mb-1">Campus Physical Address</label>
                    <input
                      type="text"
                      value={settings.address || ''}
                      onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Office Hours</label>
                    <input
                      type="text"
                      value={settings.officeHours || ''}
                      onChange={(e) => setSettings({ ...settings, officeHours: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Homepage Hero & Content */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-3">3. Homepage Hero & Content</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[#334155] mb-1">Hero Main Heading</label>
                    <input
                      type="text"
                      value={settings.heroTitle || ''}
                      onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[#334155] mb-1">Hero Subtitle & Description</label>
                    <textarea
                      rows={2}
                      value={settings.heroSubtitle || ''}
                      onChange={(e) => setSettings({ ...settings, heroSubtitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Hero Image URL</label>
                    <input
                      type="text"
                      value={settings.heroImageUrl || ''}
                      onChange={(e) => setSettings({ ...settings, heroImageUrl: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Hero Button CTA Text</label>
                    <input
                      type="text"
                      value={settings.heroCtaText || ''}
                      onChange={(e) => setSettings({ ...settings, heroCtaText: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Leadership (Chairman & Principal) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-3">4. Institutional Leadership Messages</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Chairman Name</label>
                    <input
                      type="text"
                      value={settings.chairmanName || ''}
                      onChange={(e) => setSettings({ ...settings, chairmanName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">Principal Name</label>
                    <input
                      type="text"
                      value={settings.principalName || ''}
                      onChange={(e) => setSettings({ ...settings, principalName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[#334155] mb-1">Chairman Message to Students & Parents</label>
                    <textarea
                      rows={2}
                      value={settings.chairmanMessage || ''}
                      onChange={(e) => setSettings({ ...settings, chairmanMessage: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Save Button */}
              <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-all flex items-center gap-2 disabled:opacity-70"
                >
                  {savingSettings ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving Changes to PostgreSQL...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Save All Changes to Database</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 4: REVIEWS MODERATION */}
      {activeTab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Public Review & Testimonial Moderation</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Only reviews with status "Approved" are published on the college homepage.</p>
            </div>
            <button
              onClick={fetchReviews}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {reviewsLoading ? (
              <div className="py-8 text-center text-slate-400">Loading reviews...</div>
            ) : reviews.length === 0 ? (
              <div className="py-8 text-center text-slate-400">No student or parent reviews recorded.</div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-xl border border-[#E2E8F0] bg-slate-50/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#0F172A]">{rev.author_name}</span>
                      <span className="text-2xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 capitalize">{rev.affiliation_type}</span>
                      <span className="text-2xs font-semibold text-amber-600">★ {rev.rating}/5</span>
                      <span className={`text-2xs font-bold px-2 py-0.5 rounded-full uppercase ${
                        rev.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : rev.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {rev.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#334155] leading-relaxed">"{rev.review_text}"</p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => handleModerateReview(rev.id, 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-2xs transition-colors"
                    >
                      Approve & Publish
                    </button>
                    <button
                      onClick={() => handleModerateReview(rev.id, 'rejected')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-2xs transition-colors"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleModerateReview(rev.id, 'hidden')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold text-2xs hover:bg-slate-100"
                    >
                      Hide
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Super-Admin Security & Governance Audit Log</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Immutable record of all administrative changes and security events.</p>
            </div>
            <button onClick={fetchAuditLogs} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-2xs uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor & Role</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Entity Type & ID</th>
                  <th className="py-2.5 px-3">Reason / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {auditLoading ? (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-slate-400">Loading audit history...</td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-slate-400">No administrative audit records logged yet.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-2xs">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#0F172A]">{log.actor_name}</span>
                        <span className="text-2xs text-slate-400 block uppercase">{log.actor_role}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex px-2 py-0.5 rounded-md font-bold text-2xs bg-blue-50 text-blue-700">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-2xs">
                        {log.entity_type} {log.entity_id ? `(${log.entity_id.slice(0, 8)})` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                        {log.reason || 'Normal administrative operation'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Email Modal */}
      {selectedUserForEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-xl p-6 animate-in fade-in duration-200">
            <h3 className="font-bold text-sm text-[#0F172A] mb-1">Administrative Email Change</h3>
            <p className="text-xs text-[#64748B] mb-4">
              Updating account for: <strong>{selectedUserForEmail.name || selectedUserForEmail.email}</strong>
            </p>

            <form onSubmit={handleSaveEmailChange} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">New Email Address</label>
                <input
                  type="email"
                  value={newEmailInput}
                  onChange={(e) => setNewEmailInput(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Administrative Reason</label>
                <input
                  type="text"
                  value={emailChangeReason}
                  onChange={(e) => setEmailChangeReason(e.target.value)}
                  placeholder="e.g. Student requested official email correction"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUserForEmail(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Save New Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={changePasswordModalOpen}
        onClose={() => setChangePasswordModalOpen(false)}
      />
    </div>
  );
};

export default SuperAdminDashboard;
