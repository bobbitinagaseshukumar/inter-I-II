import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Server,
  Database,
  Cpu,
  Layers,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  GitBranch,
  Terminal,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import apiClient from '../../api/client';
import appConfig from '../../config/appConfig';

export const DevelopmentScreen = () => {
  const [backendStatus, setBackendStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const [healthData, setHealthData] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const checkBackendHealth = async () => {
    setBackendStatus('checking');
    setErrorMessage('');
    try {
      const response = await apiClient.get('/health');
      if (response && response.success) {
        setBackendStatus('online');
        setHealthData(response.data);
      } else {
        setBackendStatus('offline');
        setErrorMessage(response?.message || 'Unexpected response format');
      }
    } catch (error) {
      setBackendStatus('offline');
      setErrorMessage(error.message || 'Cannot reach Express backend server at ' + appConfig.apiUrl);
    } finally {
      setLastChecked(new Date().toLocaleTimeString());
    }
  };

  useEffect(() => {
    checkBackendHealth();
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-4 sm:p-8">
      {/* Top Header */}
      <header className="max-w-6xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <span>{appConfig.name}</span>
              <span className="text-[10px] uppercase font-semibold bg-indigo-950 text-indigo-300 border border-indigo-700 px-2 py-0.5 rounded-full">
                {appConfig.environment}
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Intermediate 1st & 2nd Year • Configurable Branches (MPC, BiPC, MA)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="flex items-center space-x-1.5 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-slate-300">
            <GitBranch className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-mono">monorepo / main</span>
          </div>
          <button
            onClick={checkBackendHealth}
            className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-3 py-1.5 rounded-lg transition-all shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${backendStatus === 'checking' ? 'animate-spin' : ''}`} />
            <span>Ping API</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto w-full my-8 space-y-8 flex-1">
        {/* Stage Status Hero Card */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 sm:p-8 backdrop-blur-sm shadow-xl">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400 bg-indigo-950/60 border border-indigo-800 px-3 py-1 rounded-full">
                <Layers className="w-3.5 h-3.5" />
                <span>{appConfig.currentStage}</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {appConfig.stageName}
              </h2>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                Core monorepo repository structure initialized. Front-end React + Vite SPA and Back-end Express REST API decoupled with complete build, documentation, and database specifications.
              </p>
            </div>

            <div className="flex-shrink-0 bg-slate-900/90 border border-slate-700 rounded-xl p-4 min-w-[240px]">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Roadmap Progress
              </p>
              <div className="flex items-baseline justify-between mt-1 mb-2">
                <span className="text-xl font-bold text-white">Stage 01</span>
                <span className="text-xs text-indigo-400 font-semibold">Part 01 Complete</span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-full w-[5%]" />
              </div>
              <p className="text-[10px] text-slate-500 mt-2">Next: Stage 01 — Part 02 (Routing & Client Refinement)</p>
            </div>
          </div>
        </div>

        {/* Live Service Health Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Frontend Card */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>Frontend Layer</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3" />
                <span>Active</span>
              </span>
            </div>
            <div>
              <p className="text-lg font-bold text-white">React.js + Vite</p>
              <p className="text-xs text-slate-400 mt-0.5">Port 5173 • Client SPA</p>
            </div>
            <div className="pt-3 border-t border-slate-700/60 text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Deployment Host:</span>
                <span className="text-slate-200 font-medium">Vercel</span>
              </div>
              <div className="flex justify-between">
                <span>Styling Engine:</span>
                <span className="text-slate-200 font-medium">Tailwind CSS</span>
              </div>
            </div>
          </div>

          {/* Backend Card */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Server className="w-4 h-4 text-indigo-400" />
                <span>Backend API Gateway</span>
              </span>
              {backendStatus === 'online' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Online</span>
                </span>
              )}
              {backendStatus === 'checking' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 bg-amber-950/50 border border-amber-800/60 px-2 py-0.5 rounded-full">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>Checking...</span>
                </span>
              )}
              {backendStatus === 'offline' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 bg-rose-950/50 border border-rose-800/60 px-2 py-0.5 rounded-full">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Offline</span>
                </span>
              )}
            </div>
            <div>
              <p className="text-lg font-bold text-white">Express REST v1</p>
              <p className="text-xs text-slate-400 mt-0.5">Port 5000 • /api/v1/health</p>
            </div>
            <div className="pt-3 border-t border-slate-700/60 text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Deployment Host:</span>
                <span className="text-slate-200 font-medium">Render</span>
              </div>
              <div className="flex justify-between">
                <span>Last Verified:</span>
                <span className="text-slate-200 font-medium">{lastChecked || 'Pending'}</span>
              </div>
              {errorMessage && (
                <p className="text-[10px] text-rose-400 pt-1 truncate" title={errorMessage}>
                  {errorMessage}
                </p>
              )}
            </div>
          </div>

          {/* Database Card */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-4 h-4 text-amber-400" />
                <span>Database Layer</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 bg-indigo-950/50 border border-indigo-800/60 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                <span>Schema Ready</span>
              </span>
            </div>
            <div>
              <p className="text-lg font-bold text-white">Supabase PostgreSQL</p>
              <p className="text-xs text-slate-400 mt-0.5">50 Relational Tables</p>
            </div>
            <div className="pt-3 border-t border-slate-700/60 text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Pool Status:</span>
                <span className="text-slate-200 font-medium">
                  {healthData?.database?.connected ? 'Pool Active' : 'Standalone Dev Mode'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Migration:</span>
                <span className="text-slate-200 font-medium font-mono text-[10px]">001_initial_schema.sql</span>
              </div>
            </div>
          </div>
        </div>

        {/* Monorepo Command Quick Reference */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Terminal className="w-4 h-4 text-indigo-400" />
              <span>Development Commands Reference</span>
            </h3>
            <span className="text-[11px] text-slate-500">Root Directory</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-2.5 bg-slate-900 rounded border border-slate-800">
              <p className="text-indigo-400 font-semibold">npm run dev</p>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">Runs client & server concurrently</p>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-800">
              <p className="text-emerald-400 font-semibold">npm run dev:client</p>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">Starts Vite frontend only (Port 5173)</p>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-800">
              <p className="text-amber-400 font-semibold">npm run dev:server</p>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">Starts Express API only (Port 5000)</p>
            </div>
            <div className="p-2.5 bg-slate-900 rounded border border-slate-800">
              <p className="text-purple-400 font-semibold">npm run build</p>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">Compiles production bundle</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto w-full pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
        <p>College Management System • Stage 01, Part 01</p>
        <p>Render (Backend) • Vercel (Frontend) • Supabase (Database)</p>
      </footer>
    </div>
  );
};

export default DevelopmentScreen;
