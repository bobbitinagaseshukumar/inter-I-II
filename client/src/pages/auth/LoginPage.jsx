import React, { useState, useEffect, useRef } from 'react';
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
  Sparkles,
  KeyRound,
  RefreshCw,
  X,
  School,
  Compass,
} from 'lucide-react';
import apiClient from '../../api/client';
import {
  signInWithGoogleAuth,
  checkGoogleRedirectResult,
} from '../../services/firebase';

/**
 * 7 Distinct Portals (Welcome + 6 Institutional Roles)
 */
export const PORTALS = [
  {
    key: 'welcome',
    id: 'welcome',
    roleKey: 'student', // Default quick login target from welcome
    title: 'Digital Campus Welcome',
    roleName: 'Welcome',
    icon: School,
    flankTitle: 'Academic Excellence',
    flankSubtitle: 'Learn • Grow • Excel',
    flankImage: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Institutional Identifier',
    identifierPlaceholder: 'Student ID, Faculty Code, or Official Email',
    quickEmail: 'student@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    googleAllowed: true,
  },
  {
    key: 'student',
    id: 'student',
    roleKey: 'student',
    title: 'Student Login',
    roleName: 'Student',
    icon: GraduationCap,
    flankTitle: 'Student Life & Portal',
    flankSubtitle: 'Schedules, coursework & grades',
    flankImage: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Admission Number / Roll Number',
    identifierPlaceholder: 'e.g. STU-2026-001 or student@collegeportal.edu',
    quickEmail: 'student@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    googleAllowed: true,
  },
  {
    key: 'faculty',
    id: 'faculty',
    roleKey: 'faculty',
    title: 'Faculty Login',
    roleName: 'Faculty',
    icon: BookOpen,
    flankTitle: 'Distinguished Faculty',
    flankSubtitle: 'Classroom periods & homework',
    flankImage: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Faculty Employee Code / Email',
    identifierPlaceholder: 'e.g. FAC-1042 or faculty@collegeportal.edu',
    quickEmail: 'faculty@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    googleAllowed: true,
  },
  {
    key: 'principal',
    id: 'principal',
    roleKey: 'principal',
    title: 'Principal Login',
    roleName: 'Principal',
    icon: Award,
    flankTitle: 'Academic Leadership',
    flankSubtitle: 'Administration & governance',
    flankImage: 'https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Principal Official Email ID',
    identifierPlaceholder: 'bobbitinagaseshukumar@gmail.com',
    quickEmail: 'bobbitinagaseshukumar@gmail.com',
    quickPass: 'kumar@2409',
    mfaRequired: true,
    googleAllowed: false,
  },
  {
    key: 'chairman',
    id: 'chairman',
    roleKey: 'chairman',
    title: 'Chairman Login',
    roleName: 'Chairman',
    icon: Shield,
    flankTitle: 'Board of Governance',
    flankSubtitle: 'Strategic oversight & audit',
    flankImage: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Chairman Master Email ID',
    identifierPlaceholder: 'nagaseshukumarbobbiti@gmail.com',
    quickEmail: 'nagaseshukumarbobbiti@gmail.com',
    quickPass: 'seshu@2409',
    mfaRequired: true,
    googleAllowed: false,
  },
  {
    key: 'parent',
    id: 'parent',
    roleKey: 'parent',
    title: 'Parent Login',
    roleName: 'Parent',
    icon: Users,
    flankTitle: 'Supportive Community',
    flankSubtitle: 'Attendance & fee ledgers',
    flankImage: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Registered Parent Email / Mobile',
    identifierPlaceholder: 'e.g. parent@collegeportal.edu or +91 98765-43210',
    quickEmail: 'parent@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    googleAllowed: true,
  },
  {
    key: 'accountant',
    id: 'accountant',
    roleKey: 'accountant',
    title: 'Accountant Login',
    roleName: 'Accountant',
    icon: CircleDollarSign,
    flankTitle: 'Financial Governance',
    flankSubtitle: 'Cash registers & fee receipts',
    flankImage: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80',
    identifierLabel: 'Official Accountant Email ID',
    identifierPlaceholder: 'accountant@collegeportal.edu',
    quickEmail: 'accountant@collegeportal.edu',
    quickPass: 'College@2026A',
    mfaRequired: false,
    googleAllowed: false,
  },
];

/**
 * Dynamic Role Color Themes & Atmospheric Lighting Specifications
 */
export const PORTAL_THEMES = {
  welcome: {
    primaryBg: 'from-[#020617] via-[#040e28] to-[#020617]',
    spotlight: 'rgba(37, 99, 235, 0.30)',
    accentColor: '#F59E0B',
    accentText: 'text-amber-400',
    cardBorder: 'border-blue-400/80 shadow-[0_0_40px_rgba(59,130,246,0.55)]',
    cardBg: 'bg-gradient-to-b from-[#0e2554] via-[#091a3d] to-[#040d24]',
    ringBorder: 'border-blue-400/60 shadow-[0_0_55px_rgba(59,130,246,0.6),inset_0_0_35px_rgba(59,130,246,0.35)]',
    buttonGrad: 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-bold shadow-[0_0_25px_rgba(245,158,11,0.55)] hover:shadow-[0_0_35px_rgba(245,158,11,0.85)]',
    badgeGrad: 'from-amber-400 via-yellow-500 to-amber-600',
    badgeText: 'text-amber-300',
    dotActive: 'bg-amber-400 ring-4 ring-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.9)] scale-110',
    inputFocus: 'focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-500/30',
    googleBorder: 'border-amber-500/40 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.35)]',
    arrowHover: 'hover:border-amber-400 hover:text-amber-300',
  },
  student: {
    primaryBg: 'from-[#02081e] via-[#04153d] to-[#02081e]',
    spotlight: 'rgba(6, 182, 212, 0.35)',
    accentColor: '#06B6D4',
    accentText: 'text-cyan-400',
    cardBorder: 'border-cyan-400/80 shadow-[0_0_40px_rgba(6,182,212,0.6)]',
    cardBg: 'bg-gradient-to-b from-[#051c4a] via-[#031333] to-[#020b1f]',
    ringBorder: 'border-cyan-400/70 shadow-[0_0_60px_rgba(6,182,212,0.65),inset_0_0_40px_rgba(6,182,212,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-500 text-white font-bold shadow-[0_0_25px_rgba(6,182,212,0.55)] hover:shadow-[0_0_35px_rgba(6,182,212,0.85)]',
    badgeGrad: 'from-cyan-400 via-blue-500 to-cyan-300',
    badgeText: 'text-cyan-300',
    dotActive: 'bg-cyan-400 ring-4 ring-cyan-400/40 shadow-[0_0_14px_rgba(6,182,212,0.9)] scale-110',
    inputFocus: 'focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/30',
    googleBorder: 'border-cyan-500/40 hover:border-cyan-400 hover:shadow-[0_0_20px_rgba(6,182,212,0.35)]',
    arrowHover: 'hover:border-cyan-400 hover:text-cyan-300',
  },
  faculty: {
    primaryBg: 'from-[#02140d] via-[#052419] to-[#02140d]',
    spotlight: 'rgba(16, 185, 129, 0.32)',
    accentColor: '#10B981',
    accentText: 'text-emerald-400',
    cardBorder: 'border-emerald-400/80 shadow-[0_0_40px_rgba(16,185,129,0.6)]',
    cardBg: 'bg-gradient-to-b from-[#043322] via-[#032317] to-[#01140d]',
    ringBorder: 'border-emerald-400/70 shadow-[0_0_60px_rgba(16,185,129,0.65),inset_0_0_40px_rgba(16,185,129,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 text-white font-bold shadow-[0_0_25px_rgba(16,185,129,0.55)] hover:shadow-[0_0_35px_rgba(16,185,129,0.85)]',
    badgeGrad: 'from-emerald-400 via-teal-500 to-emerald-300',
    badgeText: 'text-emerald-300',
    dotActive: 'bg-emerald-400 ring-4 ring-emerald-400/40 shadow-[0_0_14px_rgba(16,185,129,0.9)] scale-110',
    inputFocus: 'focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/30',
    googleBorder: 'border-emerald-500/40 hover:border-emerald-400 hover:shadow-[0_0_20px_rgba(16,185,129,0.35)]',
    arrowHover: 'hover:border-emerald-400 hover:text-emerald-300',
  },
  principal: {
    primaryBg: 'from-[#0c041e] via-[#160833] to-[#0c041e]',
    spotlight: 'rgba(147, 51, 234, 0.35)',
    accentColor: '#A855F7',
    accentText: 'text-purple-300',
    cardBorder: 'border-purple-400/80 shadow-[0_0_40px_rgba(147,51,234,0.6)]',
    cardBg: 'bg-gradient-to-b from-[#2b0c4a] via-[#1c0833] to-[#0f041e]',
    ringBorder: 'border-purple-400/70 shadow-[0_0_60px_rgba(147,51,234,0.65),inset_0_0_40px_rgba(147,51,234,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-600 text-white font-bold shadow-[0_0_25px_rgba(147,51,234,0.55)] hover:shadow-[0_0_35px_rgba(147,51,234,0.85)]',
    badgeGrad: 'from-slate-200 via-purple-400 to-violet-500',
    badgeText: 'text-purple-200',
    dotActive: 'bg-purple-400 ring-4 ring-purple-400/40 shadow-[0_0_14px_rgba(147,51,234,0.9)] scale-110',
    inputFocus: 'focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-500/30',
    googleBorder: 'border-purple-500/40 hover:border-purple-400 hover:shadow-[0_0_20px_rgba(147,51,234,0.35)]',
    arrowHover: 'hover:border-purple-400 hover:text-purple-300',
  },
  chairman: {
    primaryBg: 'from-[#070707] via-[#140e03] to-[#070707]',
    spotlight: 'rgba(245, 158, 11, 0.38)',
    accentColor: '#F59E0B',
    accentText: 'text-amber-400',
    cardBorder: 'border-amber-400/90 shadow-[0_0_45px_rgba(245,158,11,0.65)]',
    cardBg: 'bg-gradient-to-b from-[#261904] via-[#191002] to-[#0a0701]',
    ringBorder: 'border-amber-400/80 shadow-[0_0_65px_rgba(245,158,11,0.7),inset_0_0_40px_rgba(245,158,11,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 text-slate-950 font-bold shadow-[0_0_30px_rgba(245,158,11,0.65)] hover:shadow-[0_0_45px_rgba(245,158,11,0.9)]',
    badgeGrad: 'from-amber-300 via-yellow-400 to-amber-500',
    badgeText: 'text-amber-300',
    dotActive: 'bg-amber-400 ring-4 ring-amber-400/50 shadow-[0_0_16px_rgba(245,158,11,1)] scale-110',
    inputFocus: 'focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-500/30',
    googleBorder: 'border-amber-500/40 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.35)]',
    arrowHover: 'hover:border-amber-400 hover:text-amber-300',
  },
  parent: {
    primaryBg: 'from-[#020d20] via-[#051d38] to-[#020d20]',
    spotlight: 'rgba(56, 189, 248, 0.35)',
    accentColor: '#38BDF8',
    accentText: 'text-sky-400',
    cardBorder: 'border-sky-400/80 shadow-[0_0_40px_rgba(56,189,248,0.6)]',
    cardBg: 'bg-gradient-to-b from-[#052347] via-[#031730] to-[#010d1c]',
    ringBorder: 'border-sky-400/70 shadow-[0_0_60px_rgba(56,189,248,0.65),inset_0_0_40px_rgba(56,189,248,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-600 text-white font-bold shadow-[0_0_25px_rgba(56,189,248,0.55)] hover:shadow-[0_0_35px_rgba(56,189,248,0.85)]',
    badgeGrad: 'from-sky-400 via-cyan-500 to-sky-300',
    badgeText: 'text-sky-300',
    dotActive: 'bg-sky-400 ring-4 ring-sky-400/40 shadow-[0_0_14px_rgba(56,189,248,0.9)] scale-110',
    inputFocus: 'focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-500/30',
    googleBorder: 'border-sky-500/40 hover:border-sky-400 hover:shadow-[0_0_20px_rgba(56,189,248,0.35)]',
    arrowHover: 'hover:border-sky-400 hover:text-sky-300',
  },
  accountant: {
    primaryBg: 'from-[#0b0f14] via-[#111820] to-[#0b0f14]',
    spotlight: 'rgba(34, 197, 94, 0.32)',
    accentColor: '#22C55E',
    accentText: 'text-green-400',
    cardBorder: 'border-green-400/80 shadow-[0_0_40px_rgba(34,197,94,0.6)]',
    cardBg: 'bg-gradient-to-b from-[#0e2c1c] via-[#091f13] to-[#05110a]',
    ringBorder: 'border-green-400/70 shadow-[0_0_60px_rgba(34,197,94,0.65),inset_0_0_40px_rgba(34,197,94,0.4)]',
    buttonGrad: 'bg-gradient-to-r from-emerald-700 via-green-600 to-teal-700 text-white font-bold shadow-[0_0_25px_rgba(34,197,94,0.55)] hover:shadow-[0_0_35px_rgba(34,197,94,0.85)]',
    badgeGrad: 'from-green-400 via-emerald-500 to-green-300',
    badgeText: 'text-green-300',
    dotActive: 'bg-green-400 ring-4 ring-green-400/40 shadow-[0_0_14px_rgba(34,197,94,0.9)] scale-110',
    inputFocus: 'focus-within:border-green-400 focus-within:ring-2 focus-within:ring-green-500/30',
    googleBorder: 'border-green-500/40 hover:border-green-400 hover:shadow-[0_0_20px_rgba(34,197,94,0.35)]',
    arrowHover: 'hover:border-green-400 hover:text-green-300',
  },
};

/**
 * Authentic Golden Laurel Seal SVG
 */
const GoldCollegeSeal = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sealGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="35%" stopColor="#F59E0B" />
        <stop offset="70%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
      <linearGradient id="sealShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1E3A8A" />
        <stop offset="100%" stopColor="#0B1536" />
      </linearGradient>
    </defs>
    <path d="M30 75C22 68 18 55 20 42C21 34 25 28 30 22C29 25 28 30 29 35C24 40 23 48 26 56C28 62 33 67 36 70L30 75Z" fill="url(#sealGoldGrad)" />
    <path d="M26 38C22 34 23 27 27 23C27 27 29 31 31 34C29 36 27 37 26 38Z" fill="url(#sealGoldGrad)" />
    <path d="M22 52C18 49 18 42 22 39C23 43 25 47 27 50C25 51 23 52 22 52Z" fill="url(#sealGoldGrad)" />
    <path d="M24 66C20 63 21 57 25 54C26 58 28 61 31 64C28 65 26 66 24 66Z" fill="url(#sealGoldGrad)" />
    <path d="M70 75C78 68 82 55 80 42C79 34 75 28 70 22C71 25 72 30 71 35C76 40 77 48 74 56C72 62 67 67 64 70L70 75Z" fill="url(#sealGoldGrad)" />
    <path d="M74 38C78 34 77 27 73 23C73 27 71 31 69 34C71 36 73 37 74 38Z" fill="url(#sealGoldGrad)" />
    <path d="M78 52C82 49 82 42 78 39C77 43 75 47 73 50C75 51 77 52 78 52Z" fill="url(#sealGoldGrad)" />
    <path d="M76 66C80 63 79 57 75 54C74 58 72 61 69 64C72 65 74 66 76 66Z" fill="url(#sealGoldGrad)" />
    <path d="M50 18C59 18 68 22 68 22V52C68 66 50 78 50 78C50 78 32 66 32 52V22C32 22 41 18 50 18Z" fill="url(#sealShieldGrad)" stroke="url(#sealGoldGrad)" strokeWidth="2.5" />
    <path d="M40 42C43 40 47 41 50 43C53 41 57 40 60 42V56C57 54 53 54 50 56C47 54 43 54 40 56V42Z" fill="none" stroke="url(#sealGoldGrad)" strokeWidth="2" strokeLinecap="round" />
    <line x1="50" y1="43" x2="50" y2="56" stroke="url(#sealGoldGrad)" strokeWidth="1.5" />
    <polygon points="50,26 52,31 57,31 53,34 55,39 50,36 45,39 47,34 43,31 48,31" fill="url(#sealGoldGrad)" />
    <path d="M28 78C35 75 42 74 50 74C58 74 65 75 72 78L68 83C62 81 56 80 50 80C44 80 38 81 32 83L28 78Z" fill="url(#sealGoldGrad)" />
  </svg>
);

/**
 * Authentic Official Google "G" SVG (Official multi-color logo preserved)
 */
const GoogleLogo = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
);

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get('role');
  const validInitialIndex = PORTALS.findIndex((p) => p.key === initialRoleParam);

  // Active portal index and 3D rotation direction
  const [currentIndex, setCurrentIndex] = useState(validInitialIndex >= 0 ? validInitialIndex : 0);
  const [rotationDirection, setRotationDirection] = useState('next');
  const [hasInteracted, setHasInteracted] = useState(false);

  const activePortal = PORTALS[currentIndex];
  const activeTheme = PORTAL_THEMES[activePortal.key] || PORTAL_THEMES.welcome;

  // Dynamic branding settings loaded from database
  const [portalSettings, setPortalSettings] = useState({
    college_name: 'Apex Intermediate & Degree College',
    tagline: 'Learn • Grow • Excel',
    code: '24018',
    logo_url: '',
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

  const [logoImgFailed, setLogoImgFailed] = useState(false);

  // Form State
  const [email, setEmail] = useState(activePortal.quickEmail || '');
  const [password, setPassword] = useState(activePortal.quickPass || '');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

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

  // Touch gesture handling
  const touchStartXRef = useRef(null);

  const { user, setSession } = useAuth();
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
          setLogoImgFailed(false);
        }
      } catch {
        // Graceful fallback to default state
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

  // Check for pending redirect result from Google on mobile/redirect
  useEffect(() => {
    checkGoogleRedirectResult().then(async (googleUser) => {
      if (googleUser && googleUser.idToken) {
        setGoogleLoading(true);
        try {
          const res = await apiClient.post('/auth/google', {
            idToken: googleUser.idToken,
            email: googleUser.email,
            name: googleUser.name,
            role: activePortal.roleKey,
          });

          if (res.success && res.data) {
            const { user: loggedInUser, accessToken } = res.data;
            setSession(loggedInUser, accessToken);
            redirectToDashboard(loggedInUser.role);
          } else {
            setError(res.message || 'Google authentication failed.');
          }
        } catch (err) {
          setError(err.message || 'Google login failed.');
        } finally {
          setGoogleLoading(false);
        }
      }
    });
  }, []);

  // Keyboard navigation (ArrowLeft & ArrowRight)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex]);

  // Synchronize credentials on portal change
  useEffect(() => {
    setEmail(activePortal.quickEmail || '');
    setPassword(activePortal.quickPass || '');
    setError('');
  }, [currentIndex]);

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

  // 3D Carousel Navigation Handlers
  const handleNext = () => {
    setHasInteracted(true);
    setRotationDirection('next');
    setCurrentIndex((prev) => (prev + 1) % PORTALS.length);
  };

  const handlePrev = () => {
    setHasInteracted(true);
    setRotationDirection('prev');
    setCurrentIndex((prev) => (prev - 1 + PORTALS.length) % PORTALS.length);
  };

  const selectPortalByIndex = (idx) => {
    if (idx === currentIndex) {
      setRoleModalOpen(false);
      return;
    }
    setHasInteracted(true);
    setRotationDirection(idx > currentIndex ? 'next' : 'prev');
    setCurrentIndex(idx);
    setRoleModalOpen(false);
  };

  // Mobile Touch Swipe Handling
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diffX = touchStartXRef.current - touchEndX;

    if (Math.abs(diffX) > 45) {
      if (diffX > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
    touchStartXRef.current = null;
  };

  // Form Submit Handler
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
        role: activePortal.key === 'welcome' ? 'any' : activePortal.roleKey,
      });

      if (response.success && response.data) {
        if (response.data.requireMfa) {
          setMfaToken(response.data.mfaToken);
          setMaskedEmail(response.data.maskedEmail || email);
          setMfaCode('');
          setMfaError('');
          setMfaModalOpen(true);
          setLoading(false);
          return;
        }

        if (response.data.mustResetPassword) {
          navigate(`/reset-password?force=true&token=${response.data.resetToken}`);
          return;
        }

        const { user: loggedInUser, accessToken } = response.data;
        setSession(loggedInUser, accessToken);
        redirectToDashboard(loggedInUser.role);
      } else {
        setError(response.message || 'Invalid credentials or unauthorized access for this portal.');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Google Login Handler (Real Functional Firebase + Backend Verified OAuth)
  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);

    try {
      const googleUser = await signInWithGoogleAuth();
      if (!googleUser) {
        return;
      }

      const response = await apiClient.post('/auth/google', {
        idToken: googleUser.idToken,
        email: googleUser.email,
        name: googleUser.name,
        role: activePortal.roleKey,
      });

      if (response.success && response.data) {
        const { user: loggedInUser, accessToken } = response.data;
        setSession(loggedInUser, accessToken);
        redirectToDashboard(loggedInUser.role);
      } else {
        setError(response.message || 'Google authentication failed.');
      }
    } catch (err) {
      setError(err.message || 'Google sign-in could not be completed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  // MFA Verification Submit
  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setMfaError('');

    const cleanCode = mfaCode.trim();
    if (!cleanCode || cleanCode.length < 6) {
      setMfaError('Please enter your 6-digit OTP, Authenticator TOTP code, or single-use recovery code.');
      return;
    }

    setMfaLoading(true);
    try {
      const response = await apiClient.post('/auth/verify-mfa', {
        mfaToken,
        otp: cleanCode,
      });

      if (response.success && response.data) {
        const { user: loggedInUser, accessToken } = response.data;
        setSession(loggedInUser, accessToken);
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

  // Neighbors in rotation for 3D flanking panels
  const leftFlankIndex = (currentIndex - 1 + PORTALS.length) % PORTALS.length;
  const rightFlankIndex = (currentIndex + 1) % PORTALS.length;
  const leftFlankPortal = PORTALS[leftFlankIndex];
  const rightFlankPortal = PORTALS[rightFlankIndex];

  const LeftFlankIcon = leftFlankPortal.icon;
  const RightFlankIcon = rightFlankPortal.icon;
  const RoleActiveIcon = activePortal.icon;

  // Split college name cleanly for two-tiered header typography
  const collegeWords = (portalSettings.college_name || 'Apex Intermediate & Degree College').trim().split(/\s+/);
  const splitPoint = Math.max(1, Math.ceil(collegeWords.length / 2));
  const collegePrimaryName = collegeWords.slice(0, splitPoint).join(' ');
  const collegeSecondaryName = collegeWords.slice(splitPoint).join(' ');

  const renderEmblem = (sizeClass) => {
    if (portalSettings.logo_url && !logoImgFailed) {
      return (
        <img
          src={portalSettings.logo_url}
          alt={portalSettings.college_name}
          onError={() => setLogoImgFailed(true)}
          className={`${sizeClass} object-contain rounded-full`}
        />
      );
    }
    return <GoldCollegeSeal className={sizeClass} />;
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative min-h-screen w-full overflow-x-hidden bg-gradient-to-b ${activeTheme.primaryBg} text-slate-100 flex flex-col justify-between antialiased transition-colors duration-700 ease-out`}
    >
      {/* =========================================================================
          1. FULL-SCREEN CINEMATIC CAMPUS BACKDROP & DYNAMIC ATMOSPHERIC LIGHTING
          ========================================================================= */}
      <div className="fixed inset-0 z-0 pointer-events-none transition-all duration-700">
        <img
          src={portalSettings.campus_background_url}
          alt="Majestic College Campus"
          className="w-full h-full object-cover object-center filter brightness-[0.28] contrast-[1.25] saturate-[0.85]"
        />

        {/* Dynamic atmospheric radial spotlight reacting to active portal color */}
        <div
          className="absolute inset-0 transition-all duration-700 ease-out"
          style={{
            background: `radial-gradient(circle at 50% 38%, ${activeTheme.spotlight} 0%, transparent 68%)`,
          }}
        />

        {/* Atmospheric vignette & horizon gradients */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-[#020617]/90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#020617]/90 via-transparent to-[#020617]/90" />

        {/* Wet plaza floor reflection */}
        <div className="absolute bottom-0 inset-x-0 h-2/5 bg-gradient-to-t from-[#020617] via-black/60 to-transparent" />
      </div>

      {/* =========================================================================
          2. TOP HEADER BAR (Overflow-safe across 320px–1920px)
          ========================================================================= */}
      <header className="relative z-30 w-full px-3.5 sm:px-8 lg:px-12 py-3.5 sm:py-5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Top Left: Golden Laurel Seal & Two-Tiered College Name */}
        <div
          className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 cursor-pointer group"
          onClick={() => selectPortalByIndex(0)}
          title="Return to Welcome Portal"
        >
          <div className="relative flex-shrink-0 drop-shadow-[0_0_12px_rgba(245,158,11,0.45)]">
            {renderEmblem('w-10 h-10 sm:w-13 sm:h-13')}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-serif tracking-[0.12em] sm:tracking-[0.2em] uppercase font-bold text-xs sm:text-base lg:text-lg text-white drop-shadow-sm leading-tight truncate">
              {collegePrimaryName || 'APEX'}
            </span>
            {collegeSecondaryName && (
              <span className="font-serif tracking-[0.1em] sm:tracking-[0.16em] uppercase font-semibold text-2xs sm:text-xs lg:text-sm text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 drop-shadow-sm leading-tight truncate">
                {collegeSecondaryName}
              </span>
            )}
          </div>
        </div>

        {/* Top Right: Status, Live Clock & Quick Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm font-medium text-slate-300 flex-shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-900/75 border border-slate-700/60 backdrop-blur-md shadow-sm">
            <Lock className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
            <span className="hidden md:inline text-slate-200 whitespace-nowrap">Secure College Portal</span>
          </div>
          <span className="text-slate-600 hidden lg:inline">|</span>
          <div className="hidden lg:flex items-center gap-1.5 text-slate-300 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{liveTime || 'Tue, Dec 1, 2026'}</span>
          </div>

          <button
            type="button"
            onClick={() => setDemoDrawerOpen(!demoDrawerOpen)}
            className="px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 transition-all text-2xs uppercase tracking-wider font-bold flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3 text-amber-400 flex-shrink-0" />
            <span className="hidden sm:inline">Quick Test Accounts</span>
            <span className="sm:hidden">Test</span>
          </button>
        </div>
      </header>

      {/* =========================================================================
          3. 3D ROTATING PORTAL CAROUSEL (Center Spotlight Stage)
          ========================================================================= */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-3.5 sm:px-6 my-auto py-3 sm:py-4">
        {/* Dynamic Glowing Floor Pedestal Ring tilted in genuine 3D */}
        <div
          aria-hidden="true"
          className={`hidden md:block absolute -bottom-10 w-[720px] xl:w-[980px] h-[220px] pointer-events-none rounded-[100%] border-2 transition-all duration-700 ease-out opacity-80 ${activeTheme.ringBorder}`}
          style={{ transform: 'perspective(900px) rotateX(70deg)' }}
        />

        {/* Mobile & Small Tablet Quick Role Rotation Strip (Non-overlapping!) */}
        <div className="flex md:hidden items-center justify-between w-full max-w-[430px] mb-3 px-2 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/70 backdrop-blur-xl">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Portal"
            className="w-8 h-8 rounded-full bg-slate-800/90 border border-slate-700 text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-center px-2">
            <span className="text-3xs uppercase tracking-widest text-slate-400 block">
              Swipe or tap arrows
            </span>
            <span className={`text-xs font-bold ${activeTheme.accentText}`}>
              {activePortal.roleName} Portal ({currentIndex + 1}/{PORTALS.length})
            </span>
          </div>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Portal"
            className="w-8 h-8 rounded-full bg-slate-800/90 border border-slate-700 text-slate-200 flex items-center justify-center active:scale-95"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 3D Perspective Stage Container */}
        <div className="relative w-full max-w-7xl flex items-center justify-center [perspective:1800px]">
          {/* Desktop / Tablet Left Navigation Circular Arrow */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Portal (Arrow Left)"
            className={`hidden md:flex absolute left-1 lg:left-3 xl:left-6 z-40 w-11 h-11 xl:w-13 xl:h-13 rounded-full bg-slate-900/85 border border-slate-700/80 text-white items-center justify-center backdrop-blur-xl shadow-[0_0_20px_rgba(0,0,0,0.7)] hover:scale-105 active:scale-95 transition-all ${activeTheme.arrowHover}`}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          {/* Desktop / Tablet Right Navigation Circular Arrow */}
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Portal (Arrow Right)"
            className={`hidden md:flex absolute right-1 lg:right-3 xl:right-6 z-40 w-11 h-11 xl:w-13 xl:h-13 rounded-full bg-slate-900/85 border border-slate-700/80 text-white items-center justify-center backdrop-blur-xl shadow-[0_0_20px_rgba(0,0,0,0.7)] hover:scale-105 active:scale-95 transition-all ${activeTheme.arrowHover}`}
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* 3D Rotating Stage Wrap */}
          <div className="relative flex items-center justify-center w-full transition-all duration-700 ease-out [transform-style:preserve-3d]">
            {/* -------------------------------------------------------------
                LEFT FLANKING 3D PANEL (Perspective depth preview)
                ------------------------------------------------------------- */}
            <div
              onClick={handlePrev}
              className="hidden xl:flex flex-col justify-between absolute left-2 2xl:left-6 w-[220px] 2xl:w-[250px] h-[490px] rounded-3xl overflow-hidden cursor-pointer select-none border border-slate-700/70 bg-gradient-to-b from-slate-900/90 to-slate-950/95 backdrop-blur-md shadow-[0_0_35px_rgba(0,0,0,0.55)] opacity-60 hover:opacity-90 transition-all duration-700 ease-out z-10"
              style={{
                transform: 'perspective(1200px) rotateY(28deg) translateZ(-90px) scale(0.90)',
              }}
            >
              <div className="px-5 pt-6 pb-4 text-center flex flex-col items-center">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 mb-3">
                  <LeftFlankIcon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-serif font-bold text-white tracking-wide leading-snug">
                  {leftFlankPortal.flankTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-light leading-snug">
                  {leftFlankPortal.flankSubtitle}
                </p>
                <span className={`mt-3 text-3xs font-semibold uppercase tracking-widest ${activeTheme.accentText}`}>
                  ← Click to Rotate
                </span>
              </div>
              <div className="relative h-40 w-full overflow-hidden mt-auto">
                <img
                  src={leftFlankPortal.flankImage}
                  alt={leftFlankPortal.flankTitle}
                  className="w-full h-full object-cover filter brightness-[0.5] contrast-[1.2]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-transparent" />
              </div>
            </div>

            {/* -------------------------------------------------------------
                THE TWIN FOREGROUND CARDS (Active Center Stage)
                ------------------------------------------------------------- */}
            <div className="flex flex-col md:flex-row items-center justify-center gap-4 lg:gap-6 z-20 w-full max-w-[430px] md:max-w-[740px] lg:max-w-[840px] xl:max-w-[880px] mx-auto px-1">
              {/* CARD 1: LEFT MAIN CARD — College Welcome & Identity Card */}
              <div
                className={`relative w-full md:w-[350px] lg:w-[400px] xl:w-[430px] h-auto md:h-[540px] lg:h-[570px] rounded-[28px] sm:rounded-[32px] overflow-hidden flex flex-col justify-between border ${activeTheme.cardBorder} ${activeTheme.cardBg} backdrop-blur-2xl transition-all duration-700 ease-out shadow-2xl`}
              >
                {/* Top-left Golden Ribbon Flourish */}
                <div className="absolute top-0 left-0 w-24 h-24 sm:w-28 sm:h-28 pointer-events-none">
                  <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
                    <path d="M0 0C40 0 80 40 80 100" stroke="url(#topGoldArc)" strokeWidth="5" strokeLinecap="round" />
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
                <div className="relative z-10 pt-5 sm:pt-7 px-5 sm:px-7 text-center flex flex-col items-center">
                  <div className="drop-shadow-[0_0_15px_rgba(245,158,11,0.5)] mb-2">
                    {renderEmblem('w-12 h-12 sm:w-16 sm:h-16 lg:w-18 lg:h-18')}
                  </div>

                  <h2 className="font-serif font-bold text-white text-sm sm:text-base lg:text-lg tracking-[0.12em] uppercase leading-tight drop-shadow-sm">
                    {portalSettings.college_name}
                  </h2>

                  <p className="font-serif italic text-2xs sm:text-xs text-amber-200/90 tracking-widest mt-1">
                    {portalSettings.tagline}
                  </p>

                  <div className="mt-3 sm:mt-5">
                    <span className="font-serif text-white text-lg sm:text-2xl lg:text-3xl font-medium tracking-wide block leading-snug">
                      {portalSettings.welcome_heading}
                    </span>
                    <span className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 drop-shadow-[0_2px_16px_rgba(245,158,11,0.65)] block mt-0.5">
                      {portalSettings.welcome_subheading}
                    </span>
                  </div>

                  <p className="hidden sm:block text-xs lg:text-sm text-slate-300 font-light mt-2.5 max-w-xs leading-relaxed">
                    {portalSettings.welcome_description}
                  </p>
                </div>

                {/* Card Bottom Section: Campus Facade with Plaza Reflection */}
                <div className="relative h-24 sm:h-40 lg:h-52 w-full overflow-hidden mt-4 sm:mt-auto">
                  <img
                    src={portalSettings.welcome_card_image_url}
                    alt="Campus Building Facade"
                    className="w-full h-full object-cover object-bottom filter brightness-[0.75] contrast-[1.15]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute top-0 inset-x-0 h-10 sm:h-14 bg-gradient-to-b from-[#091a3d]/80 to-transparent" />
                </div>
              </div>

              {/* CARD 2: RIGHT MAIN CARD — Genuine 3D Animated Active Portal Login Card */}
              <div
                key={activePortal.key}
                className={`relative w-full md:w-[350px] lg:w-[400px] xl:w-[430px] h-auto min-h-[480px] md:h-[540px] lg:h-[570px] rounded-[28px] sm:rounded-[32px] overflow-hidden flex flex-col justify-between border ${activeTheme.cardBorder} bg-slate-950/90 backdrop-blur-2xl transition-colors duration-700 ease-out p-5 sm:p-7 lg:p-8 shadow-2xl ${
                  hasInteracted
                    ? rotationDirection === 'next'
                      ? 'portal-3d-enter-next'
                      : 'portal-3d-enter-prev'
                    : ''
                }`}
              >
                {/* Top Section: Circular Glowing Emblem Badge & Dynamic Title */}
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`relative mb-2.5 p-1 rounded-full bg-gradient-to-b ${activeTheme.badgeGrad} shadow-[0_0_22px_rgba(255,255,255,0.28)] transition-all duration-700`}
                  >
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#071333] border border-white/20 flex items-center justify-center text-white">
                      <RoleActiveIcon className={`w-6 h-6 sm:w-7 sm:h-7 ${activeTheme.badgeText}`} />
                    </div>
                  </div>

                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-white tracking-wide">
                    {activePortal.title}
                  </h3>
                  <p className="text-xs text-slate-300 font-light mt-1">
                    Enter your <span className={`${activeTheme.accentText} font-medium`}>details</span> to continue
                  </p>
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="my-2 p-2.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <span className="line-clamp-2">{error}</span>
                  </div>
                )}

                {/* Form Inputs */}
                <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5 my-3 sm:my-auto">
                  {/* Identifier input */}
                  <div
                    className={`relative flex items-center rounded-full bg-slate-900/85 border border-slate-700/80 ${activeTheme.inputFocus} px-4 py-3 transition-all`}
                  >
                    <User className="w-4 h-4 text-slate-400 flex-shrink-0 mr-3" />
                    <input
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={activePortal.identifierLabel}
                      autoComplete="username"
                      className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none font-sans"
                    />
                  </div>

                  {/* Password input */}
                  <div
                    className={`relative flex items-center rounded-full bg-slate-900/85 border border-slate-700/80 ${activeTheme.inputFocus} px-4 py-3 transition-all`}
                  >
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
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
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

                  {/* Role-Themed Luminous Login Button */}
                  <button
                    type="submit"
                    disabled={loading || googleLoading}
                    className={`w-full rounded-full py-3 sm:py-3.5 px-6 font-bold ${activeTheme.buttonGrad} active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed mt-1`}
                  >
                    {loading ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <ArrowRight className="w-5 h-5" />
                        <span>Login</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Sole Social Login Option: Official Google Sign-In (Microsoft completely removed) */}
                {activePortal.googleAllowed && (
                  <div className="pt-1 text-center">
                    <div className="flex items-center gap-3 my-2">
                      <div className="border-t border-slate-800 flex-1" />
                      <span className="text-2xs text-slate-400 uppercase tracking-widest font-semibold whitespace-nowrap flex-shrink-0">
                        Or continue with
                      </span>
                      <div className="border-t border-slate-800 flex-1" />
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={googleLoading || loading}
                      className={`w-full py-2.5 px-4 rounded-full bg-slate-900/90 border ${activeTheme.googleBorder} text-xs font-semibold text-slate-200 hover:text-white transition-all flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.99] disabled:opacity-50`}
                      title="Sign in with your Google Account"
                    >
                      {googleLoading ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                      ) : (
                        <GoogleLogo className="w-4 h-4 flex-shrink-0" />
                      )}
                      <span>Continue with Google</span>
                    </button>
                  </div>
                )}

                {/* Explore All Portals Link */}
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(true)}
                  className="text-xs text-slate-400 hover:text-cyan-300 font-medium transition-colors flex items-center justify-center gap-1.5 mx-auto mt-2.5"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Explore All 7 College Portals</span>
                </button>
              </div>
            </div>

            {/* -------------------------------------------------------------
                RIGHT FLANKING 3D PANEL (Perspective depth preview)
                ------------------------------------------------------------- */}
            <div
              onClick={handleNext}
              className="hidden xl:flex flex-col justify-between absolute right-2 2xl:right-6 w-[220px] 2xl:w-[250px] h-[490px] rounded-3xl overflow-hidden cursor-pointer select-none border border-slate-700/70 bg-gradient-to-b from-slate-900/90 to-slate-950/95 backdrop-blur-md shadow-[0_0_35px_rgba(0,0,0,0.55)] opacity-60 hover:opacity-90 transition-all duration-700 ease-out z-10"
              style={{
                transform: 'perspective(1200px) rotateY(-28deg) translateZ(-90px) scale(0.90)',
              }}
            >
              <div className="px-5 pt-6 pb-4 text-center flex flex-col items-center">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 mb-3">
                  <RightFlankIcon className="w-7 h-7" />
                </div>
                <h3 className="text-base font-serif font-bold text-white tracking-wide leading-snug">
                  {rightFlankPortal.flankTitle}
                </h3>
                <p className="text-xs text-slate-400 mt-1 font-light leading-snug">
                  {rightFlankPortal.flankSubtitle}
                </p>
                <span className={`mt-3 text-3xs font-semibold uppercase tracking-widest ${activeTheme.accentText}`}>
                  Click to Rotate →
                </span>
              </div>
              <div className="relative h-40 w-full overflow-hidden mt-auto">
                <img
                  src={rightFlankPortal.flankImage}
                  alt={rightFlankPortal.flankTitle}
                  className="w-full h-full object-cover filter brightness-[0.5] contrast-[1.2]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-transparent to-transparent" />
              </div>
            </div>
          </div>
        </div>

        {/* Carousel Pagination Dots on Pedestal Ring */}
        <div className="relative z-30 flex flex-wrap items-center justify-center gap-2.5 mt-5">
          {PORTALS.map((portal, idx) => {
            const isActive = idx === currentIndex;
            return (
              <button
                type="button"
                key={portal.key}
                onClick={() => selectPortalByIndex(idx)}
                aria-label={`Rotate to ${portal.roleName} portal`}
                className={`transition-all duration-500 rounded-full ${
                  isActive
                    ? `w-3.5 h-3.5 ${activeTheme.dotActive}`
                    : 'w-2.5 h-2.5 bg-slate-600 hover:bg-slate-400 hover:scale-110'
                }`}
                title={portal.title}
              />
            );
          })}
        </div>
      </main>

      {/* =========================================================================
          4. BOTTOM FOOTER BAR
          ========================================================================= */}
      <footer className="relative z-30 px-4 sm:px-12 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 border-t border-slate-800/60 bg-[#020617]/85 backdrop-blur-md">
        {/* Left: Graduation Cap + College Name & Tagline */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
          <GraduationCap className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span className="font-medium text-slate-300">
            {portalSettings.college_name}
          </span>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className="text-slate-400 hidden sm:inline">
            {portalSettings.footer_text}
          </span>
        </div>

        {/* Right: Social Media Channels (Facebook, YouTube, Instagram, LinkedIn, X) */}
        <div className="flex items-center gap-4 text-slate-400">
          {portalSettings.social_links?.facebook && (
            <a href={portalSettings.social_links.facebook} target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors" aria-label="Facebook">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.youtube && (
            <a href={portalSettings.social_links.youtube} target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors" aria-label="YouTube">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.instagram && (
            <a href={portalSettings.social_links.instagram} target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors" aria-label="Instagram">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.linkedin && (
            <a href={portalSettings.social_links.linkedin} target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors" aria-label="LinkedIn">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
            </a>
          )}
          {portalSettings.social_links?.x && (
            <a href={portalSettings.social_links.x} target="_blank" rel="noreferrer" className="hover:text-amber-400 transition-colors" aria-label="X">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          )}
        </div>
      </footer>

      {/* =========================================================================
          5. ROLE SELECTION MODAL ("Explore All 7 College Portals")
          ========================================================================= */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl rounded-3xl bg-[#091533] border border-blue-400/50 shadow-[0_0_50px_rgba(59,130,246,0.5)] p-6 sm:p-8">
            <button
              type="button"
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PORTALS.map((portal, idx) => {
                const Icon = portal.icon;
                const isSelected = idx === currentIndex;
                const theme = PORTAL_THEMES[portal.key] || PORTAL_THEMES.welcome;
                return (
                  <button
                    type="button"
                    key={portal.key}
                    onClick={() => selectPortalByIndex(idx)}
                    className={`flex flex-col items-center p-3.5 rounded-2xl border text-center transition-all ${
                      isSelected
                        ? `bg-slate-800/90 ${theme.cardBorder} scale-102`
                        : 'bg-slate-900/60 border-slate-700/70 hover:border-blue-400/60 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="p-2.5 rounded-full bg-slate-800/90 border border-slate-700 text-white mb-2">
                      <Icon className={`w-5 h-5 ${theme.accentText}`} />
                    </div>
                    <span className="text-xs font-semibold text-white">{portal.roleName}</span>
                    <span className="text-3xs text-slate-400 mt-0.5 line-clamp-1">{portal.flankTitle}</span>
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
        <div className="fixed top-20 right-4 sm:right-8 z-50 w-[calc(100vw-2rem)] max-w-[320px] rounded-2xl bg-[#091533]/95 border border-amber-400/50 shadow-[0_0_35px_rgba(245,158,11,0.4)] backdrop-blur-xl p-5 text-xs animate-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-700">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Quick Test Accounts</span>
            </div>
            <button
              type="button"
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
            {PORTALS.filter((p) => p.key !== 'welcome').map((portal) => {
              const pIdx = PORTALS.findIndex((x) => x.key === portal.key);
              return (
                <button
                  type="button"
                  key={portal.key}
                  onClick={() => {
                    selectPortalByIndex(pIdx);
                    setEmail(portal.quickEmail);
                    setPassword(portal.quickPass);
                    setDemoDrawerOpen(false);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-slate-900/80 hover:bg-blue-900/40 border border-slate-700/60 hover:border-amber-400/60 transition-all flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <span>{portal.roleName}</span>
                      {portal.mfaRequired && (
                        <span className="text-3xs px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                          MFA
                        </span>
                      )}
                    </div>
                    <div className="text-3xs text-slate-400 font-mono mt-0.5">{portal.quickEmail}</div>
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
              type="button"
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
              <p className="text-[11px] text-slate-400 mt-1.5">
                Enter the 6-digit email OTP, Authenticator TOTP code, or a single-use backup recovery code.
              </p>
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
                  OTP / TOTP / Recovery Code
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase())}
                  placeholder="••••••"
                  className="w-full text-center tracking-[0.35em] font-mono text-2xl font-bold py-3 rounded-2xl bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 text-white outline-none"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={mfaLoading || mfaCode.trim().length < 6}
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
