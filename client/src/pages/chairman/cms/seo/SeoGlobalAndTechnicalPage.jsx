import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Globe,
  Image as ImageIcon,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { MediaPickerModal } from '../../../../components/media/MediaPickerModal';

export const SeoGlobalAndTechnicalPage = ({ mode = 'global' }) => {
  const [settings, setSettings] = useState(null);
  const [pages, setPages] = useState([]);
  const [redirects, setRedirects] = useState([]);
  const [gsc, setGsc] = useState({ property_identifier: '', verification_meta_tag: '', connection_status: 'unconfigured' });
  const [sitemapPreview, setSitemapPreview] = useState('');
  const [robotsPreview, setRobotsPreview] = useState('');
  const [newRedirect, setNewRedirect] = useState({ from_path: '', to_path: '', status_code: 301, notes: '' });
  const [newDisallow, setNewDisallow] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [globRes, pagesRes, redRes, mapRes, robRes, gscRes] = await Promise.all([
        apiClient.get('/seo/global'),
        mode === 'canonical' || mode === 'sitemap' ? apiClient.get('/seo/pages') : Promise.resolve({ data: [] }),
        mode === 'redirects' ? apiClient.get('/seo/redirects') : Promise.resolve({ data: [] }),
        mode === 'sitemap' ? apiClient.get('/seo/sitemap-preview') : Promise.resolve(null),
        mode === 'robots' ? apiClient.get('/seo/robots-preview') : Promise.resolve(null),
        mode === 'search-console' ? apiClient.get('/seo/search-console') : Promise.resolve(null),
      ]);
      setSettings(globRes?.data || null);
      if (pagesRes?.data) setPages(pagesRes.data);
      if (redRes?.data) setRedirects(redRes.data);
      if (typeof mapRes === 'string') setSitemapPreview(mapRes);
      else if (mapRes?.data && typeof mapRes.data === 'string') setSitemapPreview(mapRes.data);
      if (typeof robRes === 'string') setRobotsPreview(robRes);
      else if (robRes?.data && typeof robRes.data === 'string') setRobotsPreview(robRes.data);
      if (gscRes?.data) setGsc(gscRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load SEO technical configuration' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveGlobal = async (e) => {
    e?.preventDefault?.();
    if (!settings) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiClient.patch('/seo/global', settings);
      setSettings(res?.data?.settings || settings);
      const warns = res?.data?.warnings || [];
      setNotice({
        type: warns.length ? 'warning' : 'success',
        message: warns.length ? warns.join(' ') : 'Global SEO settings saved and public caches refreshed.',
      });
      if (mode === 'robots') {
        const rob = await apiClient.get('/seo/robots-preview');
        setRobotsPreview(typeof rob === 'string' ? rob : rob?.data || '');
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save global SEO configuration' });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePageSitemap = async (pageRow) => {
    try {
      await apiClient.put('/seo/pages', {
        ...pageRow,
        sitemap_enabled: !pageRow.sitemap_enabled,
      });
      setNotice({ type: 'success', message: `Sitemap status updated for ${pageRow.route_path}` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to update sitemap flag' });
    }
  };

  const handleCreateRedirect = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiClient.post('/seo/redirects', newRedirect);
      setNewRedirect({ from_path: '', to_path: '', status_code: 301, notes: '' });
      setNotice({ type: 'success', message: 'Redirect rule saved cleanly with loop verification.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save redirect rule' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRedirect = async (id) => {
    try {
      await apiClient.delete(`/seo/redirects/${id}`);
      setNotice({ type: 'success', message: 'Redirect deleted.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Delete failed' });
    }
  };

  const handleSaveGsc = async (testConnection = false) => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiClient.patch('/seo/search-console', {
        property_identifier: gsc.property_identifier,
        verification_meta_tag: gsc.verification_meta_tag,
        test_connection: testConnection,
      });
      setGsc(res?.data || gsc);
      setNotice({
        type: res?.data?.last_error ? 'warning' : 'success',
        message: res?.data?.last_error || 'Search Console verification details saved.',
      });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Search Console update failed' });
    } finally {
      setSaving(false);
    }
  };

  const titleMap = {
    global: 'Global SEO Settings',
    sitemap: 'XML Sitemap Management',
    robots: 'Robots.txt Management',
    canonical: 'Canonical URL Management',
    redirects: 'Redirect & Slug Preservation Manager',
    'search-console': 'Google Search Console Integration',
    settings: 'SEO Governance & Crawl Settings',
  };

  if (loading && !settings) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading SEO configuration...</div>;
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={titleMap[mode] || 'Global SEO Configuration'}
        subtitle="Manage college-wide canonical domains, crawl permissions, XML sitemaps, redirect chains, and webmaster verification."
        badge="Chairman SEO Authority"
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {(mode === 'global' || mode === 'settings') && settings && (
        <form onSubmit={handleSaveGlobal} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Brand / College Name</label>
              <input
                type="text"
                value={settings.brand_name || ''}
                onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Canonical Public Base URL</label>
              <input
                type="url"
                value={settings.base_url || ''}
                onChange={(e) => setSettings({ ...settings, base_url: e.target.value })}
                placeholder="https://yourcollege.edu"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Fallback Default SEO Title</label>
              <input
                type="text"
                value={settings.default_title || ''}
                onChange={(e) => setSettings({ ...settings, default_title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Fallback Default Meta Description</label>
              <textarea
                rows={3}
                value={settings.default_description || ''}
                onChange={(e) => setSettings({ ...settings, default_description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Organization Schema Type</label>
              <select
                value={settings.organization_type || 'EducationalOrganization'}
                onChange={(e) => setSettings({ ...settings, organization_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="EducationalOrganization">EducationalOrganization (Recommended)</option>
                <option value="Organization">Organization</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Language</label>
              <input
                type="text"
                value={settings.default_language || 'en'}
                onChange={(e) => setSettings({ ...settings, default_language: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Public Support / Official Email (Schema.org)</label>
              <input
                type="email"
                value={settings.public_email || ''}
                onChange={(e) => setSettings({ ...settings, public_email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Public Phone (Schema.org)</label>
              <input
                type="text"
                value={settings.public_phone || ''}
                onChange={(e) => setSettings({ ...settings, public_phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Global Fallback Social Share Image (1200x630 recommended)</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={settings.default_social_image_url || ''}
                  onChange={(e) => setSettings({ ...settings, default_social_image_url: e.target.value, default_social_image_id: null })}
                  placeholder="/api/v1/media/serve/..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setMediaOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Media Library
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="glob-index"
                type="checkbox"
                checked={settings.default_robots?.index !== false}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    default_robots: { ...(settings.default_robots || {}), index: e.target.checked },
                  })
                }
              />
              <label htmlFor="glob-index" className="text-xs font-semibold text-slate-800">
                Allow Search Engines to Index Public Website (`index, follow`)
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="glob-slash"
                type="checkbox"
                checked={Boolean(settings.canonical_trailing_slash)}
                onChange={(e) => setSettings({ ...settings, canonical_trailing_slash: e.target.checked })}
              />
              <label htmlFor="glob-slash" className="text-xs font-semibold text-slate-800">
                Append trailing slash on canonical URLs
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Global SEO Settings'}
            </button>
          </div>
        </form>
      )}

      {mode === 'canonical' && settings && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Canonical Production Domain Origin</label>
              <input
                type="url"
                value={settings.base_url || ''}
                onChange={(e) => setSettings({ ...settings, base_url: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveGlobal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="w-3.5 h-3.5" /> Update Base Origin
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Route Canonical Resolution Table</h3>
            <table className="min-w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-4">Route Path</th>
                  <th className="py-2 pr-4">Page</th>
                  <th className="py-2 pr-4">Effective Canonical URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pages.map((p) => {
                  const effective = p.canonical_url || `${String(settings.base_url || '').replace(/\/+$/, '')}${p.route_path}`;
                  return (
                    <tr key={p.route_path}>
                      <td className="py-2.5 pr-4 font-mono text-slate-700">{p.route_path}</td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-800">{p.page_name}</td>
                      <td className="py-2.5 pr-4 font-mono text-blue-700">{effective}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'sitemap' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Public Route Sitemap Inclusion</h3>
              <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Private routes excluded</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
              {pages.map((p) => (
                <div key={p.route_path} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{p.page_name}</p>
                    <code className="text-[11px] text-slate-500">{p.route_path} • priority {p.sitemap_priority}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePageSitemap(p)}
                    className={`px-2.5 py-1 rounded-md font-semibold ${
                      p.sitemap_enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {p.sitemap_enabled ? 'Included' : 'Excluded'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Live XML Output (`/api/v1/public/sitemap.xml`)</h3>
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh XML
              </button>
            </div>
            <pre className="rounded-lg bg-slate-950 text-emerald-300 p-4 text-[11px] font-mono overflow-auto max-h-[480px]">
              {sitemapPreview || 'Loading XML sitemap...'}
            </pre>
          </div>
        </div>
      )}

      {mode === 'robots' && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Robots.txt Crawler Rules</h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Disallowed Crawler Paths (Protected routes locked)</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {(settings.robots_disallow_paths || []).map((p) => (
                  <span key={p} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-mono text-slate-800">
                    {p}
                    {!['/admin', '/dashboard', '/api/', '/login'].includes(p) && (
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            robots_disallow_paths: settings.robots_disallow_paths.filter((x) => x !== p),
                          })
                        }
                        className="text-rose-600 hover:text-rose-800 ml-1"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDisallow}
                  onChange={(e) => setNewDisallow(e.target.value)}
                  placeholder="/private-archive"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newDisallow.trim()) return;
                    setSettings({
                      ...settings,
                      robots_disallow_paths: [...new Set([...(settings.robots_disallow_paths || []), newDisallow.trim()])],
                    });
                    setNewDisallow('');
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                >
                  Add Path
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Additional Custom Directives (Optional)</label>
              <textarea
                rows={4}
                value={settings.robots_custom_rules || ''}
                onChange={(e) => setSettings({ ...settings, robots_custom_rules: e.target.value })}
                placeholder="# Example: Crawl-delay: 10"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveGlobal}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="w-3.5 h-3.5" /> Save & Regenerate Robots.txt
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Live `/api/v1/public/robots.txt` Output</h3>
            <pre className="rounded-lg bg-slate-950 text-sky-300 p-4 text-xs font-mono overflow-auto max-h-[420px]">
              {robotsPreview || 'Loading robots.txt...'}
            </pre>
          </div>
        </div>
      )}

      {mode === 'redirects' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateRedirect} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">Old / From Path</label>
              <input
                type="text"
                required
                value={newRedirect.from_path}
                onChange={(e) => setNewRedirect({ ...newRedirect, from_path: e.target.value })}
                placeholder="/old-admissions"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">Destination / To Path or URL</label>
              <input
                type="text"
                required
                value={newRedirect.to_path}
                onChange={(e) => setNewRedirect({ ...newRedirect, to_path: e.target.value })}
                placeholder="/admissions"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
              <select
                value={newRedirect.status_code}
                onChange={(e) => setNewRedirect({ ...newRedirect, status_code: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value={301}>301 Permanent</option>
                <option value={302}>302 Temporary</option>
                <option value={307}>307 Temp Preserve</option>
                <option value={308}>308 Perm Preserve</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" /> Add Redirect
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Active & Historical Redirect Rules ({redirects.length})</h3>
            {redirects.length === 0 ? (
              <p className="text-xs text-slate-500">No redirect rules configured yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {redirects.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">{r.status_code}</span>
                      <code className="font-mono text-slate-800">{r.from_path}</code>
                      <span className="text-slate-400">→</span>
                      <code className="font-mono text-emerald-700">{r.to_path}</code>
                      <span className="text-slate-400">({r.hit_count || 0} hits)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRedirect(r.id)}
                      className="text-rose-600 hover:text-rose-800 p-1"
                      title="Delete redirect"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'search-console' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Google Search Console Property & Ownership Verification</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current integration status:{' '}
                <span className="font-semibold text-slate-900 uppercase">{gsc.connection_status || 'unconfigured'}</span>
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            Search Console impression/click metrics remain empty until valid service credentials (`GOOGLE_SEARCH_CONSOLE_CREDENTIALS_JSON`) are supplied on the Render backend. This panel never displays simulated traffic numbers.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Verified Property URL or Domain Property</label>
              <input
                type="text"
                value={gsc.property_identifier || ''}
                onChange={(e) => setGsc({ ...gsc, property_identifier: e.target.value })}
                placeholder="sc-domain:yourcollege.edu or https://yourcollege.edu"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Google Site Verification Code (Optional)</label>
              <input
                type="text"
                value={gsc.verification_meta_tag || ''}
                onChange={(e) => setGsc({ ...gsc, verification_meta_tag: e.target.value })}
                placeholder="google-site-verification token value"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSaveGsc(false)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="w-3.5 h-3.5" /> Save Property Details
            </button>
            <button
              type="button"
              onClick={() => handleSaveGsc(true)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Verify API Credentials
            </button>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        sectionKey="seo_global"
        fieldKey="default_social_image_url"
        title="Select Default Open Graph Social Image"
        onSelectMedia={(picked) => {
          setSettings((prev) => ({
            ...prev,
            default_social_image_id: picked.media_asset_id || null,
            default_social_image_url: picked.image_url,
          }));
          setMediaOpen(false);
        }}
      />
    </div>
  );
};

export default SeoGlobalAndTechnicalPage;
