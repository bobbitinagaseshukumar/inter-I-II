import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { formatBytes, resolveMediaUrl } from '../../../../components/media/mediaUtils';

export const MediaOverviewPage = ({ mode = 'overview' }) => {
  const [overview, setOverview] = useState(null);
  const [storage, setStorage] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'overview') {
        const res = await apiClient.get('/media/overview');
        setOverview(res?.data || null);
      } else if (mode === 'storage') {
        const res = await apiClient.get('/media/storage-usage');
        setStorage(res?.data || null);
      } else if (mode === 'settings') {
        const res = await apiClient.get('/media/settings');
        setSettings(res?.data || null);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load media workspace data.' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const payload = {
        max_file_size_mb: Number(settings.max_file_size_mb) || 15,
        default_webp_quality: Number(settings.default_webp_quality) || 82,
        default_avif_quality: Number(settings.default_avif_quality) || 68,
        enable_avif: settings.enable_avif !== false,
        enable_svg: settings.enable_svg !== false,
      };
      const res = await apiClient.patch('/media/settings', payload);
      setSettings(res?.data || settings);
      setNotice({ type: 'success', message: 'Media configuration policies updated successfully.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to save media settings.' });
    } finally {
      setSaving(false);
    }
  };

  const titleMap = {
    overview: 'Media Library Overview',
    storage: 'Media Storage Usage & Diagnostics',
    settings: 'Media Optimization & Security Settings',
  };

  const subtitleMap = {
    overview: 'Centralized Website Media Library, processing status, homepage image bindings, and quick workflows.',
    storage: 'Monitor disk/object storage footprint across MIME types, categories, processed variants, and backups.',
    settings: 'Configure allowed image formats, max upload size, WebP/AVIF compression quality, SVG sanitization, and safe-delete rules.',
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={titleMap[mode]}
        subtitle={subtitleMap[mode]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/website/media/upload"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Images
            </Link>
            <Link
              to="/admin/website/media/all"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Browse All Images
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Loading {titleMap[mode]}...
        </div>
      ) : mode === 'overview' && overview ? (
        <div className="space-y-6">
          {/* Deployment persistence honesty banner */}
          {!overview.storage?.permanentInProduction && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Storage Persistence Notice ({overview.storage?.provider})</div>
                <p className="mt-0.5 text-amber-800">{overview.storage?.deploymentRequirement}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Media Assets', value: overview.stats?.totalAssets || 0, sub: `${overview.stats?.readyAssets || 0} processed ready`, icon: ImageIcon, color: 'text-blue-600 bg-blue-50' },
              { label: 'Active Homepage Bindings', value: overview.stats?.usedAssets || 0, sub: `${overview.stats?.totalBindings || 0} total section refs`, icon: Layers, color: 'text-emerald-600 bg-emerald-50' },
              { label: 'Unused Assets', value: overview.stats?.unusedAssets || 0, sub: 'Safe to review & reclaim', icon: Trash2, color: 'text-amber-600 bg-amber-50' },
              { label: 'Total Storage Footprint', value: formatBytes(overview.stats?.totalBytes || 0), sub: `${overview.stats?.totalVariants || 0} WebP/AVIF variants`, icon: HardDrive, color: 'text-indigo-600 bg-indigo-50' },
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.color}`}>
                  <card.icon className="w-4 h-4" />
                </div>
                <div className="text-2xl font-bold text-slate-900">{card.value}</div>
                <div className="text-xs font-semibold text-slate-700">{card.label}</div>
                <div className="text-[11px] text-slate-500">{card.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Quick Media Workflows</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Homepage Images', to: '/admin/website/media/homepage', icon: Layers },
                  { label: 'Image Editor & Crop', to: '/admin/website/media/editor', icon: Sliders },
                  { label: 'Image Categories', to: '/admin/website/media/categories', icon: FolderOpen },
                  { label: 'Unused Media Cleanup', to: '/admin/website/media/unused', icon: Trash2 },
                  { label: 'Storage Usage', to: '/admin/website/media/storage', icon: Database },
                  { label: 'Media Settings', to: '/admin/website/media/settings', icon: Settings },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 flex items-center gap-2 font-semibold text-slate-800"
                  >
                    <link.icon className="w-4 h-4 text-blue-600" />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Recent Media Activity</h3>
                <Link to="/admin/website/media/activity" className="text-xs font-semibold text-blue-600 hover:underline">
                  Full Audit Log →
                </Link>
              </div>
              {(overview.recentActivity || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No media activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {overview.recentActivity.slice(0, 8).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {log.thumbnail_url ? (
                          <img src={resolveMediaUrl(log.thumbnail_url)} alt="" className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            <ImageIcon className="w-4 h-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">
                            {log.action?.replace(/_/g, ' ')} {log.metadata?.sectionKey ? `(${log.metadata.sectionKey})` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {log.actor_name || 'System'} • {log.metadata?.filename || log.metadata?.url || 'Media Asset Event'}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : mode === 'storage' && storage ? (
        <div className="space-y-6">
          <div className={`rounded-2xl border p-4 flex items-start gap-3 text-xs ${storage.permanentInProduction ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
            {storage.permanentInProduction ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-bold">
                Active Storage Adapter: {storage.provider} ({storage.bucket})
              </div>
              <div>Storage Root: <code className="bg-white/70 px-1.5 py-0.5 rounded">{storage.storageRoot}</code></div>
              <p>{storage.deploymentRequirement}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Master Assets</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{storage.summary?.totalAssets || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">{storage.summary?.readyAssets || 0} processed ready</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Stored Versions</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{storage.versions?.version_count || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">{formatBytes(storage.versions?.version_bytes || 0)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">WebP / AVIF Variants</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{storage.summary?.totalVariants || 0}</div>
              <div className="text-[11px] text-slate-500 mt-1">Responsive derivative sizes</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Combined Media Footprint</div>
              <div className="text-2xl font-bold text-blue-600 mt-1">
                {formatBytes(Number(storage.summary?.totalBytes || 0) + Number(storage.versions?.version_bytes || 0))}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Includes masters + derivatives</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Breakdown by Image Format</h3>
              {(storage.byMimeType || []).map((row) => (
                <div key={row.mime_type} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <span className="font-mono font-semibold text-slate-700">{row.mime_type}</span>
                  <span className="text-slate-600">{row.count} files • <strong>{formatBytes(row.bytes)}</strong></span>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Breakdown by Category</h3>
              {(storage.byCategory || []).map((row) => (
                <div key={row.category} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <span className="font-semibold capitalize text-slate-700">{row.category}</span>
                  <span className="text-slate-600">{row.count} files • <strong>{formatBytes(row.bytes)}</strong></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : mode === 'settings' && settings ? (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Validation, Compression & Governance Rules</h3>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Max Upload Size (MB)</label>
              <input
                type="number"
                min={1}
                max={25}
                value={settings.max_file_size_mb || 12}
                onChange={(e) => setSettings((s) => ({ ...s, max_file_size_mb: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">WebP Output Quality (1–100)</label>
              <input
                type="number"
                min={30}
                max={100}
                value={settings.default_webp_quality || 82}
                onChange={(e) => setSettings((s) => ({ ...s, default_webp_quality: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">AVIF Output Quality (1–100)</label>
              <input
                type="number"
                min={30}
                max={100}
                value={settings.default_avif_quality || 68}
                onChange={(e) => setSettings((s) => ({ ...s, default_avif_quality: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { key: 'enable_avif', label: 'Automatically generate AVIF next-gen variants alongside WebP (320w / 640w / 1024w / 1600w)' },
              { key: 'enable_svg', label: 'Allow sanitized SVG uploads (blocks inline scripts, event handlers & external hrefs)' },
            ].map((toggle) => (
              <label key={toggle.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings[toggle.key] !== false}
                  onChange={(e) => setSettings((s) => ({ ...s, [toggle.key]: e.target.checked }))}
                  className="mt-0.5"
                />
                <span className="font-semibold text-slate-800">{toggle.label}</span>
              </label>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            <strong>Allowed MIME Types:</strong> {(settings.allowed_formats || []).join(', ')} •{' '}
            <strong>Responsive Widths:</strong> {Object.entries(settings.variant_widths || { thumbnail: 320, small: 640, medium: 1024, large: 1600 }).map(([k, v]) => `${k}: ${v}w`).join(', ')}
          </div>
        </form>
      ) : null}
    </div>
  );
};

export default MediaOverviewPage;
