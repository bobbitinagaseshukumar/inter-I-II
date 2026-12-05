import React, { useState, useEffect, useCallback } from 'react';
import { Monitor, Tablet, Smartphone, RefreshCw } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageRenderer from '../../../../components/homepage/HomepageRenderer';
import HomepageDraftToolbar from './HomepageDraftToolbar';

export const HomepagePreviewPage = () => {
  const { bundle, homepageUpdates } = usePublicCms();
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [selectedKey, setSelectedKey] = useState('all');
  const [previewBoot, setPreviewBoot] = useState(null);
  const [draftState, setDraftState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    try {
      const [prevRes, draftRes] = await Promise.all([
        apiClient.get('/cms/homepage/preview'),
        apiClient.get('/cms/homepage/draft'),
      ]);
      setPreviewBoot(prevRes?.data || null);
      setDraftState(draftRes?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load draft preview' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const filteredBootstrap =
    previewBoot && selectedKey !== 'all'
      ? { ...previewBoot, sections: (previewBoot.sections || []).filter((s) => s.section_key === selectedKey) }
      : previewBoot;

  const widthStyle = viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';

  return (
    <div className="space-y-5">
      <ChairmanHeader
        eyebrow="Website Management • Draft Verification"
        title="Live Homepage Draft Preview"
        subtitle="Preview unpublished draft content, layout order, fonts, and design tokens across Desktop, Tablet, and Mobile before publishing."
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadPreview} onNotice={setNotice} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'desktop', label: 'Desktop', icon: Monitor },
            { id: 'tablet', label: 'Tablet', icon: Tablet },
            { id: 'mobile', label: 'Mobile', icon: Smartphone },
          ].map((vp) => {
            const Icon = vp.icon;
            return (
              <button
                key={vp.id}
                type="button"
                onClick={() => setViewport(vp.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${
                  viewport === vp.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {vp.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
          >
            <option value="all">Full Homepage Preview</option>
            {(previewBoot?.sections || []).map((s) => (
              <option key={s.section_key} value={s.section_key}>Section Only: {s.display_name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadPreview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload
          </button>
        </div>
      </div>

      <div className="bg-slate-200/70 rounded-2xl p-4 flex justify-center overflow-x-auto border border-slate-300">
        {loading ? (
          <div className="py-16 text-xs text-slate-600">Rendering live draft preview...</div>
        ) : (
          <div
            className="bg-white rounded-xl border border-slate-300 shadow-lg overflow-hidden transition-all"
            style={{ width: widthStyle, minWidth: viewport === 'desktop' ? '100%' : widthStyle }}
          >
            <HomepageRenderer bootstrap={filteredBootstrap} bundle={bundle} homepageUpdates={homepageUpdates} isPreview />
          </div>
        )}
      </div>
    </div>
  );
};

export default HomepagePreviewPage;
