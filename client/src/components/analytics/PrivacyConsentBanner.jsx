import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  getConsentState,
  loadAnalyticsPrivacyConfig,
  setConsentState,
  subscribePrivacyState,
} from '../../services/analytics/publicTracker';

export const PrivacyConsentBanner = () => {
  const [visible, setVisible] = useState(false);
  const [bannerText, setBannerText] = useState({
    title: 'Privacy Preferences',
    description: 'Privacy-safe aggregate analytics only; zero personal info tracked.',
  });

  useEffect(() => {
    let mounted = true;
    loadAnalyticsPrivacyConfig().then((cfg) => {
      if (!mounted) return;
      if (cfg?.banner?.title) {
        setBannerText({
          title: cfg.banner.title,
          description: cfg.banner.description,
        });
      }
      const existing = getConsentState();
      if (cfg?.trackingMode === 'consent_required' && !existing) {
        setVisible(true);
      }
    });
    const unsub = subscribePrivacyState(() => setVisible(false));
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  if (!visible) return null;

  return (
    <aside
      aria-label="Privacy Consent Preferences"
      className="fixed bottom-3 left-3 right-3 sm:right-auto sm:max-w-xs z-[1050] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl shadow-lg p-3 space-y-2 text-[11px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-slate-900">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{bannerText.title}</span>
        </div>
        <button
          type="button"
          aria-label="Close privacy notice"
          onClick={() => setConsentState('declined')}
          className="text-slate-400 hover:text-slate-700 p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-slate-600 leading-snug line-clamp-2">{bannerText.description}</p>
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setConsentState('declined')}
          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => setConsentState('accepted')}
          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 font-semibold text-white"
        >
          Allow Insights
        </button>
      </div>
    </aside>
  );
};

export default PrivacyConsentBanner;
