import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  getConsentState,
  loadAnalyticsPrivacyConfig,
  setConsentState,
  subscribePrivacyState,
} from '../../services/analytics/publicTracker';

export const PrivacyConsentBanner = () => {
  const [visible, setVisible] = useState(false);
  const [bannerText, setBannerText] = useState({
    title: 'Website Analytics & Privacy Preferences',
    description:
      'We collect privacy-safe aggregate page view and performance metrics to improve college admissions and public information. Personal messages, emails, and phone numbers are never tracked.',
  });

  useEffect(() => {
    let mounted = true;
    loadAnalyticsPrivacyConfig().then((cfg) => {
      if (!mounted) return;
      if (cfg?.banner?.title) setBannerText(cfg.banner);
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
    <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-5 sm:max-w-md z-[1400] bg-white border border-slate-200 rounded-2xl shadow-xl p-4 space-y-3 text-xs">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-slate-900">{bannerText.title}</div>
          <p className="text-slate-600 mt-1 leading-relaxed">{bannerText.description}</p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setConsentState('declined')}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => setConsentState('accepted')}
          className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 font-semibold text-white"
        >
          Allow Insights
        </button>
      </div>
    </div>
  );
};

export default PrivacyConsentBanner;
