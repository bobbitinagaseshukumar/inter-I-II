import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

export const CmsNavSeoEnquiriesWorkspace = ({ mode = 'navigation' }) => {
  const [notice, setNotice] = useState(null);
  const [navItems, setNavItems] = useState([]);
  const [navForm, setNavForm] = useState({
    label: '',
    url: '/',
    menu_location: 'header',
    destination_type: 'internal',
    target: '_self',
    is_visible: true,
    display_order: 10,
    description: '',
    parent_id: '',
  });

  const [settings, setSettings] = useState({
    seo_default_title: '',
    seo_default_description: '',
    seo_keywords: '',
    og_default_image_url: '',
    robots_indexable: true,
    google_analytics_id: '',
    campus_map_embed_url: '',
    footer_text: '',
  });
  const [redirects, setRedirects] = useState([]);
  const [redirForm, setRedirForm] = useState({ from_path: '/', to_path: '/', status_code: 301 });
  const [enquiries, setEnquiries] = useState([]);
  const [logs, setLogs] = useState([]);

  const loadData = useCallback(async () => {
    try {
      if (mode === 'navigation' || mode === 'menus') {
        const res = await apiClient.get('/cms/navigation');
        setNavItems(Array.isArray(res?.data) ? res.data : []);
      } else if (mode === 'seo' || mode === 'settings' || mode === 'analytics' || mode === 'appearance') {
        const [setRes, redRes, logRes] = await Promise.allSettled([
          apiClient.get('/cms/settings'),
          apiClient.get('/cms/redirects'),
          apiClient.get('/cms/activity-logs'),
        ]);
        if (setRes.status === 'fulfilled' && setRes.value?.data) {
          const d = setRes.value.data;
          setSettings({
            seo_default_title: d.seo_default_title || '',
            seo_default_description: d.seo_default_description || '',
            seo_keywords: d.seo_keywords || '',
            og_default_image_url: d.og_default_image_url || '',
            robots_indexable: d.robots_indexable !== false,
            google_analytics_id: d.google_analytics_id || '',
            campus_map_embed_url: d.campus_map_embed_url || '',
            footer_text: d.footer_text || '',
          });
        }
        if (redRes.status === 'fulfilled' && Array.isArray(redRes.value?.data)) setRedirects(redRes.value.data);
        if (logRes.status === 'fulfilled' && Array.isArray(logRes.value?.data)) setLogs(logRes.value.data);
      } else if (mode === 'contact' || mode === 'forms') {
        const res = await apiClient.get('/cms/enquiries');
        setEnquiries(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load settings' });
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateNav = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/navigation', { ...navForm, parent_id: navForm.parent_id || null });
      setNotice({ type: 'success', message: 'Navigation item added.' });
      setNavForm({ label: '', url: '/', menu_location: 'header', destination_type: 'internal', target: '_self', is_visible: true, display_order: 10, description: '', parent_id: '' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to add navigation item' });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch('/cms/settings', settings);
      setNotice({ type: 'success', message: 'Website SEO & configuration updated.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    }
  };

  const handleCreateRedirect = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/redirects', redirForm);
      setNotice({ type: 'success', message: 'SEO Redirect saved.' });
      setRedirForm({ from_path: '/', to_path: '/', status_code: 301 });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Redirect failed' });
    }
  };

  const updateEnquiryStatus = async (enq, status) => {
    try {
      await apiClient.patch(`/cms/enquiries/${enq.id}`, { status });
      setNotice({ type: 'success', message: `Enquiry ${enq.reference_number} marked ${status}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update enquiry' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={
          mode === 'navigation' || mode === 'menus'
            ? 'Website Navigation & Menu Manager'
            : mode === 'contact' || mode === 'forms'
            ? 'Public Contact & Enquiries Inbox'
            : mode === 'analytics'
            ? 'Website CMS Analytics & Activity Audit'
            : 'SEO Meta, Sitemap, Redirects & Settings'
        }
        subtitle="Manage public menus, search indexing, redirects, and visitor enquiries directly in PostgreSQL."
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {(mode === 'navigation' || mode === 'menus') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateNav} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Add Navigation Link</h3>
            <input required placeholder="Label *" value={navForm.label} onChange={(e) => setNavForm({ ...navForm, label: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <input required placeholder="Destination URL (e.g. /about or https://...)*" value={navForm.url} onChange={(e) => setNavForm({ ...navForm, url: e.target.value })} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <select value={navForm.destination_type} onChange={(e) => setNavForm({ ...navForm, destination_type: e.target.value, target: e.target.value === 'external' ? '_blank' : '_self' })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="internal">Internal Route</option>
                <option value="external">External Website</option>
                <option value="anchor">Homepage Anchor (#id)</option>
              </select>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 px-2">
                <input type="checkbox" checked={navForm.target === '_blank'} onChange={(e) => setNavForm({ ...navForm, target: e.target.checked ? '_blank' : '_self' })} />
                <span>Open in New Tab</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={navForm.parent_id} onChange={(e) => setNavForm({ ...navForm, parent_id: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="">Top-Level Menu</option>
                {navItems.filter((n) => !n.parent_id).map((n) => <option key={n.id} value={n.id}>Dropdown under: {n.label}</option>)}
              </select>
              <input type="number" placeholder="Order" value={navForm.display_order} onChange={(e) => setNavForm({ ...navForm, display_order: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Add Menu Item</button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
            {navItems.map((n, idx) => (
              <div key={n.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-slate-900">{n.parent_id ? '↳ ' : ''}{n.label}</span>
                  <span className="ml-2 font-mono text-slate-500">{n.url}</span>
                  {n.target === '_blank' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">new tab</span>}
                  {!n.is_visible && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">hidden</span>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const ids = navItems.map((x) => x.id);
                      if (idx > 0) {
                        [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
                        await apiClient.patch('/cms/navigation/reorder', { ordered_ids: ids });
                        loadData();
                      }
                    }}
                    className="px-2 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.patch(`/cms/navigation/${n.id}`, { is_visible: !n.is_visible });
                      loadData();
                    }}
                    className="px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    {n.is_visible ? 'Hide' : 'Show'}
                  </button>
                  <button type="button" onClick={async () => { await apiClient.delete(`/cms/navigation/${n.id}`); loadData(); }} className="p-1.5 rounded bg-rose-50 text-rose-700">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(mode === 'seo' || mode === 'settings' || mode === 'appearance') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveSettings} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Global SEO & Website Configuration</h3>
              <div className="flex gap-2 text-xs">
                <a href="/api/v1/public/sitemap.xml" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                  sitemap.xml <ExternalLink className="w-3 h-3" />
                </a>
                <a href="/api/v1/public/robots.txt" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                  robots.txt <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Default SEO Title</label>
              <input value={settings.seo_default_title} onChange={(e) => setSettings({ ...settings, seo_default_title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Default Meta Description</label>
              <textarea rows={2} value={settings.seo_default_description} onChange={(e) => setSettings({ ...settings, seo_default_description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Keywords</label>
              <input value={settings.seo_keywords} onChange={(e) => setSettings({ ...settings, seo_keywords: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Campus Google Map Embed URL</label>
                <input value={settings.campus_map_embed_url} onChange={(e) => setSettings({ ...settings, campus_map_embed_url: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Google Analytics Measurement ID</label>
                <input placeholder="G-XXXXXXXXXX" value={settings.google_analytics_id} onChange={(e) => setSettings({ ...settings, google_analytics_id: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={settings.robots_indexable} onChange={(e) => setSettings({ ...settings, robots_indexable: e.target.checked })} />
              Allow Search Engines to Index Published Pages (robots.txt)
            </label>
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              <Save className="w-3.5 h-3.5" /> Save Website SEO & Settings
            </button>
          </form>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-slate-900">URL Redirects Manager</h3>
            <form onSubmit={handleCreateRedirect} className="space-y-2.5">
              <input required placeholder="From path (e.g. /old-admissions)" value={redirForm.from_path} onChange={(e) => setRedirForm({ ...redirForm, from_path: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
              <input required placeholder="To path (e.g. /admissions)" value={redirForm.to_path} onChange={(e) => setRedirForm({ ...redirForm, to_path: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
              <button type="submit" className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">Save 301 Redirect</button>
            </form>
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {redirects.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-xs p-2 rounded bg-slate-50">
                  <span className="font-mono">{r.from_path} → {r.to_path} ({r.status_code})</span>
                  <button type="button" onClick={async () => { await apiClient.delete(`/cms/redirects/${r.id}`); loadData(); }} className="text-rose-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(mode === 'contact' || mode === 'forms') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {enquiries.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No visitor enquiries submitted yet.</p>
          ) : (
            enquiries.map((e) => (
              <div key={e.id} className="p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{e.reference_number}</span>
                    <span className="text-sm font-bold text-slate-900">{e.subject}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase font-semibold">{e.status}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">{e.message}</p>
                  <div className="text-[11px] text-slate-500 mt-1">
                    From: <strong>{e.full_name}</strong> • {e.email} • {e.phone} {e.branch_interested ? `• Branch: ${e.branch_interested}` : ''}
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {['in_review', 'responded', 'closed'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateEnquiryStatus(e, st)}
                      className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 text-xs font-semibold capitalize"
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {mode === 'analytics' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Website CMS Audit & Activity Stream</h3>
          <div className="divide-y divide-slate-100">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between text-xs">
                <div><strong>{l.actor_name}</strong> ({l.entity_type}): {l.summary}</div>
                <span className="text-slate-400">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CmsNavSeoEnquiriesWorkspace;
