import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Crop,
  FileWarning,
  Image as ImageIcon,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { formatBytes, MEDIA_ACCEPTED_EXTENSIONS, MEDIA_ACCEPTED_MIMES, resolveMediaUrl } from '../../../../components/media/mediaUtils';

export const MediaUploadWorkspacePage = () => {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState(null);
  const [category, setCategory] = useState('homepage');
  const [accessScope, setAccessScope] = useState('public');
  const [customTitle, setCustomTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const [queue, setQueue] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    Promise.all([apiClient.get('/media/categories'), apiClient.get('/media/settings')])
      .then(([catRes, setRes]) => {
        setCategories(catRes?.data || []);
        setSettings(setRes?.data || null);
      })
      .catch(() => {});
  }, []);

  const maxBytes = (Number(settings?.max_file_size_mb) || 12) * 1024 * 1024;

  const processUploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setUploading(true);
    const initialQueue = files.map((file, idx) => ({
      localId: `${Date.now()}-${idx}`,
      file,
      name: file.name,
      size: file.size,
      mime: file.type,
      progress: 0,
      status: 'pending',
      error: null,
      asset: null,
    }));
    setQueue((prev) => [...initialQueue, ...prev]);

    for (const entry of initialQueue) {
      if (!MEDIA_ACCEPTED_MIMES.includes(entry.mime) && !/\.(jpe?g|png|webp|avif|svg)$/i.test(entry.name)) {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === entry.localId
              ? { ...q, status: 'failed', error: `Unsupported file type (${entry.mime || 'unknown'}). Allowed: JPEG, PNG, WebP, AVIF, SVG.` }
              : q
          )
        );
        continue;
      }

      if (entry.size > maxBytes) {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === entry.localId
              ? { ...q, status: 'failed', error: `File exceeds max configured upload size (${settings?.max_file_size_mb || 12} MB).` }
              : q
          )
        );
        continue;
      }

      setQueue((prev) => prev.map((q) => (q.localId === entry.localId ? { ...q, status: 'uploading' } : q)));

      try {
        const buffer = await entry.file.arrayBuffer();
        const titleToUse = customTitle.trim() || entry.name.replace(/\.[^/.]+$/, '');
        const res = await apiClient.post('/media/upload-raw', buffer, {
          headers: {
            'Content-Type': entry.mime || 'application/octet-stream',
            'x-file-name': encodeURIComponent(entry.name),
            'x-media-title': titleToUse,
            'x-media-alt': altText.trim() || titleToUse,
            'x-media-category': category || 'homepage',
            'x-media-scope': accessScope,
            'x-allow-duplicate': allowDuplicate ? 'true' : 'false',
          },
          onUploadProgress: (evt) => {
            if (evt.total) {
              const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
              setQueue((prev) => prev.map((q) => (q.localId === entry.localId ? { ...q, progress: pct } : q)));
            }
          },
        });

        setQueue((prev) =>
          prev.map((q) =>
            q.localId === entry.localId
              ? {
                  ...q,
                  progress: 100,
                  status: 'ready',
                  asset: res?.data || null,
                  deduplicated: Boolean(res?.data?.deduplicated),
                }
              : q
          )
        );
      } catch (err) {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === entry.localId
              ? { ...q, status: 'failed', error: err?.message || 'Upload validation or processing failed.' }
              : q
          )
        );
      }
    }
    setUploading(false);
    setNotice({ type: 'success', message: 'Upload queue finished processing.' });
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title="Upload Website Images"
        subtitle="Validated high-resolution image upload pipeline with automatic Sharp WebP/AVIF responsive variant generation and SHA-256 deduplication."
        actions={
          <div className="flex gap-2">
            <Link to="/admin/website/media/failed" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <FileWarning className="w-3.5 h-3.5 text-amber-600" /> View Failed Uploads
            </Link>
            <Link to="/admin/website/media/all" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
              <ImageIcon className="w-3.5 h-3.5" /> Media Library
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {/* Metadata Defaults */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
          <ShieldCheck className="w-4 h-4 text-blue-600" /> Upload Metadata & Security Scope
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Target Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="homepage">Homepage</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Access Scope</label>
            <select value={accessScope} onChange={(e) => setAccessScope(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="public">Public Website (CDN Cacheable)</option>
              <option value="private">Private Admin Only (Signed Access)</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Default Title (Optional)</label>
            <input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Auto-filled from filename" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Default Alt Text (Accessibility)</label>
            <input value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Concise descriptive alt text" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Optional caption for gallery/news display" className="flex-1 min-w-[260px] px-3 py-2 rounded-lg border border-slate-200" />
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
            <input type="checkbox" checked={allowDuplicate} onChange={(e) => setAllowDuplicate(e.target.checked)} />
            <span>Bypass SHA-256 Deduplication (Force Separate Asset)</span>
          </label>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          processUploadFiles(e.dataTransfer.files);
        }}
        className="bg-white rounded-2xl border-2 border-dashed border-blue-300 hover:border-blue-500 p-12 text-center space-y-3 transition-colors"
      >
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Upload className="w-6 h-6" />
        </div>
        <div className="text-base font-bold text-slate-900">Drag and drop images here, or browse from device</div>
        <p className="text-xs text-slate-500 max-w-lg mx-auto">
          Accepted formats: <strong>JPEG, PNG, WebP, AVIF, sanitized SVG</strong> (up to {settings?.max_file_size_mb || 12} MB).
          Magic-byte inspection blocks disguised executables and SVG scripts.
        </p>
        <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700">
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Processing Queue...' : 'Select Image Files'}</span>
          <input
            type="file"
            multiple
            accept={MEDIA_ACCEPTED_EXTENSIONS}
            onChange={(e) => processUploadFiles(e.target.files)}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      {/* Queue Output */}
      {queue.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Upload & Processing Queue</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {queue.map((item) => (
              <div key={item.localId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {item.asset?.variantUrls?.thumbnail ? (
                    <img
                      src={resolveMediaUrl(item.asset.variantUrls.thumbnail)}
                      alt={item.asset.title}
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                      {item.status === 'failed' ? (
                        <AlertCircle className="w-5 h-5 text-rose-500" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">
                      {item.name} <span className="font-normal text-slate-500">({formatBytes(item.size)})</span>
                    </div>
                    {item.status === 'failed' ? (
                      <div className="text-rose-600 font-semibold mt-0.5">{item.error}</div>
                    ) : item.status === 'ready' && item.asset ? (
                      <div className="text-emerald-700 font-semibold flex items-center gap-1.5 mt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {item.deduplicated ? 'Matched existing asset (deduplicated)' : 'Ready'} • {item.asset.width}x{item.asset.height}px •{' '}
                          {Object.keys(item.asset.variantUrls || {}).length} responsive variants
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1.5 w-48 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-blue-600 h-1.5 transition-all" style={{ width: `${item.progress}%` }} />
                      </div>
                    )}
                  </div>
                </div>

                {item.status === 'ready' && item.asset && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/website/media/details/${item.asset.id}`)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/website/media/editor/${item.asset.id}`)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                    >
                      <Crop className="w-3.5 h-3.5" /> Edit & Place on Homepage
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaUploadWorkspacePage;
