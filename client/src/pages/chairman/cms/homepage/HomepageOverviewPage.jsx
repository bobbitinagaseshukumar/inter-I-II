import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Edit3, Eye, EyeOff, Layers, Palette, History, Globe } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';

const SECTION_EDITOR_ROUTES = {
  hero: '/admin/website/homepage/hero',
  about: '/admin/website/homepage/introduction',
  stats: '/admin/website/homepage/statistics',
  branches: '/admin/website/homepage/programs',
  student_features: '/admin/website/homepage/student-features',
  facilities: '/admin/website/homepage/facilities',
  campus_life: '/admin/website/homepage/campus-life',
  news: '/admin/website/homepage/news-placement',
  achievements: '/admin/website/homepage/achievements',
  admissions_cta: '/admin/website/homepage/admission-cta',
  contact_cta: '/admin/website/homepage/campus-visit',
};

export const HomepageOverviewPage = () => {
  const [draftState, setDraftState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/cms/homepage/draft');
      setDraftState(res?.data || null);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load Homepage CMS overview' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleVisibility = async (sec) => {
    try {
      await apiClient.patch(`/cms/homepage-sections/${sec.section_key}`, {
        is_visible: !sec.is_visible,
        save_as_draft: true,
      });
      setNotice({ type: 'success', message: `Staged "${sec.display_name}" visibility as ${!sec.is_visible ? 'Visible' : 'Hidden'} in draft.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update visibility' });
    }
  };

  const sections = draftState?.sections || [];
  const filtered = sections.filter(
    (s) =>
      !search.trim() ||
      s.display_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.section_key?.toLowerCase().includes(search.toLowerCase()) ||
      s.heading?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Dynamic Homepage CMS"
        title="Homepage CMS Overview"
        subtitle="Central command overview for every public homepage section, draft staging, appearance tokens, and publishing history."
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/admin/website/homepage/sections" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Total Sections</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{sections.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{sections.filter((s) => s.is_visible).length} visible on homepage</div>
        </Link>

        <Link to="/admin/website/appearance" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Global Appearance</span>
            <Palette className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1.5">Design Tokens</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Colors, fonts, radii & spacing</div>
        </Link>

        <Link to="/admin/website/homepage/versions" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Version</span>
            <Globe className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">v{draftState?.homepageVersion || 1}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{draftState?.hasDraft ? 'Draft pending publish' : 'Synced with live'}</div>
        </Link>

        <Link to="/admin/website/homepage/history" className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Change History</span>
            <History className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1.5">Audit & Diffs</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Track every homepage update</div>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Homepage Sections Quick Directory</h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search section name, key, heading..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading sections...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Pos</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Visibility</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Last Updated</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sec, idx) => (
                  <tr key={sec.section_key} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-mono font-bold text-slate-600">#{sec.display_order || idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{sec.display_name}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">{sec.heading || sec.section_key}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${sec.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {sec.is_visible ? 'Visible' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${sec.has_draft ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-700'}`}>
                        {sec.has_draft ? 'Draft' : 'Published'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      <div>{sec.updated_at ? new Date(sec.updated_at).toLocaleString() : '—'}</div>
                      <div className="text-[10px]">{sec.updated_by_name || 'System'}</div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={SECTION_EDITOR_ROUTES[sec.section_key] || `/admin/website/homepage/section/${sec.section_key}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleVisibility(sec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"
                        >
                          {sec.is_visible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          {sec.is_visible ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomepageOverviewPage;
