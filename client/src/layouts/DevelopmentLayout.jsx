import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { GraduationCap, Terminal, ExternalLink, RefreshCw } from 'lucide-react';
import { ROUTES } from '../routes/routePaths';
import appConfig from '../config/appConfig';

export const DevelopmentLayout = () => {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to={ROUTES.ROOT} className="flex items-center space-x-3 group">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30 group-hover:scale-105 transition-transform">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm text-white block leading-tight">
                {appConfig.name}
              </span>
              <span className="text-[10px] text-slate-400 font-mono block">
                {appConfig.currentStage}
              </span>
            </div>
          </Link>

          <div className="flex items-center space-x-3 text-xs">
            <div className="hidden sm:flex items-center space-x-1.5 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-slate-300 font-mono text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Vite React • Port 5173</span>
            </div>
            <a
              href={`${appConfig.apiUrl}/health`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-1 text-indigo-400 hover:text-indigo-300 bg-indigo-950/60 border border-indigo-800 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-medium"
            >
              <span>Raw API</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-6 text-xs text-slate-500 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>© {new Date().getFullYear()} College Management System • Stage 01 Part 02 Foundation</p>
          <p className="font-mono text-[11px] text-slate-600">
            Render (Node/Express) • Vercel (React/Vite) • Supabase (PostgreSQL)
          </p>
        </div>
      </footer>
    </div>
  );
};

export default DevelopmentLayout;
