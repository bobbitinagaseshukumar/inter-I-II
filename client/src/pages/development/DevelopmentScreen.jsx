import React from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Server,
  Database,
  Cpu,
  Layers,
  RefreshCw,
  GitBranch,
  Terminal,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  Activity,
  HardDrive,
  Layout,
  Command,
  Smartphone,
  Calendar,
  Sparkles,
  UserCheck,
  Award,
  FileCheck2,
  CreditCard,
  Users,
  BookMarked,
} from 'lucide-react';
import { useHealthCheck } from '../../hooks/useHealthCheck';
import { useResponsive } from '../../hooks/useResponsive';
import appConfig from '../../config/appConfig';
import { ROUTES } from '../../routes/routePaths';
import { Button } from '../../components/common/Button/Button';
import { StatusBadge } from '../../components/common/StatusBadge/StatusBadge';
import { ErrorMessage } from '../../components/common/ErrorMessage/ErrorMessage';

export const DevelopmentScreen = () => {
  const { status, isOnline, isOffline, isChecking, healthData, error, lastChecked, refresh } =
    useHealthCheck(true);
  const { isMobile } = useResponsive();

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Stage Status Hero Banner */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400 bg-indigo-950/70 border border-indigo-800 px-3 py-1 rounded-full">
                <Layers className="w-3.5 h-3.5" />
                <span>{appConfig.currentStage}</span>
              </span>
              <StatusBadge status={status} label={isOnline ? 'System Healthy' : isChecking ? 'Verifying Gateway' : 'Backend Offline'} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
              {appConfig.stageName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Frontend configuration, centralized routing architecture, normalized API client, error boundary system, and responsive UI components established.
            </p>
          </div>

          <div className="flex-shrink-0 bg-slate-900/90 border border-slate-700/80 rounded-xl p-4 min-w-[260px] w-full lg:w-auto">
            <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-1">
              <span>Roadmap Progression</span>
              <span className="text-indigo-400">Stage 01 / Part 02</span>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden my-2">
              <div className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full w-[10%]" />
            </div>
            <p className="text-[11px] text-slate-400">
              Next Step: <span className="text-white font-medium">Part 03 (Database Setup & Supabase Verification)</span>
            </p>
          </div>
        </div>
      </div>

      {/* Backend Offline Warning Banner if offline */}
      {isOffline && (
        <ErrorMessage
          compact
          title="Backend API Service is Currently Offline"
          message={`Cannot reach Express backend at ${appConfig.apiUrl}. Ensure 'npm run dev:server' is running.`}
          onRetry={refresh}
        />
      )}

      {/* Service Health Architecture Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Frontend Layer */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>Frontend Layer</span>
            </span>
            <StatusBadge status="online" label="Active" />
          </div>
          <div>
            <p className="text-lg font-bold text-white">React.js 18 + Vite 6</p>
            <p className="text-xs text-slate-400 mt-0.5">Port 5173 • SPA Client</p>
          </div>
          <div className="pt-3 border-t border-slate-700/60 text-xs text-slate-400 space-y-1.5">
            <div className="flex justify-between">
              <span>Router:</span>
              <span className="text-slate-200 font-medium">React Router v6</span>
            </div>
            <div className="flex justify-between">
              <span>Error Boundary:</span>
              <span className="text-emerald-400 font-medium">Active (Isolating)</span>
            </div>
            <div className="flex justify-between">
              <span>Viewport:</span>
              <span className="text-slate-200 font-medium font-mono text-[11px]">
                {isMobile ? 'Mobile (<640px)' : 'Desktop / Tablet'}
              </span>
            </div>
          </div>
        </div>

        {/* Backend Layer */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Server className="w-4 h-4 text-indigo-400" />
              <span>Backend API Gateway</span>
            </span>
            <StatusBadge
              status={status}
              label={isOnline ? 'Online' : isChecking ? 'Checking' : 'Offline'}
            />
          </div>
          <div>
            <p className="text-lg font-bold text-white">Express.js REST v1</p>
            <p className="text-xs text-slate-400 mt-0.5 font-mono text-[11px]">
              {appConfig.apiUrl}/health
            </p>
          </div>
          <div className="pt-3 border-t border-slate-700/60 text-xs text-slate-400 space-y-1.5">
            <div className="flex justify-between">
              <span>Service Status:</span>
              <span className={`font-medium ${isOnline ? 'text-emerald-400' : 'text-rose-400'}`}>
                {healthData?.status ? `healthy (${healthData.service})` : isChecking ? 'Verifying...' : 'Disconnected'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Uptime:</span>
              <span className="text-slate-200 font-medium">
                {healthData?.uptimeSeconds !== undefined ? `${healthData.uptimeSeconds}s` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Last Checked:</span>
              <span className="text-slate-200 font-medium font-mono text-[11px]">
                {lastChecked || 'Pending'}
              </span>
            </div>
          </div>
        </div>

        {/* Database Layer */}
        <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Database className="w-4 h-4 text-amber-400" />
              <span>Database Layer</span>
            </span>
            <StatusBadge
              status={healthData?.database?.connected ? 'online' : 'pending'}
              label={healthData?.database?.connected ? 'Connected' : 'Standalone'}
            />
          </div>
          <div>
            <p className="text-lg font-bold text-white">Supabase PostgreSQL</p>
            <p className="text-xs text-slate-400 mt-0.5">50 Relational Tables Ready</p>
          </div>
          <div className="pt-3 border-t border-slate-700/60 text-xs text-slate-400 space-y-1.5">
            <div className="flex justify-between">
              <span>Connection Pool:</span>
              <span className="text-slate-200 font-medium">
                {healthData?.database?.connected ? 'Pool Active' : 'Standalone Dev Mode'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Memory Usage:</span>
              <span className="text-slate-200 font-medium">
                {healthData?.memory?.rssMb ? `${healthData.memory.rssMb} MB RSS` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Migration Script:</span>
              <span className="text-indigo-400 font-mono text-[10px]">001_initial_schema.sql</span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Actions & Developer Quick Reference */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Quick Route Verification */}
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            <span>Route & View Navigation Verification</span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Test lazy loading, route boundaries, and authentication layout:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              icon={RefreshCw}
              loading={isChecking}
              onClick={refresh}
            >
              Refresh Health Status
            </Button>
            <Link to={ROUTES.LOGIN}>
              <Button size="sm" variant="primary" icon={LogIn}>
                Test Auth Route (/login)
              </Button>
            </Link>
            <Link to={ROUTES.DESIGN_SYSTEM}>
              <Button size="sm" variant="primary" icon={Layers}>
                Design System Preview
              </Button>
            </Link>
            <Link to={ROUTES.LAYOUT_PREVIEW}>
              <Button size="sm" variant="primary" icon={Layout}>
                Layout Shells Preview
              </Button>
            </Link>
            <Link to={ROUTES.COMPONENT_LAB}>
              <Button size="sm" variant="success" icon={Layers}>
                Component Library Lab
              </Button>
            </Link>
            <Link to={ROUTES.ANALYTICS_LAB}>
              <Button size="sm" variant="primary" icon={Activity}>
                Analytics & Charts Lab
              </Button>
            </Link>
            <Link to={ROUTES.SEARCH_NAV_LAB}>
              <Button size="sm" variant="secondary" icon={Command}>
                Search & Command Shell
              </Button>
            </Link>
            <Link to={ROUTES.RESPONSIVE_LAB}>
              <Button size="sm" variant="success" icon={Smartphone}>
                Responsive Cross-Device Lab
              </Button>
            </Link>
            <Link to={ROUTES.MOTION_LAB}>
              <Button size="sm" variant="primary" icon={Sparkles}>
                Motion & Visual Polish Lab
              </Button>
            </Link>
            <Link to={ROUTES.TIMETABLE}>
              <Button size="sm" variant="success" icon={Calendar}>
                Timetable Management Module
              </Button>
            </Link>
            <Link to={ROUTES.ATTENDANCE}>
              <Button size="sm" variant="success" icon={UserCheck}>
                Student Attendance Module
              </Button>
            </Link>
            <Link to={ROUTES.MARKS}>
              <Button size="sm" variant="success" icon={Award}>
                Marks & Performance Module
              </Button>
            </Link>
            <Link to={ROUTES.EXAMINATIONS}>
              <Button size="sm" variant="success" icon={FileCheck2}>
                Examination Operations Module
              </Button>
            </Link>
            <Link to={ROUTES.FEES}>
              <Button size="sm" variant="success" icon={CreditCard}>
                College Fee Management Module
              </Button>
            </Link>
            <Link to={ROUTES.ADMISSIONS}>
              <Button size="sm" variant="success" icon={GraduationCap}>
                Online Admission & Enrollment Module
              </Button>
            </Link>
            <Link to={ROUTES.STUDENTS}>
              <Button size="sm" variant="success" icon={Users}>
                Student, Parent & Information System
              </Button>
            </Link>
            <Link to={ROUTES.ACADEMICS}>
              <Button size="sm" variant="success" icon={Layers}>
                Academic Structure & Allocations Module
              </Button>
            </Link>
            <Link to={ROUTES.LIBRARY}>
              <Button size="sm" variant="success" icon={BookMarked}>
                College Library & E-Resource Module
              </Button>
            </Link>
            <Link to="/unknown-route-test-404">
              <Button size="sm" variant="secondary">
                Test 404 Route
              </Button>
            </Link>
          </div>
        </div>

        {/* Development Commands Reference */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-indigo-400" />
            <span>Monorepo Development Commands</span>
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2 bg-slate-900 rounded border border-slate-800">
              <p className="text-indigo-400">npm run dev</p>
              <p className="text-[10px] text-slate-400 font-sans">Run client & server</p>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-800">
              <p className="text-emerald-400">npm run dev:client</p>
              <p className="text-[10px] text-slate-400 font-sans">Run client (5173)</p>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-800">
              <p className="text-amber-400">npm run dev:server</p>
              <p className="text-[10px] text-slate-400 font-sans">Run server (5000)</p>
            </div>
            <div className="p-2 bg-slate-900 rounded border border-slate-800">
              <p className="text-purple-400">npm run build</p>
              <p className="text-[10px] text-slate-400 font-sans">Compile client bundle</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DevelopmentScreen;
