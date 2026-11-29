import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { GraduationCap, ArrowLeft, ShieldCheck } from 'lucide-react';
import { ROUTES } from '../routes/routePaths';
import appConfig from '../config/appConfig';

/**
 * Reusable Authentication Layout
 * Applied to login, forgot password, and reset password portals.
 */
export const AuthLayout = () => {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172B3A] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link
          to={ROUTES.ROOT}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183B56] hover:text-[#102A43] mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Institutional Homepage</span>
        </Link>

        <div className="mx-auto w-12 h-12 rounded-xl bg-[#183B56] flex items-center justify-center text-[#C49A45] shadow-md mb-3 border border-[#102A43]">
          <GraduationCap className="w-7 h-7" />
        </div>

        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#172B3A]">
          {appConfig.name}
        </h2>
        <p className="mt-1 text-xs text-[#627386]">
          Unified Multi-Role Educational Management Portal
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <Outlet />
      </div>

      <div className="mt-8 text-center text-xs text-[#8898AA] flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-[#21865B]" />
        <span>End-to-End SSL Encrypted Academic Infrastructure</span>
      </div>
    </div>
  );
};

export default AuthLayout;
