import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Crop,
  ExternalLink,
  FolderPlus,
  Grid,
  Image as ImageIcon,
  Info,
  List,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import { formatBytes, resolveMediaUrl } from '../../../../components/media/mediaUtils';

export const MediaGalleryBrowserPage = ({ mode = 'all' }) => {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [fileType, setFileType] = useState('');
  const [usageFilter, setUsageFilter] = useState(
    mode === 'unused' ? 'unused' : mode === 'homepage' ? 'homepage' : 'all'
  );
  const [minWidth, setMinWidth] = useState('');
  const [dateFrom, setDateFrom] = useState('');

  // Category creation state (for mode === 'categories')
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  useEffect(() => {
    setUsageFilter(mode === 'unused' ? 'unused' : mode === 'homepage' ? 'homepage' : 'all');
    setPage(1);
  }, [mode]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, catRes] = await Promise.all([
        apiClient.get('/media', {
          params: {
            search: search || undefined,
            category: category !== 'all' ? category : undefined,
            file_type: fileType || undefined,
            usage_filter: usageFilter,
            min_width: minWidth || undefined,
            date_from: dateFrom || undefined,
            page,
            limit: 24,
          },
        }),
        apiClient.get('/media/categories'),
      ]);
      setItems(listRes?.data?.items || []);
      setTotal(listRes?.data?.pagination?.total || 0);
      setCategories(catRes?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to fetch media assets.' });
    } finally {
      setLoading(false);
    }
  }, [search, category, fileType, usageFilter, minWidth, dateFrom, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSafeDelete = async (asset) => {
    try {
      await apiClient.delete(`/media/${asset.id}`);
      setNotice({ type: 'success', message: `Deleted "${asset.title}".` });
      loadData();
    } catch (err) {
      const usages = Array.isArray(err?.details) ? err.details : err?.details?.usages;
      if (usages?.length) {
        setNotice({
          type: 'error',
          message: `Cannot delete "${asset.title}": actively referenced in ${usages.map((u) => u.entity_id || u.entity_type).join(', ')}. Detach it first.`,
        });
      } else {
        setNotice({ type: 'error', message: err?.message || 'Delete blocked.' });
      }
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await apiClient.post('/media/categories', { name: newCatName.trim(), description: newCatDesc.trim() });
      setNewCatName('');
      setNewCatDesc('');
      setNotice({ type: 'success', message: 'Category created.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to create category.' });
    }
  };

  const handleDeleteCategory = async (cat) => {
    try {
      await apiClient.delete(`/media/categories/${cat.id}`);
      setNotice({ type: 'success', message: `Removed category "${cat.name}".` });
      if (category === cat.slug) setCategory('all');
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Cannot delete category.' });
    }
  };

  const metaByMode = {
    all: { title: 'All Images', subtitle: 'Search, filter, preview, edit, and organize every visual asset stored in the website media library.' },
    homepage: { title: 'Homepage Images', subtitle: 'Images actively bound to public homepage sections, hero banners, facilities, campus life, and footer.' },
    categories: { title: 'Image Categories', subtitle: 'Manage institutional media folders and browse categorized image collections.' },
    unused: { title: 'Unused Media Cleanup', subtitle: 'Images not referenced by any homepage draft, published section, or CMS entity — safe to remove.' },
  };

  const pageCount = Math.max(1, Math.ceil(total / 24));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={metaByMode[mode].title}
        subtitle={metaByMode[mode].subtitle}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {viewMode === 'grid' ? <List className="w-3.5 h-3.5" /> : <Grid className="w-3.5 h-3.5" />}
              <span>{viewMode === 'grid' ? 'List View' : 'Grid View'}</span>
            </button>
            <Link
              to="/admin/website/media/upload"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Images
            </Link>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {/* Categories Panel */}
      {mode === 'categories' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <form onSubmit={handleCreateCategory} className="flex flex-wrap items-end gap-2 text-xs">
            <div className="flex-1 min-w-[180px]">
              <label className="font-bold text-slate-700 block mb-1">New Category Name</label>
              <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Science Labs" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div className="flex-1 min-w-[220px]">
              <label className="font-bold text-slate-700 block mb-1">Description</label>
              <input value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Optional category notes" className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800">
              <FolderPlus className="w-3.5 h-3.5" /> Add Category
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${category === 'all' ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <div key={cat.id} className={`inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl text-xs font-semibold border ${category === cat.slug ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                <button type="button" onClick={() => setCategory(cat.slug)}>
                  {cat.name} ({cat.asset_count || 0})
                </button>
                {!cat.is_system && (
                  <button type="button" onClick={() => handleDeleteCategory(cat)} className="opacity-70 hover:opacity-100">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Multi-Facet Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search filename, title, alt text..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
          />
        </div>
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <select value={fileType} onChange={(e) => { setFileType(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="">All Formats</option>
          <option value="image/jpeg">JPEG</option>
          <option value="image/png">PNG</option>
          <option value="image/webp">WebP</option>
          <option value="image/avif">AVIF</option>
          <option value="image/svg+xml">SVG</option>
        </select>
        <select value={usageFilter} onChange={(e) => { setUsageFilter(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
          <option value="all">Any Usage</option>
          <option value="used">Used Anywhere</option>
          <option value="homepage">Homepage Active</option>
          <option value="unused">Unused Only</option>
        </select>
        <div className="flex gap-1.5">
          <input
            type="number"
            placeholder="Min Width px"
            value={minWidth}
            onChange={(e) => { setMinWidth(e.target.value); setPage(1); }}
            className="w-1/2 px-2 py-2 rounded-lg border border-slate-200"
          />
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="w-1/2 px-2 py-2 rounded-lg border border-slate-200"
          />
        </div>
      </div>

      {/* Results Grid / List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">Loading media items...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2 text-xs text-slate-500">
          <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-700">No images matched your current filters.</p>
          <Link to="/admin/website/media/upload" className="text-blue-600 font-semibold hover:underline inline-block">
            Upload a new image →
          </Link>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item) => {
            const thumb = resolveMediaUrl(item.variantUrls?.small || item.variantUrls?.thumbnail || item.variantUrls?.original || item.url);
            const usageCount = Number(item.usage_count || 0);
            return (
              <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="relative h-44 bg-slate-100 overflow-hidden group">
                    <img src={thumb} alt={item.alt_text || item.title} className="w-full h-full object-cover" />
                    <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${usageCount > 0 ? 'bg-emerald-600 text-white' : 'bg-slate-900/75 text-white'}`}>
                      {usageCount > 0 ? `Used (${usageCount})` : 'Unused'}
                    </span>
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-mono font-bold text-slate-700">
                      {item.mime_type?.split('/')[1]?.toUpperCase() || 'IMG'}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5 text-xs">
                    <h4 className="font-bold text-slate-900 truncate" title={item.title}>{item.title}</h4>
                    <div className="text-[11px] text-slate-500 truncate">{item.original_filename || item.file_name}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                      <span>{item.width || '?'}x{item.height || '?'}px</span>
                      <span>{formatBytes(item.file_size_bytes)}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      By {item.uploaded_by_name || 'Admin'} • {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/website/media/details/${item.id}`)}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-blue-600"
                  >
                    <Info className="w-3.5 h-3.5" /> Details
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/website/media/editor/${item.id}`)}
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                  >
                    <Crop className="w-3.5 h-3.5" /> Edit / Crop
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSafeDelete(item)}
                    className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700"
                    title={usageCount > 0 ? 'Asset is currently in use' : 'Delete asset'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="p-3">Preview & Name</th>
                <th className="p-3">Type</th>
                <th className="p-3">Dimensions</th>
                <th className="p-3">Size</th>
                <th className="p-3">Uploaded By</th>
                <th className="p-3">Usage</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const thumb = resolveMediaUrl(item.variantUrls?.thumbnail || item.url);
                const usageCount = Number(item.usage_count || 0);
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="p-3 flex items-center gap-2.5">
                      <img src={thumb} alt={item.title} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">{item.title}</div>
                        <div className="text-[11px] text-slate-500">{item.original_filename || item.file_name}</div>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-[11px]">{item.mime_type}</td>
                    <td className="p-3">{item.width || '?'}x{item.height || '?'}px</td>
                    <td className="p-3">{formatBytes(item.file_size_bytes)}</td>
                    <td className="p-3">{item.uploaded_by_name || 'Admin'}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${usageCount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {usageCount > 0 ? `${usageCount} active binding(s)` : 'Unused'}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button type="button" onClick={() => navigate(`/admin/website/media/details/${item.id}`)} className="text-slate-700 font-semibold hover:text-blue-600">
                        Details
                      </button>
                      <button type="button" onClick={() => navigate(`/admin/website/media/editor/${item.id}`)} className="text-blue-600 font-semibold hover:underline">
                        Edit
                      </button>
                      <button type="button" onClick={() => handleSafeDelete(item)} className="text-rose-600 font-semibold">
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600 bg-white rounded-xl border border-slate-200 px-4 py-2.5">
          <span>Showing page {page} of {pageCount} ({total} total assets)</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">
              Previous
            </button>
            <button type="button" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaGalleryBrowserPage;
