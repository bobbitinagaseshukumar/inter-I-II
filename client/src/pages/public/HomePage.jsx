import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../../api/client';
import {
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  Server,
  Database,
  CheckCircle2,
  Users,
  Award,
  BookOpen,
  Calendar,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

export const HomePage = () => {
  const [health, setHealth] = useState(null);
  const [branches, setBranches] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchSystemData = async () => {
    setLoading(true);
    try {
      const [healthRes, branchRes, settingsRes] = await Promise.all([
        apiClient.get('/health'),
        apiClient.get('/branches'),
        apiClient.get('/settings/public'),
      ]);
      setHealth(healthRes.data);
      setBranches(branchRes.data || []);
      setSettings(settingsRes.data);
    } catch (err) {
      console.error('Error fetching initial system data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSystemData();
  }, []);

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 text-white pt-20 pb-28 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#818cf8_1px,transparent_1px)] [background-size:16px_16px]"></div>
        <div className="relative max-w-7xl mx-auto text-center space-y-8">
          {/* Health Status Pill */}
          <div className="inline-flex items-center space-x-2 bg-slate-800/80 border border-slate-700/80 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-medium text-slate-300">
            <span
              className={`w-2 h-2 rounded-full ${
                health?.status === 'healthy' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span>
              API Gateway: {health ? `${health.service} (v${health.version})` : 'Connecting to Render Backend...'}
            </span>
            <button
              onClick={fetchSystemData}
              title="Ping Backend Health API"
              className="ml-2 hover:text-white"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight max-w-4xl mx-auto leading-tight sm:leading-none">
            {settings?.collegeName || 'Elite Junior & Degree College'}
          </h1>
          <p className="text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {settings?.tagline ||
              'A unified, production-ready digital ecosystem for 1st-Year and 2nd-Year Intermediate students, parents, faculty, and administrative leadership.'}
          </p>

          {/* Quick CTA Actions */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link to="/login?role=principal">
              <Button size="lg" className="bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30 shadow-lg">
                <span>Principal & Admin Portal</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Link to="/login?role=student">
              <Button size="lg" variant="secondary" className="bg-white/10 hover:bg-white/20 text-white border-white/20">
                <span>Student Portal</span>
              </Button>
            </Link>
            <Link to="/login?role=parent">
              <Button size="lg" variant="secondary" className="bg-white/10 hover:bg-white/20 text-white border-white/20">
                <span>Parent Child Tracker</span>
              </Button>
            </Link>
            <Link to="/login?role=faculty">
              <Button size="lg" variant="secondary" className="bg-white/10 hover:bg-white/20 text-white border-white/20">
                <span>Faculty Desk</span>
              </Button>
            </Link>
          </div>

          {/* Infrastructure Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto pt-10 border-t border-slate-800 text-left">
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-slate-400 font-medium">Academic Years</p>
              <p className="text-lg font-bold text-white mt-1">1st & 2nd Year</p>
              <p className="text-[11px] text-indigo-400 mt-0.5">2026–2027 Active</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-slate-400 font-medium">Active Branches</p>
              <p className="text-lg font-bold text-white mt-1">MPC, BiPC, MA</p>
              <p className="text-[11px] text-emerald-400 mt-0.5">Configurable</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-slate-400 font-medium">Backend Service</p>
              <p className="text-lg font-bold text-white mt-1">Node/Express</p>
              <p className="text-[11px] text-indigo-400 mt-0.5">Render Host</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-slate-400 font-medium">Database Layer</p>
              <p className="text-lg font-bold text-white mt-1">PostgreSQL</p>
              <p className="text-[11px] text-emerald-400 mt-0.5">Supabase Pool</p>
            </div>
          </div>
        </div>
      </section>

      {/* Academic Streams / Branches Section */}
      <section id="branches" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge variant="primary" className="mb-2">Configurable Academic Programs</Badge>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Intermediate Branches (1st & 2nd Year)</h2>
          <p className="text-sm text-slate-600 mt-2">
            Each branch has dedicated faculty assignments, lab allotments, timetables, and automated performance tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {branches.map((b) => (
            <div
              key={b.id || b.code}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md transition-shadow relative overflow-hidden"
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-lg mb-4">
                {b.code}
              </div>
              <h3 className="text-lg font-bold text-slate-900">{b.name}</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">{b.description}</p>
              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-500">Seat Capacity:</span>
                  <span className="font-semibold text-slate-800">{b.seatCapacity || 120} Seats</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium text-slate-500">Years Offered:</span>
                  <span className="font-semibold text-slate-800">1st Year & 2nd Year</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium text-slate-500">Curriculum:</span>
                  <span className="font-semibold text-indigo-600">Board Syllabus + Labs</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Production Architecture & Security Highlights */}
      <section id="system" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 bg-slate-900 rounded-3xl p-8 sm:p-12 text-white">
        <div className="max-w-3xl mb-10">
          <Badge variant="primary" className="bg-indigo-900/60 text-indigo-300 border-indigo-700 mb-3">
            Stage 01 Architecture Verification
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Enterprise Stack & Foundation</h2>
          <p className="text-slate-400 text-sm mt-2">
            Engineered for high concurrency, strict role-based access control, relational database integrity, and automated cloud deployments.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-2">
            <Server className="w-6 h-6 text-indigo-400" />
            <h4 className="font-bold text-sm">Express REST v1</h4>
            <p className="text-xs text-slate-400">
              Deployed on Render with Helmet security headers, rate limiting, and JWT authentication.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-2">
            <Database className="w-6 h-6 text-emerald-400" />
            <h4 className="font-bold text-sm">Supabase PostgreSQL</h4>
            <p className="text-xs text-slate-400">
              45+ relational tables, foreign key constraints, connection pooling, and B-Tree indexes.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
            <h4 className="font-bold text-sm">Role-Based RBAC</h4>
            <p className="text-xs text-slate-400">
              Strict authorization layers for Principal, Faculty, Students, Parents, and Accountants.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-2">
            <Award className="w-6 h-6 text-purple-400" />
            <h4 className="font-bold text-sm">Vercel React SPA</h4>
            <p className="text-xs text-slate-400">
              Vite-powered modular frontend with responsive design tokens and lazy-loaded routes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
