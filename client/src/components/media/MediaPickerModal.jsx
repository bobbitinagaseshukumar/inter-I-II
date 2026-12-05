import React, { useCallback, useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Search, Sliders, Upload, X } from 'lucide-react';
import apiClient from '../../api/client';
import { formatBytes, MEDIA_ACCEPTED_EXTENSIONS, resolveMediaUrl } from './mediaUtils';
import MediaImageEditor from './MediaImageEditor';

/**
 * Reusable Modal for picking an existing Media Library asset, uploading a new image
 * directly into the Media Library, or cropping/editing before applying it to a Homepage Section or Footer.
 */
export const MediaPickerModal = ({
  open,
  onClose,
  sectionKey = 'hero',
  fieldKey = 'imageUrl',
  entityId = null,
  title = 'Select or Edit Website Image',
  onSelectMedia,
}) => {
  const [tab, setTab] = useState('library'); // 'library' | 'upload' | 'editor'
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [categories, setCategories] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [fitMode, setFitMode] = useState('cover');
  const [focalPoint, setFocalPoint] = useState({ x: 50, y: 50 });
  const [altText, setAltText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const loadLibrary = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const [assetsRes, catRes] = await Promise.all([
        apiClient.get('/media', { params: { search: search || undefined, category: category !== 'all' ? category : undefined, limit: 36 } }),
        apiClient.get('/media/categories'),
      ]);
      setItems(assetsRes?.data?.items || []);
      setCategories(catRes?.data || []);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to load media library');
    } finally {
      setLoading(false);
    }
  }, [open, search, category]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleOpenAssetDetails = async (asset) => {
    setSelectedAsset(asset);
    setAltText(asset.alt_text || asset.title || '');
    setFocalPoint(asset.default_focal_point || { x: 50, y: 50 });
    try {
      const res = await apiClient.get(`/media/${asset.id}`);
      if (res?.data) {
        setSelectedAsset(res.data);
      }
    } catch {
      // ignore fallback to list item
    }
  };

  const handleDirectUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    setUploadPct(0);
    try {
      const buf = await file.arrayBuffer();
      const res = await apiClient.post('/media/upload-raw', buf, {
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name),
          'x-media-title': file.name.replace(/\.[^/.]+$/, ''),
          'x-media-alt': file.name.replace(/\.[^/.]+$/, ''),
          'x-media-category': category !== 'all' ? category : sectionKey,
          'x-media-scope': 'public',
        },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadPct(Math.round((evt.loaded / evt.total) * 100));
        },
      });
      const created = res?.data;
      await loadLibrary();
      if (created) {
        await handleOpenAssetDetails(created);
        setTab('editor');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Upload failed validation.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmSelection = () => {
    if (!selectedAsset) return;
    const primaryUrl =
      selectedAsset.variantUrls?.large ||
      selectedAsset.variantUrls?.medium ||
      selectedAsset.variantUrls?.original ||
      selectedAsset.url ||
      '';
    onSelectMedia?.({
      mediaAssetId: selectedAsset.id,
      mediaVersionId: selectedAsset.current_version_id,
      url: primaryUrl,
      variantUrls: selectedAsset.variantUrls || {},
      fitMode,
      focalPoint,
      altText: altText || selectedAsset.alt_text || selectedAsset.title,
      loadingPriority: sectionKey === 'hero' ? 'eager' : 'lazy',
      asset: selectedAsset,
    });
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-[11px] text-slate-500">
              Target: <span className="font-mono font-semibold text-blue-600">{sectionKey}</span> ({fieldKey})
            </p>
          </div>
          <div className="flex items-center gap-2">
            {[
              { id: 'library', label: 'Browse Media', icon: ImageIcon },
              { id: 'upload', label: 'Upload New', icon: Upload },
              ...(selectedAsset ? [{ id: 'editor', label: 'Crop & Preview', icon: Sliders }] : []),
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            ))}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-50 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {tab === 'library' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search images by title, filename, or alt text..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name} ({c.asset_count || 0})
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="p-12 text-center text-xs text-slate-500">Loading Media Library...</div>
              ) : items.length === 0 ? (
                <div className="p-12 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
                  No images found. Switch to "Upload New" to add one.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {items.map((item) => {
                    const isSelected = selectedAsset?.id === item.id;
                    const thumbUrl = resolveMediaUrl(
                      item.variantUrls?.thumbnail || item.variantUrls?.small || item.variantUrls?.original || item.url
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleOpenAssetDetails(item)}
                        className={`text-left rounded-xl overflow-hidden border bg-white transition-all ${
                          isSelected ? 'ring-2 ring-blue-600 border-blue-600 shadow-md' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="aspect-square bg-slate-100 overflow-hidden relative">
                          <img src={thumbUrl} alt={item.alt_text || item.title} className="w-full h-full object-cover" />
                          {isSelected && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <div className="text-[11px] font-bold text-slate-800 truncate">{item.title}</div>
                          <div className="text-[10px] text-slate-500">
                            {item.width || '?'}x{item.height || '?'} • {formatBytes(item.file_size_bytes)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'upload' && (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-12 text-center space-y-3">
              <Upload className="w-10 h-10 text-blue-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900">Upload High-Resolution Website Media</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Supports JPEG, PNG, WebP, AVIF, and sanitized SVG up to configured size limit. Responsive variants are generated automatically.
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer hover:bg-blue-700">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? `Uploading (${uploadPct}%)...` : 'Choose Image File'}</span>
                <input type="file" accept={MEDIA_ACCEPTED_EXTENSIONS} onChange={handleDirectUpload} disabled={uploading} className="hidden" />
              </label>
              {uploading && (
                <div className="max-w-xs mx-auto bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div className="bg-blue-600 h-2 transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
              )}
            </div>
          )}

          {tab === 'editor' && selectedAsset && (
            <MediaImageEditor
              asset={selectedAsset}
              initialSectionKey={sectionKey}
              initialFieldKey={fieldKey}
              initialEntityId={entityId}
              onAssetUpdated={(updated) => {
                setSelectedAsset(updated);
                loadLibrary();
              }}
              onAppliedToSection={() => {
                loadLibrary();
                onSelectMedia?.({
                  mediaAssetId: selectedAsset.id,
                  mediaVersionId: selectedAsset.current_version_id,
                  url: selectedAsset.variantUrls?.large || selectedAsset.variantUrls?.original || selectedAsset.url,
                  variantUrls: selectedAsset.variantUrls || {},
                  fitMode,
                  focalPoint,
                  altText: altText || selectedAsset.alt_text || selectedAsset.title,
                  appliedDirectly: true,
                  asset: selectedAsset,
                });
              }}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {selectedAsset ? (
              <>
                <span className="font-bold text-slate-900">Selected: {selectedAsset.title}</span>
                <select
                  value={fitMode}
                  onChange={(e) => setFitMode(e.target.value)}
                  className="px-2 py-1 rounded border border-slate-200 bg-white"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                </select>
                <input
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Alt text"
                  className="px-2.5 py-1 rounded border border-slate-200 w-52"
                />
              </>
            ) : (
              <span className="text-slate-500">Pick an image from the grid to bind it.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {selectedAsset && tab !== 'editor' && (
              <button
                type="button"
                onClick={() => setTab('editor')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Crop & Resize First
              </button>
            )}
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700">
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedAsset}
              onClick={handleConfirmSelection}
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              Use Selected Image
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MediaPickerModal;
