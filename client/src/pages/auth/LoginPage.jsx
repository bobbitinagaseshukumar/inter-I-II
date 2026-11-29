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
  FileText,
  CalendarCheck2,
  ExternalLink,
} from 'lucide-react';
import { validatePassword, calculatePasswordStrength } from '../../utils/passwordPolicy';
import apiClient from '../../api/client';

/**
 * Institutional Portal Roles Configuration (6 Dedicated Access Roles)
 */
const ROLE_CONFIGS = {
  student: {
    id: 'student',
    title: 'Student',
    portalName: 'Student Academic Portal',
    badge: 'STU Portal',
    icon: GraduationCap,
    accentColor: '#2563EB',
    colorClass: 'text-blue-600',
    bgTintClass: 'bg-blue-50/80',
    borderClass: 'border-blue-500 shadow-blue-500/10 ring-2 ring-blue-500/20 bg-blue-50/50',
    gradient: 'from-blue-600 to-indigo-600',
    buttonGradient: 'from-blue-600 via-blue-700 to-indigo-700 hover:from-blue-700 hover:to-indigo-800',
    identifierLabel: 'Student Roll Number or Registered Email',
    identifierPlaceholder: 'e.g. STU-2026-001 or student@collegeportal.edu',
    buttonText: 'Sign In to Student Portal',
    quickEmail: 'student@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Attendance records, published answer sheets, timetable & assignments',
    mfaRequired: false,
  },
  faculty: {
    id: 'faculty',
    title: 'Faculty',
    portalName: 'Faculty & Departmental Gateway',
    badge: 'Faculty Hub',
    icon: BookOpen,
    accentColor: '#059669',
    colorClass: 'text-emerald-600',
    bgTintClass: 'bg-emerald-50/80',
    borderClass: 'border-emerald-500 shadow-emerald-500/10 ring-2 ring-emerald-500/20 bg-emerald-50/50',
    gradient: 'from-emerald-600 to-teal-700',
    buttonGradient: 'from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800',
    identifierLabel: 'Faculty Employee Code or Official Email',
    identifierPlaceholder: 'e.g. FAC-1042 or faculty@collegeportal.edu',
    buttonText: 'Sign In to Faculty Portal',
    quickEmail: 'faculty@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Lecture periods, student evaluations, syllabus & homework assignments',
    mfaRequired: false,
  },
  principal: {
    id: 'principal',
    title: 'Principal',
    portalName: 'Principal Executive Office',
    badge: 'Executive',
    icon: Award,
    accentColor: '#4F46E5',
    colorClass: 'text-indigo-600',
    bgTintClass: 'bg-indigo-50/80',
    borderClass: 'border-indigo-500 shadow-indigo-500/10 ring-2 ring-indigo-500/20 bg-indigo-50/50',
    gradient: 'from-indigo-600 to-purple-700',
    buttonGradient: 'from-indigo-600 via-indigo-700 to-purple-700 hover:from-indigo-700 hover:to-purple-800',
    identifierLabel: 'Principal Official Email ID',
    identifierPlaceholder: 'principal@collegeportal.edu',
    buttonText: 'Sign In to Principal Portal',
    quickEmail: 'principal@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'College administration, faculty governance, admissions & academic approvals',
    mfaRequired: true,
  },
  chairman: {
    id: 'chairman',
    title: 'Chairman',
    portalName: 'Chairman & Super-Admin Console',
    badge: 'Super-Admin',
    icon: Shield,
    accentColor: '#D97706',
    colorClass: 'text-amber-600',
    bgTintClass: 'bg-amber-50/80',
    borderClass: 'border-amber-500 shadow-amber-500/10 ring-2 ring-amber-500/20 bg-amber-50/50',
    gradient: 'from-amber-600 to-orange-700',
    buttonGradient: 'from-amber-600 via-amber-700 to-orange-700 hover:from-amber-700 hover:to-orange-800',
    identifierLabel: 'Chairman Institutional Master Email',
    identifierPlaceholder: 'chairman@collegeportal.edu',
    buttonText: 'Sign In to Chairman Portal',
    quickEmail: 'chairman@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Supreme governance, institutional finance, campus infrastructure & audit logs',
    mfaRequired: true,
  },
  parent: {
    id: 'parent',
    title: 'Parent',
    portalName: 'Parent & Guardian Monitor',
    badge: 'Guardian',
    icon: Users,
    accentColor: '#9333EA',
    colorClass: 'text-purple-600',
    bgTintClass: 'bg-purple-50/80',
    borderClass: 'border-purple-500 shadow-purple-500/10 ring-2 ring-purple-500/20 bg-purple-50/50',
    gradient: 'from-purple-600 to-pink-600',
    buttonGradient: 'from-purple-600 via-purple-700 to-pink-700 hover:from-purple-700 hover:to-pink-800',
    identifierLabel: 'Registered Parent Email or Mobile Number',
    identifierPlaceholder: 'e.g. parent@collegeportal.edu or +91 98765 43210',
    buttonText: 'Sign In to Parent Portal',
    quickEmail: 'parent@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Ward attendance tracking, fee receipts, online payment proofs & progress',
    mfaRequired: false,
  },
  accountant: {
    id: 'accountant',
    title: 'Accountant',
    portalName: 'Finance & Accounts Department',
    badge: 'Fee Accounts',
    icon: CircleDollarSign,
    accentColor: '#0D9488',
    colorClass: 'text-teal-600',
    bgTintClass: 'bg-teal-50/80',
    borderClass: 'border-teal-500 shadow-teal-500/10 ring-2 ring-teal-500/20 bg-teal-50/50',
    gradient: 'from-teal-600 to-cyan-700',
    buttonGradient: 'from-teal-600 via-teal-700 to-cyan-700 hover:from-teal-700 hover:to-cyan-800',
    identifierLabel: 'Accounts Staff Email or Counter ID',
    identifierPlaceholder: 'accountant@collegeportal.edu',
    buttonText: 'Sign In to Accountant Portal',
    quickEmail: 'accountant@collegeportal.edu',
    quickPass: 'College@2026A',
    description: 'Fee collection counter, cash register, UTR verification & receipts',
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

  const { login, user } = useAuth();
  const navigate = useNavigate();

  // Redirect if session is already active
  useEffect(() => {
    if (user) {
      redirectToDashboard(user.role);
    }
  }, [user]);

  // Synchronize credentials on role selection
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
      setError('Please provide both your registered identifier and password.');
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
        window.location.reload(); // Refresh session state into AuthProvider
      } else {
        setError(response.message || 'Invalid credentials or unauthorized for this portal.');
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
    <div className="min-h-screen w-full bg-[#050C1F] text-[#0F172A] flex flex-col lg:flex-row antialiased selection:bg-blue-600 selection:text-white">
      {/* =========================================================================
          LEFT SECTION — MAJESTIC COLLEGE BRANDING & VISUAL EXPERIENCE (~56% Desktop)
          ========================================================================= */}
      <section className="relative w-full lg:w-[56%] min-h-[460px] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden bg-[#050C1F]">
        {/* Cinematic Backdrop Image with Deep Navy Gradient Treatment */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1600&auto=format&fit=crop&q=85"
            alt="Apex College Campus Architecture"
            className="w-full h-full object-cover object-center transform scale-105 filter brightness-[0.45] contrast-[1.15]"
          />
          {/* Multi-layered Deep Navy & Royal Midnight Blue Overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#040816] via-[#08122C]/90 to-[#040816]/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#040816]/95 via-[#091535]/85 to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.22)_0%,transparent_65%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(79,70,229,0.18)_0%,transparent_60%)]" />
          
          {/* Subtle Geometric Academic Dot Pattern */}
          <div
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(#FFFFFF 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        {/* Top Header — Institutional Identity & Crest */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3.5 group">
            {/* Custom Institutional Emblem Medallion */}
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 border border-blue-400/40 shadow-lg shadow-blue-900/40 flex items-center justify-center text-white transition-transform group-hover:scale-105">
              <GraduationCap className="w-7 h-7 text-white drop-shadow-sm" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg sm:text-xl text-white tracking-tight block">
                  Apex College
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 uppercase tracking-wider">
                  Est. 2004
                </span>
              </div>
              <span className="text-xs font-medium text-slate-300 tracking-wide block">
                Intermediate & Degree Campus • Code: 24018
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-white/10 hover:bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-lg border border-white/15 transition-all shadow-sm"
          >
            <span>Campus Website</span>
            <ExternalLink className="w-3.5 h-3.5 text-blue-300" />
          </Link>
        </div>

        {/* Centerpiece — Institutional Philosophy & Academic Grandeur */}
        <div className="relative z-10 my-auto py-8 lg:py-12 max-w-2xl">
          {/* Accreditation & Regulatory Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-950/70 border border-blue-500/30 backdrop-blur-md text-blue-200 text-xs font-semibold tracking-wide mb-6 shadow-inner">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Recognized by BIEAP & Affiliated to State University</span>
          </div>

          {/* Hero Typography */}
          <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black text-white tracking-tight leading-[1.12]">
            LEARN. GROW. <br />
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-indigo-300 bg-clip-text text-transparent">
              BUILD YOUR FUTURE.
            </span>
          </h1>

          <p className="mt-5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl font-normal">
            A unified, intelligent digital campus connecting students, faculty, parents,
            and college administration with institutional security, automated scheduling,
            and academic excellence.
          </p>

          {/* 3 Floating Glassmorphic Institutional Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-8 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10 backdrop-blur-md hover:border-blue-500/30 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center mb-2.5">
                <CalendarCheck2 className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-white tracking-tight">Autonomous Scheduling</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                Zero conflict timetables with smart laboratory allocations.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10 backdrop-blur-md hover:border-emerald-500/30 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center mb-2.5">
                <FileText className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-white tracking-tight">Academic Documents</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                Verified digital answer sheets and scheduled question papers.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10 backdrop-blur-md hover:border-amber-500/30 transition-colors">
              <div className="w-8 h-8 rounded-lg bg-amber-600/20 text-amber-400 flex items-center justify-center mb-2.5">
                <Shield className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-white tracking-tight">Privileged Governance</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                Super-Admin MFA security & accountant fee reconciliation.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Strip — Security & Institutional Accreditations */}
        <div className="relative z-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>Permanent Affiliation Code: 24018</span>
            </span>
            <span className="hidden sm:inline text-slate-600">•</span>
            <span className="hidden sm:inline text-slate-300">NAAC A-Grade Equivalent</span>
          </div>

          <div className="flex items-center gap-2 text-slate-400 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>256-Bit Cryptographic TLS Gateway</span>
          </div>
        </div>
      </section>

      {/* =========================================================================
          RIGHT SECTION — PREMIUM AUTHENTICATION EXPERIENCE (~44% Desktop)
          ========================================================================= */}
      <section className="relative w-full lg:w-[44%] min-h-screen bg-white flex flex-col justify-between p-6 sm:p-10 lg:p-12 shadow-2xl z-10 border-t lg:border-t-0 lg:border-l border-slate-200">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Institutional Portal Gateway
            </span>
          </div>

          <Link
            to="/"
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition-colors"
          >
            <span>Return to Homepage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Main Authentication Card Content */}
        <div className="my-auto py-6 max-w-lg w-full mx-auto">
          {/* Header Typography */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-2">
              <div
                className={`w-10 h-10 rounded-xl ${currentRole.bgTintClass} ${currentRole.colorClass} flex items-center justify-center shadow-xs transition-colors`}
              >
                <RoleIcon className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Apex Education Cloud
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {currentRole.badge}
                </span>
              </div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              {currentRole.portalName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Select your role and provide your authorized institutional credentials.
            </p>
          </div>

          {/* 6-Role Selector Grid (2 rows x 3 columns on desktop, 3x2 on mobile) */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Select Access Role
              </label>
              <span className="text-[11px] font-semibold text-blue-600">
                6 Roles Configured
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {ROLE_LIST.map((item) => {
                const ItemIcon = item.icon;
                const isSelected = selectedRole === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleRoleSelect(item.id)}
                    className={`
                      relative flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-xl border text-center transition-all duration-150
                      ${
                        isSelected
                          ? `${item.borderClass} font-bold text-slate-900 shadow-sm`
                          : 'border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/80 bg-white text-slate-600'
                      }
                    `}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[9px] shadow-xs">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg mb-1.5 flex items-center justify-center transition-colors ${
                        isSelected ? item.bgTintClass : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <ItemIcon className={`w-4 h-4 ${isSelected ? item.colorClass : 'text-slate-500'}`} />
                    </div>
                    <span className="text-xs font-semibold tracking-tight block">
                      {item.title}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal truncate max-w-full">
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Role Status Bar */}
          <div className="mb-5 p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 truncate">
              <RoleIcon className={`w-4 h-4 flex-shrink-0 ${currentRole.colorClass}`} />
              <span className="text-slate-600 truncate">
                Authenticating as <strong className="text-slate-900 font-semibold">{currentRole.title}</strong>
              </span>
            </div>

            {currentRole.mfaRequired && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 flex-shrink-0">
                <ShieldAlert className="w-3 h-3 text-amber-600" />
                MFA Enforced
              </span>
            )}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{error}</div>
            </div>
          )}

          {/* Authentication Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Identifier Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 tracking-tight">
                {currentRole.identifierLabel} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={currentRole.identifierPlaceholder}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 bg-slate-50/50 hover:bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all font-medium"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-tight">
                  Account Password <span className="text-red-500">*</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setShowPolicyHelper(true)}
                  required
                  placeholder="Enter authorized password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-300 bg-slate-50/50 hover:bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition-all font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Policy & Strength Live Helper */}
              {showPolicyHelper && password && (
                <div className="mt-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1.5 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between font-semibold text-slate-600">
                    <span>Password Security Strength:</span>
                    <span
                      className={`font-bold ${
                        passwordStrength.color === 'emerald'
                          ? 'text-emerald-600'
                          : passwordStrength.color === 'blue'
                          ? 'text-blue-600'
                          : passwordStrength.color === 'amber'
                          ? 'text-amber-600'
                          : 'text-red-500'
                      }`}
                    >
                      {passwordStrength.label}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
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
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-500 pt-0.5 text-[10px]">
                    <span className={`flex items-center gap-1 ${passwordRules.minLength ? 'text-emerald-600 font-semibold' : ''}`}>
                      {passwordRules.minLength ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                      Min 8 characters
                    </span>
                    <span className={`flex items-center gap-1 ${passwordRules.uppercase ? 'text-emerald-600 font-semibold' : ''}`}>
                      {passwordRules.uppercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                      Uppercase (A-Z)
                    </span>
                    <span className={`flex items-center gap-1 ${passwordRules.lowercase ? 'text-emerald-600 font-semibold' : ''}`}>
                      {passwordRules.lowercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                      Lowercase (a-z)
                    </span>
                    <span className={`flex items-center gap-1 ${passwordRules.number ? 'text-emerald-600 font-semibold' : ''}`}>
                      {passwordRules.number ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                      Number (0-9)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Remember Me & Security Lock Strip */}
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                />
                <span className="font-medium text-slate-600">Remember this device</span>
              </label>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>256-bit SSL</span>
              </span>
            </div>

            {/* Submit Action Button */}
            <button
              type="submit"
              disabled={loading}
              className={`
                w-full py-3.5 px-6 rounded-xl font-bold text-sm text-white shadow-md transition-all duration-150
                flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed
                bg-gradient-to-r ${currentRole.buttonGradient} active:scale-[0.99]
              `}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Authorized Credentials...</span>
                </>
              ) : (
                <>
                  <span>{currentRole.buttonText}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Assistant (1-Click Evaluation Drawer) */}
          <div className="mt-6 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setDemoDrawerOpen(!demoDrawerOpen)}
              className="w-full flex items-center justify-between py-1 text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Quick Evaluation Demo Logins (1-Click Fill)</span>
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
                          ? 'border-blue-400 bg-blue-50/70 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }
                    `}
                  >
                    <div className="font-bold text-slate-900 capitalize flex items-center justify-between text-[11px]">
                      <span>{item.title}</span>
                      <span className="text-[10px] font-mono text-slate-400">College@2026A</span>
                    </div>
                    <div className="text-slate-500 text-[10px] truncate mt-0.5 font-mono">
                      {item.quickEmail}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Support Information */}
        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-400 space-y-1">
          <p className="font-medium text-slate-500">
            Apex Intermediate & Degree College • College Code: 24018
          </p>
          <p className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <span>Admissions & IT Helpdesk:</span>
            <a href="tel:+919876543210" className="text-blue-600 hover:underline font-semibold flex items-center gap-1">
              <Phone className="w-3 h-3" />
              <span>+91 98765-43210</span>
            </a>
          </p>
          <p className="text-[10px] text-slate-400 pt-1">
            © {new Date().getFullYear()} Apex College Management System. All institutional rights reserved.
          </p>
        </div>

        {/* =========================================================================
            MFA PRIVILEGED SECURITY CODE MODAL (For Chairman & Principal Super-Admins)
            ========================================================================= */}
        {mfaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 animate-in zoom-in-95 duration-150">
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-50 text-amber-600 mb-3 border border-amber-200 shadow-xs">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  Privileged Security Verification
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  A 6-digit cryptographic security code has been dispatched to your official registered email:
                  <br />
                  <strong className="text-slate-800 font-semibold">{maskedEmail}</strong>
                </p>
              </div>

              {mfaError && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{mfaError}</span>
                </div>
              )}

              <form onSubmit={handleMfaSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 text-center">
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
                    className="w-full text-center text-2xl font-black tracking-widest py-3 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 focus:outline-none focus:bg-white focus:ring-4 focus:ring-amber-200 focus:border-amber-500"
                  />
                  <p className="text-[11px] text-center text-slate-400 mt-2">
                    (In testing environments, enter code <strong className="text-slate-700">123456</strong> or inspect Brevo email)
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setMfaModalOpen(false)}
                    className="flex-1 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={mfaLoading || mfaCode.length !== 6}
                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-bold text-xs shadow-md transition-all disabled:opacity-60"
                  >
                    {mfaLoading ? 'Verifying Passcode...' : 'Confirm & Proceed'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default LoginPage;
