import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowLeft, Compass } from 'lucide-react';
import { Button } from '../components/common/Button/Button';
import { apiClient } from '../services/api/apiClient';
import SeoHead from '../components/seo/SeoHead';

export const NotFoundPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [checkingRedirect, setCheckingRedirect] = useState(true);

  useEffect(() => {
    let active = true;
    const rawPath = location.pathname;
    if (!rawPath || rawPath === '/') {
      setCheckingRedirect(false);
      return () => { active = false; };
    }

    apiClient
      .get('/public/redirect-check', { params: { path: rawPath } })
      .then((res) => {
        if (!active) return;
        const rule = res?.data;
        if (rule?.to_path) {
          const target = String(rule.to_path).trim();
          if (/^https?:\/\//i.test(target)) {
            window.location.replace(target);
            return;
          }
          if (target.startsWith('/')) {
            navigate(target, { replace: true });
            return;
          }
        }
        setCheckingRedirect(false);
      })
      .catch(() => {
        if (active) setCheckingRedirect(false);
      });

    return () => { active = false; };
  }, [location.pathname, navigate]);

  if (checkingRedirect) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-500 text-sm">
        <SeoHead forceNoIndex seoMeta={{ title: 'Checking route...', isPrivate: true }} />
        Checking destination URL...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <SeoHead forceNoIndex seoMeta={{ title: 'Page Not Found (404)', isPrivate: true }} />
      <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-6 shadow-xl shadow-indigo-600/10">
        <GraduationCap className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono text-slate-400 mb-3">
        <Compass className="w-3.5 h-3.5 text-indigo-400" />
        <span>HTTP 404 • Page Not Found</span>
      </div>

      <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
        Page Not Found
      </h1>
      <p className="text-xs sm:text-sm text-slate-400 mt-2 max-w-md leading-relaxed">
        The requested URL <code className="text-slate-200">{location.pathname}</code> could not be found or has moved.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/">
          <Button variant="primary" icon={ArrowLeft}>
            Return to Homepage
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
