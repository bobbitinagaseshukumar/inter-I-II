import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ArrowLeft, Terminal } from 'lucide-react';
import { Button } from '../components/common/Button/Button';
import { ROUTES } from './routePaths';

export const NotFoundPage = () => {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-6 shadow-xl shadow-indigo-600/10">
        <GraduationCap className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono text-slate-400 mb-3">
        <Terminal className="w-3.5 h-3.5 text-indigo-400" />
        <span>HTTP 404 • Resource Not Found</span>
      </div>

      <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
        Page or Route Not Found
      </h1>
      <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-md leading-relaxed">
        The requested URL path does not match any registered application route. Please check the address or return to the development dashboard.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to={ROUTES.ROOT}>
          <Button variant="primary" icon={ArrowLeft}>
            Return to Development Dashboard
          </Button>
        </Link>
      </div>

      <p className="text-[11px] text-slate-600 mt-12 font-mono">
        College Management System • Stage 01 Part 02
      </p>
    </div>
  );
};

export default NotFoundPage;
