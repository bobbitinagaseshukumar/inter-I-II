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
  Eye,
  EyeOff,
  User,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  KeyRound,
  RefreshCw,
  X,
  ExternalLink,
} from 'lucide-react';
import apiClient from '../../api/client';

/**
 * 6 Institutional Roles Configuration
 */
const ROLE_CONFIGS = {
  student: {
    id: 'student',
    title: 'Student Login',
    roleName: 'Student',
    icon: GraduationCap,
    badgeColor: 'from-blue-500 to-indigo-600',
    identifierLabel: 'Admission Number / Roll Number',
    identifierPlaceholder: 'e.g. STU-2026-001 or student@collegeportal.edu',
    quickEmail: 'student@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    flankTitle: 'Academic Excellence',
    flankSubtitle: 'Striving for higher goals',
    flankImage: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&auto=format&fit=crop&q=80',
  },
  faculty: {
    id: 'faculty',
    title: 'Faculty Login',
    roleName: 'Faculty',
    icon: BookOpen,
    badgeColor: 'from-emerald-500 to-teal-600',
    identifierLabel: 'Faculty Employee Code / Email',
    identifierPlaceholder: 'e.g. FAC-1042 or faculty@collegeportal.edu',
    quickEmail: 'faculty@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    flankTitle: 'Distinguished Faculty',
    flankSubtitle: 'Mentoring future leaders',
    flankImage: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&auto=format&fit=crop&q=80',
  },
  principal: {
    id: 'principal',
    title: 'Principal Login',
    roleName: 'Principal',
    icon: Award,
    badgeColor: 'from-indigo-500 to-purple-600',
    identifierLabel: 'Principal Official Email ID',
    identifierPlaceholder: 'principal@collegeportal.edu',
    quickEmail: 'principal@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: true,
    flankTitle: 'Academic Leadership',
    flankSubtitle: 'Guiding institutional vision',
    flankImage: 'https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop&q=80',
  },
  chairman: {
    id: 'chairman',
    title: 'Chairman Login',
    roleName: 'Chairman',
    icon: Shield,
    badgeColor: 'from-amber-500 to-orange-600',
    identifierLabel: 'Chairman Master Email ID',
    identifierPlaceholder: 'chairman@collegeportal.edu',
    quickEmail: 'chairman@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: true,
    flankTitle: 'Board of Governance',
    flankSubtitle: 'Strategic leadership & vision',
    flankImage: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80',
  },
  parent: {
    id: 'parent',
    title: 'Parent Login',
    roleName: 'Parent',
    icon: Users,
    badgeColor: 'from-purple-500 to-pink-600',
    identifierLabel: 'Registered Parent Email / Mobile',
    identifierPlaceholder: 'e.g. parent@collegeportal.edu or +91 98765-43210',
    quickEmail: 'parent@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    flankTitle: 'A Supportive Community',
    flankSubtitle: 'Together we grow',
    flankImage: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80',
  },
  accountant: {
    id: 'accountant',
    title: 'Accountant Login',
    roleName: 'Accountant',
    icon: CircleDollarSign,
    badgeColor: 'from-teal-500 to-cyan-600',
    identifierLabel: 'Official Accountant Email ID',
    identifierPlaceholder: 'accountant@collegeportal.edu',
    quickEmail: 'accountant@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    flankTitle: 'Financial Governance',
    flankSubtitle: 'Transparent fee management',
    flankImage: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80',
  },
};

const ROLE_KEYS = ['student', 'faculty', 'principal', 'chairman', 'parent', 'accountant'];

/**
 * Authentic Golden Laurel Seal SVG
 */
const GoldCollegeSeal = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="35%" stopColor="#F59E0B" />
        <stop offset="70%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
      <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1E3A8A" />
        <stop offset="100%" stopColor="#0B1536" />
      </linearGradient>
    </defs>
    {/* Laurel Wreath Left */}
    <path
      d="M30 75C22 68 18 55 20 42C21 34 25 28 30 22C29 25 28 30 29 35C24 40 23 48 26 56C28 62 33 67 36 70L30 75Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M26 38C22 34 23 27 27 23C27 27 29 31 31 34C29 36 27 37 26 38Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M22 52C18 49 18 42 22 39C23 43 25 47 27 50C25 51 23 52 22 52Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M24 66C20 63 21 57 25 54C26 58 28 61 31 64C28 65 26 66 24 66Z"
      fill="url(#goldGrad)"
    />
    {/* Laurel Wreath Right */}
    <path
      d="M70 75C78 68 82 55 80 42C79 34 75 28 70 22C71 25 72 30 71 35C76 40 77 48 74 56C72 62 67 67 64 70L70 75Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M74 38C78 34 77 27 73 23C73 27 71 31 69 34C71 36 73 37 74 38Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M78 52C82 49 82 42 78 39C77 43 75 47 73 50C75 51 77 52 78 52Z"
      fill="url(#goldGrad)"
    />
    <path
      d="M76 66C80 63 79 57 75 54C74 58 72 61 69 64C72 65 74 66 76 66Z"
      fill="url(#goldGrad)"
    />
    {/* Central Shield */}
    <path
      d="M50 18C59 18 68 22 68 22V52C68 66 50 78 50 78C50 78 32 66 32 52V22C32 22 41 18 50 18Z"
      fill="url(#shieldGrad)"
      stroke="url(#goldGrad)"
      strokeWidth="2.5"
    />
    {/* Inner Crest Elements - Open Book & Star */}
    <path
      d="M40 42C43 40 47 41 50 43C53 41 57 40 60 42V56C57 54 53 54 50 56C47 54 43 54 40 56V42Z"
      fill="none"
      stroke="url(#goldGrad)"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line x1="50" y1="43" x2="50" y2="56" stroke="url(#goldGrad)" strokeWidth="1.5" />
    {/* Star / Torch at top of shield */}
    <polygon points="50,26 52,31 57,31 53,34 55,39 50,36 45,39 47,34 43,31 48,31" fill="url(#goldGrad)" />
    {/* Base Ribbon */}
    <path
      d="M28 78C35 75 42 74 50 74C58 74 65 75 72 78L68 83C62 81 56 80 50 80C44 80 38 81 32 83L28 78Z"
      fill="url(#goldGrad)"
    />
  </svg>
);

/**
 * Google & Microsoft SSO Authentic SVGs
 */
const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

const MicrosoftIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 23 23">
    <path fill="#f35325" d="M1 1h10v10H1z" />
    <path fill="#81bc06" d="M12 1h10v10H12z" />
    <path fill="#05a6f0" d="M1 12h10v10H1z" />
    <path fill="#ffba08" d="M12 12h10v10H12z" />
  </svg>
);

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get('role');
  const validInitialRole = ROLE_CONFIGS[initialRoleParam] ? initialRoleParam : 'student';

  const [currentRoleIndex, setCurrentRoleIndex] = useState(
    Math.max(0, ROLE_KEYS.indexOf(validInitialRole))
  );

  const activeRoleKey = ROLE_KEYS[currentRoleIndex] || 'student';
  const currentRole = ROLE_CONFIGS[activeRoleKey];

  // Dynamic branding settings loaded from database
  const [portalSettings, setPortalSettings] = useState({
    college_name: 'Apex Intermediate & Degree College',
    tagline: 'Learn • Grow • Excel',
    code: '24018',
    welcome_heading: 'Welcome to Our',
    welcome_subheading: 'Digital Campus',
    welcome_description: 'Building a brighter future through quality education',
    campus_background_url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90',
    welcome_card_image_url: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1000&auto=format&fit=crop&q=85',
    footer_text: 'Empowering Minds, Shaping Futures',
    social_links: {
      facebook: 'https://facebook.com',
      youtube: 'https://youtube.com',
      instagram: 'https://instagram.com',
      linkedin: 'https://linkedin.com',
      x: 'https://x.com',
    },
  });

  // Form State
  const [email, setEmail] = useState(currentRole.quickEmail || '');
  const [password, setPassword] = useState(currentRole.quickPass || '');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Quick Demo Credentials Drawer & Role Picker Modal
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  // MFA Modal state (Privileged access for Chairman & Principal)
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState('');

  // Live formatted clock
  const [liveTime, setLiveTime] = useState('');

  const { user } = useAuth();
  const navigate = useNavigate();

  // Load Dynamic Portal Design Settings from DB
  useEffect(() => {
    const fetchPortalSettings = async () => {
      try {
        const res = await apiClient.get('/settings/portal-design');
        if (res.success && res.data) {
          setPortalSettings((prev) => ({
            ...prev,
            ...res.data,
          }));
        }
      } catch {
        // Fallback gracefully to default state
      }
    };
    fetchPortalSettings();
  }, []);

  // Update Live Time clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
      setLiveTime(now.toLocaleDateString('en-US', options));
    };
    updateClock();
    const timer = setInterval(updateClock, 60000);
    return () => clearInterval(timer);
  }, []);

  // Sync credentials on role change
  useEffect(() => {
    const cfg = ROLE_CONFIGS[activeRoleKey];
    if (cfg) {
      setEmail(cfg.quickEmail);
      setPassword(cfg.quickPass);
      setError('');
    }
  }, [activeRoleKey]);

  // Redirect if already authenticated
  useEffect(() => {
    if (user) {
      redirectToDashboard(user.role);
    }
  }, [user]);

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

  // Carousel Navigation Handlers
  const handleNextRole = () => {
    setCurrentRoleIndex((prev) => (prev + 1) % ROLE_KEYS.length);
  };

  const handlePrevRole = () => {
    setCurrentRoleIndex((prev) => (prev - 1 + ROLE_KEYS.length) % ROLE_KEYS.length);
  };

  const selectRoleByIndex = (idx) => {
    setCurrentRoleIndex(idx);
    setRoleModalOpen(false);
  };

  // Login Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide your login credentials to continue.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', {
        email: email.trim(),
        password,
        role: activeRoleKey,
      });

      if (response.success && response.data) {
        if (response.data.requireMfa) {
          setMfaToken(response.data.mfaToken);
          setMaskedEmail(response.data.maskedEmail || email);
          setMfaModalOpen(true);
          setLoading(false);
          return;
        }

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

  // MFA Verification Submit
  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setMfaError('');

    if (!mfaCode || mfaCode.trim().length !== 6) {
      setMfaError('Please enter the 6-digit verification code sent to your email.');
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

  // Neighbor roles for 3D flanking panels
  const leftFlankIndex = (currentRoleIndex - 1 + ROLE_KEYS.length) % ROLE_KEYS.length;
  const rightFlankIndex = (currentRoleIndex + 1) % ROLE_KEYS.length;
  const leftFlankRole = ROLE_CONFIGS[ROLE_KEYS[leftFlankIndex]];
  const rightFlankRole = ROLE_CONFIGS[ROLE_KEYS[rightFlankIndex]];

  const LeftFlankIcon = leftFlankRole.icon;
  const RightFlankIcon = rightFlankRole.icon;
  const RoleActiveIcon = currentRole.icon;

  // Split college name for two-tiered top logo
  const collegeWords = (portalSettings.college_name || 'Apex Intermediate & Degree College').split(' ');
  const collegePrimaryName = collegeWords.slice(0, Math.ceil(collegeWords.length / 2)).join(' ');
  const collegeSecondaryName = collegeWords.slice(Math.ceil(collegeWords.length / 2)).join(' ');

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#020617] text-slate-100 flex flex-col justify-between antialiased selection:bg-amber-500 selection:text-slate-950">
      {/* =========================================================================
          1. CINEMATIC FULL-SCREEN CAMPUS BACKDROP & AMBIENT NIGHT LIGHTING
          ========================================================================= */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {/* Full-bleed high-res campus background */}
        <img
          src={portalSettings.campus_background_url}
          alt="Majestic College Campus"
          className="w-full h-full object-cover object-center filter brightness-[0.32] contrast-[1.25] saturate-[0.9]"
        />

        {/* Cinematic deep navy, sapphire & dusk gradients */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-[#030c24]/85 to-[#020617]/90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#020617]/95 via-transparent to-[#020617]/95" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(37,99,235,0.22)_0%,transparent_65%)]" />

        {/* Wet Plaza Floor Reflection & Horizon Glow */}
        <div className="absolute bottom-0 inset-x-0 h-2/5 bg-gradient-to-t from-[#020617] via-[#040e28]/70 to-transparent" />
      </div>

      {/* =========================================================================
          2. TOP HEADER BAR (Logo & Secure Status)
          ========================================================================= */}
      <header className="relative z-20 px-6 sm:px-12 py-5 flex items-center justify-between">
        {/* Top Left: Golden Seal & Two-tiered College Name */}
        <div className="flex items-center gap-3.5 group cursor-pointer" onClick={() => navigate('/')}>
          <div className="relative flex-shrink-0 drop-shadow-[0_0_12px_rgba(245,158,11,0.4)]">
            <GoldCollegeSeal className="w-12 h-12 sm:w-14 sm:h-14" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif tracking-[0.2em] uppercase font-bold text-base sm:text-lg text-white drop-shadow-sm leading-tight">
              {collegePrimaryName || 'APEX'}
            </span>
            <span className="font-serif tracking-[0.16em] uppercase font-semibold text-xs sm:text-sm text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 drop-shadow-sm leading-tight">
              {collegeSecondaryName || 'COLLEGE'}
            </span>
          </div>
        </div>

        {/* Top Right: Secure Portal Status & Live Clock */}
        <div className="flex items-center gap-3 text-xs sm:text-sm font-medium text-slate-300">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/60 border border-slate-700/60 backdrop-blur-md shadow-sm">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline text-slate-200">Secure College Portal</span>
          </div>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <div className="hidden sm:flex items-center gap-1.5 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{liveTime || 'Mon, Dec 1, 2025'}</span>
          </div>
          {/* Quick Demo Helper Trigger */}
          <button
            onClick={() => setDemoDrawerOpen(!demoDrawerOpen)}
            className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 transition-all text-2xs uppercase tracking-wider font-bold flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Quick Login</span>
          </button>
        </div>
      </header>

      {/* =========================================================================
          3. MAIN 3D ROTATING PORTAL HERO STAGE (The Reference Experience)
          ========================================================================= */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 my-auto py-2">
        {/* Glowing Circular Pedestal Ring on Floor */}
        <div className="absolute -bottom-8 sm:-bottom-12 w-[650px] sm:w-[950px] h-[180px] sm:h-[240px] pointer-events-none rounded-[100%] border border-cyan-400/50 shadow-[0_0_60px_rgba(56,189,248,0.55),inset_0_0_40px_rgba(56,189,248,0.35)] opacity-85 transform -rotate-x-60" />
        <div className="absolute -bottom-6 sm:-bottom-10 w-[550px] sm:w-[820px] h-[140px] sm:h-[190px] pointer-events-none rounded-[100%] border border-amber-400/40 shadow-[0_0_35px_rgba(245,158,11,0.4)] opacity-70 transform -rotate-x-60" />

        {/* 3D Perspective Stage Container */}
        <div className="relative w-full max-w-6xl flex items-center justify-center [perspective:1800px]">
          {/* Left Navigation Circular Arrow */}
          <button
            onClick={handlePrevRole}
            aria-label="Previous Portal"
            className="absolute left-2 sm:left-4 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-slate-900/70 border border-slate-700/80 hover:border-cyan-400/80 text-white flex items-center justify-center backdrop-blur-xl shadow-[0_0_20px_rgba(0,0,0,0.6)] hover:shadow-[0_0_25px_rgba(56,189,248,0.4)] hover:scale-105 active:scale-95 transition-all group"
          >
            <ChevronLeft className="w-6 h-6 text-slate-300 group-hover:text-cyan-400 transition-colors" />
          </button>

          {/* Right Navigation Circular Arrow */}
          <button
            onClick={handleNextRole}
            aria-label="Next Portal"
            className="absolute right-2 sm:right-4 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-slate-900/70 border border-slate-700/80 hover:border-cyan-400/80 text-white flex items-center justify-center backdrop-blur-xl shadow-[0_0_20px_rgba(0,0,0,0.6)] hover:shadow-[0_0_25px_rgba(56,189,248,0.4)] hover:scale-105 active:scale-95 transition-all group"
          >
            <ChevronRight className="w-6 h-6 text-slate-300 group-hover:text-cyan-400 transition-colors" />
          </button>

          {/* 3D Cylindrical Stage Wrap */}
          <div className="relative flex items-center justify-center w-full transition-all duration-700 ease-out [transform-style:preserve-3d]">
            {/* -------------------------------------------------------------
                LEFT FLANKING 3D PANEL (Perspective depth preview)
                ------------------------------------------------------------- */}
            <div
              onClick={handlePrevRole}
              className="hidden lg:flex flex-col justify-between absolute -left-20 w-[240px] xl:w-[280px] h-[510px] rounded-3xl overflow-hidden cursor-pointer select-none border border-blue-500/40 bg-gradient-to-b from-[#0e2554]/85 via-[#081738]/85 to-[#040e24]/90 backdrop-blur-md shadow-[0_0_35px_rgba(37,99,235,0.25)] opacity-60 hover:opacity-85 transition-all duration-500"
              style={{
                transform: 'perspective(1200px) rotateY(28deg) translateZ(-80px) scale(0.92)',
              }}
            >
              <div className="p-6 text-center flex flex-col items-center">
                <div className="p-3 rounded-2xl bg-blue-500/20 border border-blue-400/30 text-blue-300 mb-3">
                  <LeftFlankIcon className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-serif font-bold text-white tracking-wide">
                  {leftFlankRole.flankTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-light">
                  {leftFlankRole.flankSubtitle}
                </p>
              </div>
              <div className="relative h-44 w-full overflow-hidden mt-auto">
                <img
                  src={leftFlankRole.flankImage}
                  alt={leftFlankRole.flankTitle}
                  className="w-full h-full object-cover filter brightness-[0.55] contrast-[1.2]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-transparent" />
              </div>
            </div>

            {/* -------------------------------------------------------------
                THE TWIN MAIN FOREGROUND CARDS (Center Spotlight)
                ------------------------------------------------------------- */}
            <div className="flex flex-col lg:flex-row items-center justify-center gap-6 sm:gap-7 z-20 w-full max-w-4xl mx-auto px-2">
              {/* CARD 1: LEFT MAIN CARD — College Welcome & Identity Card */}
              <div className="relative w-full max-w-[430px] h-[560px] sm:h-[580px] rounded-[32px] overflow-hidden flex flex-col justify-between border border-blue-400/80 bg-gradient-to-b from-[#0e2554] via-[#091a3d] to-[#040d24] shadow-[0_0_40px_rgba(59,130,246,0.65),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-2xl transition-all duration-500 hover:shadow-[0_0_55px_rgba(59,130,246,0.85)]">
                {/* Top-left Golden Decorative Arc Ribbon */}
                <div className="absolute top-0 left-0 w-28 h-28 pointer-events-none">
                  <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
                    <path
                      d="M0 0C40 0 80 40 80 100"
                      stroke="url(#topGoldArc)"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="topGoldArc" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="60%" stopColor="#F59E0B" />
                        <stop offset="100%" stopColor="#78350F" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>

                {/* Card Top Section: Golden Seal, College Title & Welcome Headline */}
                <div className="relative z-10 pt-8 px-6 sm:px-8 text-center flex flex-col items-center">
                  {/* Golden Laurel Seal */}
                  <div className="drop-shadow-[0_0_15px_rgba(245,158,11,0.5)] mb-2">
                    <GoldCollegeSeal className="w-16 h-16 sm:w-18 sm:h-18" />
                  </div>

                  {/* College Name in Stately Serif */}
                  <h2 className="font-serif font-bold text-white text-base sm:text-lg tracking-[0.14em] uppercase leading-tight drop-shadow-sm">
                    {portalSettings.college_name}
                  </h2>

                  {/* Tagline */}
                  <p className="font-serif italic text-xs text-amber-200/90 tracking-widest mt-1">
                    {portalSettings.tagline}
                  </p>

                  {/* Big Headline */}
                  <div className="mt-5 sm:mt-6">
                    <span className="font-serif text-white text-2xl sm:text-3xl font-medium tracking-wide block leading-snug">
                      {portalSettings.welcome_heading}
                    </span>
                    <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 drop-shadow-[0_2px_16px_rgba(245,158,11,0.65)] block mt-0.5">
                      {portalSettings.welcome_subheading}
                    </span>
                  </div>

                  {/* Subtitle description */}
                  <p className="text-xs sm:text-sm text-slate-300 font-light mt-3 max-w-xs leading-relaxed">
                    {portalSettings.welcome_description}
                  </p>
                </div>

                {/* Card Bottom Section: High-Res Campus Architectural Image Seamlessly Blended */}
                <div className="relative h-52 sm:h-56 w-full overflow-hidden mt-auto">
                  <img
                    src={portalSettings.welcome_card_image_url}
                    alt="Campus Building Facade"
                    className="w-full h-full object-cover object-bottom filter brightness-[0.75] contrast-[1.15]"
                  />
                  {/* Smooth Mask Overlay blending image into upper blue card */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040d24]/90 via-[#091a3d]/40 to-transparent" />
                  <div className="absolute top-0 inset-x-0 h-14 bg-gradient-to-b from-[#091a3d] to-transparent" />
                </div>
              </div>

              {/* CARD 2: RIGHT MAIN CARD — Active Portal Login Card */}
              <div className="relative w-full max-w-[430px] h-[560px] sm:h-[580px] rounded-[32px] overflow-hidden flex flex-col justify-between border border-blue-400/80 bg-gradient-to-b from-[#0b1c40]/95 via-[#06122d]/95 to-[#030a1e]/98 shadow-[0_0_40px_rgba(59,130,246,0.6),inset_0_1px_1px_rgba(255,255,255,0.2)] backdrop-blur-2xl transition-all duration-500 hover:shadow-[0_0_55px_rgba(59,130,246,0.85)] p-6 sm:p-8">
                {/* Top Section: Glowing Circular Emblem Badge & Dynamic Title */}
                <div className="flex flex-col items-center text-center">
                  {/* Circular Glowing Emblem Badge */}
                  <div className="relative mb-3 p-1 rounded-full bg-gradient-to-b from-cyan-400 via-blue-500 to-amber-400 shadow-[0_0_22px_rgba(56,189,248,0.7)]">
                    <div className="w-14 h-14 rounded-full bg-[#071333] border border-blue-400/40 flex items-center justify-center text-cyan-300">
                      <RoleActiveIcon className="w-7 h-7" />
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <h3 className="font-serif text-2xl font-bold text-white tracking-wide">
                    {currentRole.title}
                  </h3>
                  <p className="text-xs text-slate-300 font-light mt-1">
                    Enter your <span className="text-cyan-400 font-medium">details</span> to continue
                  </p>
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="my-2 p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <span className="line-clamp-2">{error}</span>
                  </div>
                )}

                {/* Form Inputs Container */}
                <form onSubmit={handleSubmit} className="space-y-3.5 my-auto">
                  {/* Input 1: Admission / Employee / Email identifier */}
                  <div className="relative flex items-center rounded-full bg-[#0a1533]/80 border border-slate-700/80 focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/30 px-4 py-3 transition-all">
                    <User className="w-4 h-4 text-slate-400 flex-shrink-0 mr-3" />
                    <input
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={currentRole.identifierLabel}
                      autoComplete="username"
                      className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none font-sans"
                    />
                  </div>

                  {/* Input 2: Password with Show/Hide toggle */}
                  <div className="relative flex items-center rounded-full bg-[#0a1533]/80 border border-slate-700/80 focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/30 px-4 py-3 transition-all">
                    <Lock className="w-4 h-4 text-slate-400 flex-shrink-0 mr-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      autoComplete="current-password"
                      className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-400 hover:text-slate-200 ml-2 focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Remember Me & Forgot Password Row */}
                  <div className="flex items-center justify-between text-xs px-1 pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300 hover:text-white">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 rounded bg-slate-900 border-slate-700 text-blue-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                      <span>Remember Me</span>
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-blue-400 hover:text-cyan-300 font-medium transition-colors"
                    >
                      Forgot Password?
                    </Link>
                  </div>

                  {/* Glowing Amber-Gold Login Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-full py-3.5 px-6 font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:via-amber-400 hover:to-yellow-400 active:scale-[0.99] transition-all shadow-[0_0_25px_rgba(245,158,11,0.55)] hover:shadow-[0_0_35px_rgba(245,158,11,0.85)] flex items-center justify-center gap-2 text-base disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                  >
                    {loading ? (
                      <RefreshCw className="w-5 h-5 animate-spin text-slate-950" />
                    ) : (
                      <>
                        <ArrowRight className="w-5 h-5" />
                        <span>Login</span>
                      </>
                    )}
                  </button>
                </form>

                {/* SSO Divider & Social Options */}
                <div className="pt-2 text-center">
                  <div className="relative flex items-center justify-center my-2">
                    <div className="border-t border-slate-700/70 w-full" />
                    <span className="bg-[#071333] px-3 text-2xs text-slate-400 uppercase tracking-widest font-semibold">
                      Or continue with
                    </span>
                    <div className="border-t border-slate-700/70 w-full" />
                  </div>

                  {/* SSO Icon Buttons */}
                  <div className="flex items-center justify-center gap-4 my-2">
                    <button
                      type="button"
                      onClick={() => setError('Google Workspace SSO is configured for institutional domain accounts.')}
                      className="w-10 h-10 rounded-full bg-slate-900/80 border border-slate-700/80 hover:border-cyan-400 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-md"
                      title="Sign in with Google Workspace"
                    >
                      <GoogleIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => setError('Microsoft 365 Education SSO is configured for institutional accounts.')}
                      className="w-10 h-10 rounded-full bg-slate-900/80 border border-slate-700/80 hover:border-cyan-400 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-md"
                      title="Sign in with Microsoft 365"
                    >
                      <MicrosoftIcon />
                    </button>
                  </div>

                  {/* Back to Portal Selection */}
                  <button
                    type="button"
                    onClick={() => setRoleModalOpen(true)}
                    className="text-xs text-slate-400 hover:text-cyan-300 font-medium transition-colors flex items-center justify-center gap-1.5 mx-auto mt-2"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Back to Portal Selection</span>
                  </button>
                </div>
              </div>
            </div>

            {/* -------------------------------------------------------------
                RIGHT FLANKING 3D PANEL (Perspective depth preview)
                ------------------------------------------------------------- */}
            <div
              onClick={handleNextRole}
              className="hidden lg:flex flex-col justify-between absolute -right-20 w-[240px] xl:w-[280px] h-[510px] rounded-3xl overflow-hidden cursor-pointer select-none border border-blue-500/40 bg-gradient-to-b from-[#0e2554]/85 via-[#081738]/85 to-[#040e24]/90 backdrop-blur-md shadow-[0_0_35px_rgba(37,99,235,0.25)] opacity-60 hover:opacity-85 transition-all duration-500"
              style={{
                transform: 'perspective(1200px) rotateY(-28deg) translateZ(-80px) scale(0.92)',
              }}
            >
              <div className="p-6 text-center flex flex-col items-center">
                <div className="p-3 rounded-2xl bg-blue-500/20 border border-blue-400/30 text-blue-300 mb-3">
                  <RightFlankIcon className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-serif font-bold text-white tracking-wide">
                  {rightFlankRole.flankTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-light">
                  {rightFlankRole.flankSubtitle}
                </p>
              </div>
              <div className="relative h-44 w-full overflow-hidden mt-auto">
                <img
                  src={rightFlankRole.flankImage}
                  alt={rightFlankRole.flankTitle}
                  className="w-full h-full object-cover filter brightness-[0.55] contrast-[1.2]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-transparent" />
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Pagination Dots Resting on the Floor Ring */}
        <div className="relative z-20 flex items-center justify-center gap-2.5 mt-5">
          {ROLE_KEYS.map((key, idx) => {
            const isActive = idx === currentRoleIndex;
            return (
              <button
                key={key}
                onClick={() => selectRoleByIndex(idx)}
                aria-label={`Select ${ROLE_CONFIGS[key].roleName} portal`}
                className={`transition-all duration-300 rounded-full ${
                  isActive
                    ? 'w-3.5 h-3.5 bg-amber-400 ring-4 ring-amber-400/30 shadow-[0_0_12px_rgba(245,158,11,0.8)] scale-110'
                    : 'w-2.5 h-2.5 bg-slate-600 hover:bg-slate-400 hover:scale-110'
                }`}
              />
            );
          })}
        </div>
      </main>

      {/* =========================================================================
          4. BOTTOM FOOTER BAR (College Name & Social Links)
          ========================================================================= */}
      <footer className="relative z-20 px-6 sm:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 border-t border-slate-800/60 bg-[#020617]/85 backdrop-blur-md">
        {/* Left: Mini Graduation Cap + College Name & Tagline */}
        <div className="flex items-center gap-2 text-center sm:text-left">
          <GraduationCap className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span className="font-medium text-slate-300">
            {portalSettings.college_name}
          </span>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className="text-slate-400 hidden sm:inline">
            {portalSettings.footer_text}
          </span>
        </div>

        {/* Right: Social Media Icons (Facebook, YouTube, Instagram, LinkedIn, X) */}
        <div className="flex items-center gap-4 text-slate-400">
          {portalSettings.social_links?.facebook && (
            <a
              href={portalSettings.social_links.facebook}
              target="_blank"
              rel="noreferrer"
              className="hover:text-amber-400 transition-colors"
              aria-label="Facebook"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.youtube && (
            <a
              href={portalSettings.social_links.youtube}
              target="_blank"
              rel="noreferrer"
              className="hover:text-amber-400 transition-colors"
              aria-label="YouTube"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.instagram && (
            <a
              href={portalSettings.social_links.instagram}
              target="_blank"
              rel="noreferrer"
              className="hover:text-amber-400 transition-colors"
              aria-label="Instagram"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.linkedin && (
            <a
              href={portalSettings.social_links.linkedin}
              target="_blank"
              rel="noreferrer"
              className="hover:text-amber-400 transition-colors"
              aria-label="LinkedIn"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.x && (
            <a
              href={portalSettings.social_links.x}
              target="_blank"
              rel="noreferrer"
              className="hover:text-amber-400 transition-colors"
              aria-label="X"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          )}
        </div>
      </footer>

      {/* =========================================================================
          5. ROLE SELECTION MODAL ("Back to Portal Selection")
          ========================================================================= */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl rounded-3xl bg-[#091533] border border-blue-400/50 shadow-[0_0_50px_rgba(59,130,246,0.5)] p-6 sm:p-8">
            <button
              onClick={() => setRoleModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-6">
              <h3 className="font-serif text-2xl font-bold text-white">Select Your Access Portal</h3>
              <p className="text-xs text-slate-300 mt-1">
                Choose your institutional role to rotate directly to your authorized login console.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {ROLE_KEYS.map((key, idx) => {
                const cfg = ROLE_CONFIGS[key];
                const Icon = cfg.icon;
                const isSelected = idx === currentRoleIndex;
                return (
                  <button
                    key={key}
                    onClick={() => selectRoleByIndex(idx)}
                    className={`flex flex-col items-center p-4 rounded-2xl border text-center transition-all ${
                      isSelected
                        ? 'bg-gradient-to-b from-blue-600/40 to-indigo-600/30 border-cyan-400 shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-102'
                        : 'bg-slate-900/60 border-slate-700/70 hover:border-blue-400/60 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="p-3 rounded-full bg-slate-800/90 border border-slate-700 text-cyan-300 mb-2">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-semibold text-white">{cfg.roleName}</span>
                    <span className="text-2xs text-slate-400 mt-0.5">{cfg.flankTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. QUICK DEMO CREDENTIALS DRAWER (Instant Evaluation)
          ========================================================================= */}
      {demoDrawerOpen && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 w-80 rounded-2xl bg-[#091533]/95 border border-amber-400/50 shadow-[0_0_35px_rgba(245,158,11,0.4)] backdrop-blur-xl p-5 text-xs animate-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-700">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Quick Login Credentials</span>
            </div>
            <button
              onClick={() => setDemoDrawerOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-2xs text-slate-300 mt-2 mb-3">
            Click any account to automatically rotate the 3D portal and pre-populate credentials:
          </p>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {ROLE_KEYS.map((key, idx) => {
              const cfg = ROLE_CONFIGS[key];
              return (
                <button
                  key={key}
                  onClick={() => {
                    selectRoleByIndex(idx);
                    setEmail(cfg.quickEmail);
                    setPassword(cfg.quickPass);
                    setDemoDrawerOpen(false);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-slate-900/80 hover:bg-blue-900/40 border border-slate-700/60 hover:border-amber-400/60 transition-all flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <span>{cfg.roleName}</span>
                      {cfg.mfaRequired && (
                        <span className="text-3xs px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                          MFA
                        </span>
                      )}
                    </div>
                    <div className="text-3xs text-slate-400 font-mono mt-0.5">{cfg.quickEmail}</div>
                  </div>
                  <span className="text-2xs text-amber-400 font-medium">Use →</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          7. MFA VERIFICATION MODAL (Chairman & Principal High-Security Access)
          ========================================================================= */}
      {mfaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-[#091533] border border-blue-400/60 shadow-[0_0_50px_rgba(59,130,246,0.6)] p-6 sm:p-8">
            <button
              onClick={() => setMfaModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center mx-auto mb-3">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold text-white">Institutional MFA Verification</h3>
              <p className="text-xs text-slate-300 mt-1">
                A 6-digit security OTP code was dispatched to:
              </p>
              <p className="text-xs font-mono text-cyan-300 font-bold mt-0.5">{maskedEmail}</p>
            </div>

            {mfaError && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/70 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <span>{mfaError}</span>
              </div>
            )}

            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div>
                <label className="block text-2xs uppercase tracking-wider text-slate-400 font-semibold mb-1 text-center">
                  6-Digit OTP Security Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full text-center tracking-[0.5em] font-mono text-2xl font-bold py-3 rounded-2xl bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 text-white outline-none"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={mfaLoading || mfaCode.length !== 6}
                className="w-full rounded-full py-3 px-6 font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 active:scale-[0.99] transition-all shadow-[0_0_20px_rgba(245,158,11,0.6)] flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {mfaLoading ? (
                  <RefreshCw className="w-5 h-5 animate-spin text-slate-950" />
                ) : (
                  <span>Verify Code & Enter Portal</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
