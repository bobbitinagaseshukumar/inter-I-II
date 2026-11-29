import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap,
  BookOpen,
  Award,
  Shield,
  Users,
  CircleDollarSign,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  Phone,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Building2,
  Check,
  ShieldCheck,
  CalendarCheck2,
  FileText,
  ExternalLink,
  School,
  Sparkle,
} from 'lucide-react';
import { validatePassword, calculatePasswordStrength } from '../../utils/passwordPolicy';
import apiClient from '../../api/client';

/**
 * 6 Institutional Access Roles Configuration
 */
const ROLE_CONFIGS = {
  student: {
    id: 'student',
    title: 'Student',
    accessTitle: 'STUDENT ACCESS',
    badge: 'STU Portal',
    icon: GraduationCap,
    accentGlow: 'rgba(59, 130, 246, 0.45)',
    textColor: 'text-blue-400',
    borderColor: 'border-blue-500',
    activeBg: 'bg-gradient-to-br from-blue-600/35 to-indigo-600/20 border-blue-400 ring-2 ring-blue-500/40 shadow-[0_0_25px_rgba(59,130,246,0.35)]',
    buttonGradient: 'from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:via-indigo-500 hover:to-blue-600 shadow-[0_10px_35px_rgba(37,99,235,0.45)]',
    identifierLabel: 'Student Roll Number or Registered Email',
    identifierPlaceholder: 'e.g. STU-2026-001 or student@collegeportal.edu',
    buttonLabel: 'AUTHENTICATE & ENTER STUDENT ACCESS',
    quickEmail: 'student@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Attendance records, evaluated answer sheets, timetable & coursework',
    mfaRequired: false,
  },
  faculty: {
    id: 'faculty',
    title: 'Faculty',
    accessTitle: 'FACULTY ACCESS',
    badge: 'Faculty Hub',
    icon: BookOpen,
    accentGlow: 'rgba(16, 185, 129, 0.45)',
    textColor: 'text-emerald-400',
    borderColor: 'border-emerald-500',
    activeBg: 'bg-gradient-to-br from-emerald-600/35 to-teal-600/20 border-emerald-400 ring-2 ring-emerald-500/40 shadow-[0_0_25px_rgba(16,185,129,0.35)]',
    buttonGradient: 'from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:via-teal-500 hover:to-emerald-600 shadow-[0_10px_35px_rgba(16,185,129,0.45)]',
    identifierLabel: 'Faculty Employee Code or Official Email',
    identifierPlaceholder: 'e.g. FAC-1042 or faculty@collegeportal.edu',
    buttonLabel: 'AUTHENTICATE & ENTER FACULTY ACCESS',
    quickEmail: 'faculty@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Classroom periods, lab blocks, grade books & homework evaluation',
    mfaRequired: false,
  },
  principal: {
    id: 'principal',
    title: 'Principal',
    accessTitle: 'PRINCIPAL ACCESS',
    badge: 'Executive',
    icon: Award,
    accentGlow: 'rgba(99, 102, 241, 0.45)',
    textColor: 'text-indigo-400',
    borderColor: 'border-indigo-500',
    activeBg: 'bg-gradient-to-br from-indigo-600/35 to-purple-600/20 border-indigo-400 ring-2 ring-indigo-500/40 shadow-[0_0_25px_rgba(99,102,241,0.35)]',
    buttonGradient: 'from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:via-purple-500 hover:to-indigo-600 shadow-[0_10px_35px_rgba(99,102,241,0.45)]',
    identifierLabel: 'Principal Official Email ID',
    identifierPlaceholder: 'principal@collegeportal.edu',
    buttonLabel: 'AUTHENTICATE & ENTER PRINCIPAL ACCESS',
    quickEmail: 'principal@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Executive college administration, admissions approval & faculty oversight',
    mfaRequired: true,
  },
  chairman: {
    id: 'chairman',
    title: 'Chairman',
    accessTitle: 'CHAIRMAN ACCESS',
    badge: 'Super-Admin',
    icon: Shield,
    accentGlow: 'rgba(245, 158, 11, 0.45)',
    textColor: 'text-amber-400',
    borderColor: 'border-amber-500',
    activeBg: 'bg-gradient-to-br from-amber-600/35 to-orange-600/20 border-amber-400 ring-2 ring-amber-500/40 shadow-[0_0_25px_rgba(245,158,11,0.35)]',
    buttonGradient: 'from-amber-600 via-orange-600 to-amber-700 hover:from-amber-500 hover:via-orange-500 hover:to-amber-600 shadow-[0_10px_35px_rgba(245,158,11,0.45)]',
    identifierLabel: 'Chairman Institutional Master Email',
    identifierPlaceholder: 'chairman@collegeportal.edu',
    buttonLabel: 'AUTHENTICATE & ENTER CHAIRMAN ACCESS',
    quickEmail: 'chairman@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Supreme governance council, institutional financial ledgers & system audits',
    mfaRequired: true,
  },
  parent: {
    id: 'parent',
    title: 'Parent',
    accessTitle: 'PARENT ACCESS',
    badge: 'Guardian',
    icon: Users,
    accentGlow: 'rgba(168, 85, 247, 0.45)',
    textColor: 'text-purple-400',
    borderColor: 'border-purple-500',
    activeBg: 'bg-gradient-to-br from-purple-600/35 to-pink-600/20 border-purple-400 ring-2 ring-purple-500/40 shadow-[0_0_25px_rgba(168,85,247,0.35)]',
    buttonGradient: 'from-purple-600 via-pink-600 to-purple-700 hover:from-purple-500 hover:via-pink-500 hover:to-purple-600 shadow-[0_10px_35px_rgba(168,85,247,0.45)]',
    identifierLabel: 'Registered Parent Email or Mobile Number',
    identifierPlaceholder: 'e.g. parent@collegeportal.edu or +91 98765 43210',
    buttonLabel: 'AUTHENTICATE & ENTER PARENT ACCESS',
    quickEmail: 'parent@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Child attendance monitor, fee payment receipts, UTR submissions & marks',
    mfaRequired: false,
  },
  accountant: {
    id: 'accountant',
    title: 'Accountant',
    accessTitle: 'ACCOUNTANT ACCESS',
    badge: 'Fee Accounts',
    icon: CircleDollarSign,
    accentGlow: 'rgba(20, 184, 166, 0.45)',
    textColor: 'text-teal-400',
    borderColor: 'border-teal-500',
    activeBg: 'bg-gradient-to-br from-teal-600/35 to-cyan-600/20 border-teal-400 ring-2 ring-teal-500/40 shadow-[0_0_25px_rgba(20,184,166,0.35)]',
    buttonGradient: 'from-teal-600 via-cyan-600 to-teal-700 hover:from-teal-500 hover:via-cyan-500 hover:to-teal-600 shadow-[0_10px_35px_rgba(20,184,166,0.45)]',
    identifierLabel: 'Official Accountant Email or Counter ID',
    identifierPlaceholder: 'accountant@collegeportal.edu',
    buttonLabel: 'AUTHENTICATE & ENTER ACCOUNTANT ACCESS',
    quickEmail: 'accountant@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Daily cash registers, installment tracking, bank reconciliations & ledgers',
    mfaRequired: false,
  },
};

const ROLE_LIST = Object.values(ROLE_CONFIGS);

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get('role');
  const validInitialRole = ROLE_CONFIGS[initialRoleParam] ? initialRoleParam : 'student';

  const [selectedRole, setSelectedRole] = useState(validInitialRole);
  const currentRole = ROLE_CONFIGS[selectedRole] || ROLE_CONFIGS.student;

  const [email, setEmail] = useState(currentRole.quickEmail || '');
  const [password, setPassword] = useState(currentRole.quickPass || '');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Quick Demo Credentials drawer
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);

  // MFA Modal state (Privileged access for Chairman & Principal)
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState('');

  // Password policy live helper
  const [showPolicyHelper, setShowPolicyHelper] = useState(false);
  const passwordRules = validatePassword(password);
  const passwordStrength = calculatePasswordStrength(password);

  const { user } = useAuth();
  const navigate = useNavigate();

  // Redirect if session is already active
  useEffect(() => {
    if (user) {
      redirectToDashboard(user.role);
    }
  }, [user]);

  // Synchronize credentials when role is selected
  const handleRoleSelect = (roleKey) => {
    setSelectedRole(roleKey);
    setError('');
    setMfaError('');
    const targetConfig = ROLE_CONFIGS[roleKey];
    if (targetConfig) {
      setEmail(targetConfig.quickEmail);
      setPassword(targetConfig.quickPass);
    }
  };

  const redirectToDashboard = (role) => {
    switch (role) {
      case 'chairman':
      case 'super_admin':
        navigate('/dashboard/chairman');
        break;
      case 'principal':
        navigate('/dashboard/principal');
        break;
      case 'faculty':
        navigate('/dashboard/faculty');
        break;
      case 'student':
        navigate('/dashboard/student');
        break;
      case 'parent':
        navigate('/dashboard/parent');
        break;
      case 'accountant':
        navigate('/accountant/dashboard');
        break;
      default:
        navigate('/dashboard');
        break;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide both your registered identifier and account password.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', {
        email: email.trim(),
        password,
        role: selectedRole,
      });

      if (response.success && response.data) {
        // Multi-Factor Authentication requirement for Chairman / Principal
        if (response.data.requireMfa) {
          setMfaToken(response.data.mfaToken);
          setMaskedEmail(response.data.maskedEmail || email);
          setMfaModalOpen(true);
          setLoading(false);
          return;
        }

        // Forced password reset requirement
        if (response.data.mustResetPassword) {
          navigate(`/reset-password?force=true&token=${response.data.resetToken}`);
          return;
        }

        const { user: loggedInUser, accessToken } = response.data;
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        localStorage.setItem('accessToken', accessToken);
        window.location.reload();
      } else {
        setError(response.message || 'Invalid credentials or unauthorized access for this portal.');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setMfaError('');

    if (!mfaCode || mfaCode.trim().length !== 6) {
      setMfaError('Please enter the 6-digit security code dispatched to your email.');
      return;
    }

    setMfaLoading(true);
    try {
      const response = await apiClient.post('/auth/verify-mfa', {
        mfaToken,
        otp: mfaCode.trim(),
      });

      if (response.success && response.data) {
        const { user: loggedInUser, accessToken } = response.data;
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        localStorage.setItem('accessToken', accessToken);
        setMfaModalOpen(false);
        redirectToDashboard(loggedInUser.role);
      } else {
        setMfaError(response.message || 'Invalid or expired verification code.');
      }
    } catch (err) {
      setMfaError(err.message || 'MFA verification failed. Please try again.');
    } finally {
      setMfaLoading(false);
    }
  };

  const RoleIcon = currentRole.icon;

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#020617] text-slate-100 flex flex-col justify-between antialiased selection:bg-blue-600 selection:text-white">
      {/* =========================================================================
          FULL-SCREEN CINEMATIC VISUAL BACKDROP (Covers 100% of the screen)
          ========================================================================= */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {/* World-class architectural campus photograph */}
        <img
          src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90"
          alt="Majestic Apex College Campus Architecture"
          className="w-full h-full object-cover object-center filter brightness-[0.38] contrast-[1.25] saturate-[0.9]"
        />

        {/* Sophisticated Deep Midnight Navy & Royal Sapphire Atmospheric Gradient Overlays */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#020617]/98 via-[#040D26]/90 to-[#020617]/95" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-[#020617]/80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_25%_25%,rgba(37,99,235,0.28)_0%,transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_75%,rgba(79,70,229,0.22)_0%,transparent_60%)]" />

        {/* Fine Texture & Geometric Academic Grid */}
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.2) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      {/* =========================================================================
          TOP NAV BAR — Institutional Crest & Quick Navigation
          ========================================================================= */}
      <header className="relative z-20 w-full px-6 sm:px-12 py-5 flex items-center justify-between border-b border-white/[0.08] backdrop-blur-md bg-[#020617]/40">
        <Link to="/" className="flex items-center gap-3.5 group">
          {/* Custom Institutional Emblem Medallion */}
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-900 border border-blue-400/50 shadow-[0_0_20px_rgba(37,99,235,0.4)] flex items-center justify-center text-white transition-transform group-hover:scale-105">
            <School className="w-6 h-6 text-white drop-shadow-sm" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base sm:text-lg text-white tracking-tight">
                Apex Intermediate & Degree College
              </span>
              <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 uppercase tracking-widest">
                Code: 24018
              </span>
            </div>
            <span className="text-[11px] font-medium text-slate-400 block tracking-wide">
              Official Institutional Cloud Portal • Est. 2004
            </span>
          </div>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 px-4 py-2 rounded-xl backdrop-blur-md transition-all shadow-sm"
        >
          <span>Return to Homepage</span>
          <ArrowRight className="w-3.5 h-3.5 text-blue-400" />
        </Link>
      </header>

      {/* =========================================================================
          MAIN EDITORIAL CONTENT AREA — Asymmetrical Cinematic Composition
          ========================================================================= */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-between px-6 sm:px-12 lg:px-16 py-8 lg:py-12 gap-10 max-w-7xl mx-auto w-full">
        {/* =======================================================================
            LEFT COLUMN: LARGE EDITORIAL COLLEGE BRANDING (~55% Space)
            ======================================================================= */}
        <section className="w-full lg:w-[54%] flex flex-col justify-center text-left py-4 lg:py-8">
          {/* Regulatory Accreditation Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-blue-950/80 border border-blue-400/30 backdrop-blur-lg text-blue-200 text-xs font-semibold tracking-wide w-fit mb-6 shadow-inner">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Recognized by BIEAP & Affiliated to State University</span>
          </div>

          {/* Majestic Large Typography */}
          <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-black text-white tracking-tight leading-[1.05] font-['Playfair_Display',serif]">
            THE FUTURE <br />
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-indigo-300 bg-clip-text text-transparent italic font-sans font-black">
              STARTS HERE.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl font-normal">
            A modern digital campus connecting students, faculty, parents and college administration
            with unified intelligence, automated timetables, verified digital answer sheets, and role-segregated security.
          </p>

          {/* 3 Translucent Academic Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-10">
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xl hover:border-blue-500/40 hover:bg-white/[0.07] transition-all">
              <div className="w-9 h-9 rounded-xl bg-blue-600/30 text-blue-400 flex items-center justify-center mb-3 border border-blue-500/30">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white tracking-tight">Smart Timetables</h4>
              <p className="text-xs text-slate-400 mt-1.5 leading-snug">
                Constraint-satisfaction scheduling with zero faculty double-bookings.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xl hover:border-emerald-500/40 hover:bg-white/[0.07] transition-all">
              <div className="w-9 h-9 rounded-xl bg-emerald-600/30 text-emerald-400 flex items-center justify-center mb-3 border border-emerald-500/30">
                <FileText className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white tracking-tight">Academic Vault</h4>
              <p className="text-xs text-slate-400 mt-1.5 leading-snug">
                Evaluated answer sheets and scheduled release-gated question papers.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xl hover:border-amber-500/40 hover:bg-white/[0.07] transition-all">
              <div className="w-9 h-9 rounded-xl bg-amber-600/30 text-amber-400 flex items-center justify-center mb-3 border border-amber-500/30">
                <Shield className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-white tracking-tight">Super-Admin MFA</h4>
              <p className="text-xs text-slate-400 mt-1.5 leading-snug">
                Multi-factor security for Chairman & Principal with Brevo email OTP.
              </p>
            </div>
          </div>

          {/* Quick Metrics Trust Bar */}
          <div className="flex flex-wrap items-center gap-6 mt-8 pt-6 border-t border-white/[0.08] text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-slate-300 font-semibold">100% Digital Academic Infrastructure</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5 text-slate-300">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>Affiliated College Code: 24018</span>
            </div>
            <span>•</span>
            <div className="text-slate-300">
              <span>98.4% Board Distinction Rate</span>
            </div>
          </div>
        </section>

        {/* =======================================================================
            RIGHT COLUMN: LUXURY TRANSLUCENT DARK AUTHENTICATION PANEL (480–540px)
            ======================================================================= */}
        <section className="w-full lg:w-[46%] max-w-[540px]">
          <div className="relative rounded-3xl bg-[#03091E]/80 backdrop-blur-2xl border border-white/[0.12] shadow-[0_25px_70px_rgba(0,0,0,0.7)] p-6 sm:p-9 text-slate-100 overflow-hidden">
            {/* Ambient Top Glow Bar */}
            <div
              className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-400"
              style={{ boxShadow: `0 0 20px ${currentRole.accentGlow}` }}
            />

            {/* Portal Header & Dynamic Role Badge */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-cyan-400 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30">
                  <Sparkle className="w-3 h-3 text-cyan-400 animate-spin" />
                  {currentRole.accessTitle}
                </span>

                {currentRole.mfaRequired && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                    <ShieldAlert className="w-3 h-3 text-amber-400" />
                    MFA Protected
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Institutional Portal Login
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {currentRole.description}
              </p>
            </div>

            {/* 6-ROLE SELECTOR — 2-Column Responsive Card Grid (3 rows x 2 columns) */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Institutional Access
                </label>
                <span className="text-[11px] font-semibold text-blue-400">
                  6 Roles Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {ROLE_LIST.map((item) => {
                  const ItemIcon = item.icon;
                  const isSelected = selectedRole === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRoleSelect(item.id)}
                      className={`
                        relative flex items-center gap-3 p-3 rounded-2xl border text-left transition-all duration-150 group
                        ${
                          isSelected
                            ? `${item.activeBg} text-white`
                            : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.07] hover:border-white/20 text-slate-300'
                        }
                      `}
                    >
                      {/* Role Icon */}
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-white/20 text-white shadow-sm'
                            : 'bg-white/[0.06] text-slate-400 group-hover:text-white'
                        }`}
                      >
                        <ItemIcon className="w-5 h-5" />
                      </div>

                      {/* Role Name & Micro Badge */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs sm:text-sm tracking-tight text-white block truncate">
                            {item.title}
                          </span>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center text-[9px] shadow-sm flex-shrink-0 ml-1">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium block truncate">
                          {item.badge}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-5 p-3.5 rounded-2xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Identifier Input */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 tracking-tight">
                  {currentRole.identifierLabel} <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder={currentRole.identifierPlaceholder}
                    className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.14] text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:border-blue-400 focus:bg-white/[0.09] focus:ring-4 focus:ring-blue-500/25 transition-all"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-300 tracking-tight">
                    Account Password <span className="text-red-400">*</span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setShowPolicyHelper(true)}
                    required
                    placeholder="Enter authorized password"
                    className="w-full pl-11 pr-12 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.14] text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:border-blue-400 focus:bg-white/[0.09] focus:ring-4 focus:ring-blue-500/25 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-white focus:outline-none"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Policy & Strength Guide */}
                {showPolicyHelper && password && (
                  <div className="mt-2.5 p-3 rounded-xl bg-slate-900/90 border border-white/10 text-[11px] space-y-1.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between font-semibold text-slate-400">
                      <span>Password Security Strength:</span>
                      <span
                        className={`font-bold ${
                          passwordStrength.color === 'emerald'
                            ? 'text-emerald-400'
                            : passwordStrength.color === 'blue'
                            ? 'text-blue-400'
                            : passwordStrength.color === 'amber'
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }`}
                      >
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          passwordStrength.score >= 4
                            ? 'w-full bg-emerald-500'
                            : passwordStrength.score === 3
                            ? 'w-3/4 bg-blue-500'
                            : passwordStrength.score === 2
                            ? 'w-1/2 bg-amber-500'
                            : 'w-1/4 bg-red-500'
                        }`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-400 pt-0.5 text-[10px]">
                      <span className={`flex items-center gap-1 ${passwordRules.minLength ? 'text-emerald-400 font-semibold' : ''}`}>
                        {passwordRules.minLength ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-600" />}
                        Min 8 characters
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.uppercase ? 'text-emerald-400 font-semibold' : ''}`}>
                        {passwordRules.uppercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-600" />}
                        Uppercase (A-Z)
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.lowercase ? 'text-emerald-400 font-semibold' : ''}`}>
                        {passwordRules.lowercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-600" />}
                        Lowercase (a-z)
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.number ? 'text-emerald-400 font-semibold' : ''}`}>
                        {passwordRules.number ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-600" />}
                        Number (0-9)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Remember Device & Security Strip */}
              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-white/20 focus:ring-blue-500 focus:ring-offset-slate-900"
                  />
                  <span className="font-medium text-slate-300">Remember this device</span>
                </label>

                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>256-bit SSL</span>
                </span>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={loading}
                className={`
                  w-full py-4 px-6 rounded-xl font-black text-sm text-white tracking-wider uppercase
                  transition-all duration-200 flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed
                  bg-gradient-to-r ${currentRole.buttonGradient} active:scale-[0.98]
                `}
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Verifying Authorized Access...</span>
                  </>
                ) : (
                  <>
                    <span>{currentRole.buttonLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Credentials Assistant (1-Click Fill Drawer) */}
            <div className="mt-6 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setDemoDrawerOpen(!demoDrawerOpen)}
                className="w-full flex items-center justify-between py-1 text-xs font-bold text-slate-400 hover:text-blue-300 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Quick Evaluation Credentials (1-Click Fill)</span>
                </span>
                {demoDrawerOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {demoDrawerOpen && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs animate-in fade-in duration-150">
                  {ROLE_LIST.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRoleSelect(item.id)}
                      className={`
                        text-left p-2.5 rounded-xl border transition-all
                        ${
                          selectedRole === item.id
                            ? 'border-blue-400 bg-blue-600/30 text-white shadow-sm'
                            : 'border-white/[0.08] hover:border-white/20 bg-white/[0.03] text-slate-300'
                        }
                      `}
                    >
                      <div className="font-bold capitalize flex items-center justify-between text-[11px] text-white">
                        <span>{item.title}</span>
                        <span className="text-[9px] font-mono text-slate-400">College@2026A</span>
                      </div>
                      <div className="text-slate-400 text-[10px] truncate mt-0.5 font-mono">
                        {item.quickEmail}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Support Information */}
            <div className="pt-5 mt-5 border-t border-white/[0.08] text-center text-xs text-slate-400 space-y-1">
              <p className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
                <span>Admissions & IT Helpdesk:</span>
                <a href="tel:+919876543210" className="text-blue-400 hover:underline font-bold flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <span>+91 98765-43210</span>
                </a>
              </p>
              <p className="text-[10px] text-slate-500">
                Apex Intermediate & Degree College • College Code: 24018
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* =========================================================================
          PAGE FOOTER — Accreditation & Security Seal
          ========================================================================= */}
      <footer className="relative z-20 w-full py-4 px-6 text-center text-xs text-slate-500 border-t border-white/[0.06] backdrop-blur-md bg-[#020617]/50">
        © {new Date().getFullYear()} Apex College Management System. All institutional rights reserved.
      </footer>

      {/* =========================================================================
          PRIVILEGED MFA SECURITY CODE MODAL (For Chairman & Principal)
          ========================================================================= */}
      {mfaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-3xl bg-[#03091E]/95 border border-white/20 shadow-[0_25px_70px_rgba(0,0,0,0.85)] p-6 sm:p-8 animate-in zoom-in-95 duration-150 text-white">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 mb-3 border border-amber-400/40 shadow-lg shadow-amber-500/10">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-white tracking-tight">
                Privileged Security Verification
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                A 6-digit cryptographic security code has been dispatched to your official registered email:
                <br />
                <strong className="text-amber-300 font-semibold">{maskedEmail}</strong>
              </p>
            </div>

            {mfaError && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <span>{mfaError}</span>
              </div>
            )}

            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-widest mb-2 text-center">
                  Enter 6-Digit Passcode
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="000000"
                  autoFocus
                  required
                  className="w-full text-center text-3xl font-black tracking-widest py-3.5 rounded-2xl border border-white/20 bg-white/[0.06] text-white focus:outline-none focus:bg-white/[0.1] focus:ring-4 focus:ring-amber-400/30 focus:border-amber-400"
                />
                <p className="text-[11px] text-center text-slate-400 mt-2">
                  (In testing environments, enter code <strong className="text-amber-300">123456</strong> or inspect Brevo email)
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMfaModalOpen(false)}
                  className="flex-1 py-3.5 rounded-xl border border-white/20 text-slate-300 font-bold text-xs hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mfaLoading || mfaCode.length !== 6}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-500 hover:to-orange-600 text-white font-extrabold text-xs shadow-lg shadow-amber-600/30 transition-all disabled:opacity-60"
                >
                  {mfaLoading ? 'Verifying Passcode...' : 'Confirm & Proceed'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
