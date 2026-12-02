import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner } from '../ChairmanShared';

export const CmsMediaGalleryBranchesWorkspace = ({ mode = 'banners' }) => {
  const [notice, setNotice] = useState(null);
  const [items, setItems] = useState([]);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    badge_text: 'Admissions Open',
    image_url: '',
    cta_text: 'Apply Now',
    cta_url: '/admissions/apply',
    placement: 'hero',
    status: 'published',
  });
  const [albumForm, setAlbumForm] = useState({
    title: '',
    slug: '',
    category: 'Campus Life',
    description: '',
    cover_image_url: '',
    status: 'published',
  });
  const [docForm, setDocForm] = useState({
    title: '',
    slug: '',
    category: 'prospectus',
    description: '',
    file_url: '',
    academic_year: '2026-2027',
    file_size_label: 'PDF',
    status: 'published',
  });

  const loadData = useCallback(async () => {
    try {
      const endpoint =
        mode === 'banners'
          ? '/cms/banners'
          : mode === 'gallery'
          ? '/cms/albums'
          : mode === 'downloads'
          ? '/cms/documents'
          : mode === 'branches'
          ? '/cms/branches'
          : '/cms/faculty';
      const res = await apiClient.get(endpoint);
      setItems(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load data' });
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/banners', bannerForm);
      setNotice({ type: 'success', message: 'Banner published to website.' });
      setBannerForm({ title: '', subtitle: '', badge_text: 'Notice', image_url: '', cta_text: 'Learn More', cta_url: '/admissions', placement: 'hero', status: 'published' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to save banner' });
    }
  };

  const handleCreateAlbum = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/albums', albumForm);
      setNotice({ type: 'success', message: 'Gallery album created.' });
      setAlbumForm({ title: '', slug: '', category: 'Campus Life', description: '', cover_image_url: '', status: 'published' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to create album' });
    }
  };

  const handleCreateDoc = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/documents', docForm);
      setNotice({ type: 'success', message: 'Downloadable document published.' });
      setDocForm({ title: '', slug: '', category: 'prospectus', description: '', file_url: '', academic_year: '2026-2027', file_size_label: 'PDF', status: 'published' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to publish document' });
    }
  };

  const toggleBranchPublic = async (b) => {
    try {
      await apiClient.patch(`/cms/branches/${b.id}/public`, { show_on_website: !b.show_on_website });
      setNotice({ type: 'success', message: `Branch ${b.code} public visibility updated.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Update failed' });
    }
  };

  const toggleFacultyPublic = async (f) => {
    try {
      await apiClient.patch(`/cms/faculty/${f.id}/public`, { is_public_visible: !f.is_public_visible });
      setNotice({ type: 'success', message: `Updated public profile visibility for ${f.first_name} ${f.last_name}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Update failed' });
    }
  };

  const handleDelete = async (endpoint) => {
    try {
      await apiClient.delete(endpoint);
      setNotice({ type: 'success', message: 'Item deleted.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Delete blocked' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={
          mode === 'banners'
            ? 'Hero & Announcement Banners CMS'
            : mode === 'gallery'
            ? 'Gallery Albums Manager'
            : mode === 'downloads'
            ? 'Public Prospectus & Downloads CMS'
            : mode === 'branches'
            ? 'Public Academic Branches Showcase'
            : 'Public Faculty Directory Visibility'
        }
        subtitle="Control what appears publicly on the college website while keeping sensitive ERP records protected."
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {mode === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateBanner} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Create New Banner</h3>
            <input required placeholder="Banner Title *" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <textarea rows={2} placeholder="Subtitle" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <select value={bannerForm.placement} onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="hero">Hero Slide</option>
                <option value="announcement_bar">Top Announcement Bar</option>
                <option value="admissions">Admissions Callout</option>
                <option value="campus_banner">Campus Feature</option>
              </select>
              <select value={bannerForm.status} onChange={(e) => setBannerForm({ ...bannerForm, status: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <input placeholder="Image URL (optional)" value={bannerForm.image_url} onChange={(e) => setBannerForm({ ...bannerForm, image_url: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="CTA Label" value={bannerForm.cta_text} onChange={(e) => setBannerForm({ ...bannerForm, cta_text: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
              <input placeholder="CTA URL" value={bannerForm.cta_url} onChange={(e) => setBannerForm({ ...bannerForm, cta_url: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Save Banner</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {items.map((b) => (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700">{b.placement}</span>
                    <span className="text-xs font-semibold text-slate-900">{b.title}</span>
                    <span className="text-[11px] text-slate-500">({b.status})</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{b.subtitle}</p>
                </div>
                <button type="button" onClick={() => handleDelete(`/cms/banners/${b.id}`)} className="p-2 rounded bg-rose-50 text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'gallery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateAlbum} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Create Gallery Album</h3>
            <input
              required
              placeholder="Album Title *"
              value={albumForm.title}
              onChange={(e) => {
                const title = e.target.value;
                const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                setAlbumForm((prev) => ({ ...prev, title, slug: prev.slug || slug }));
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input required placeholder="Album Slug *" value={albumForm.slug} onChange={(e) => setAlbumForm({ ...albumForm, slug: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            <input placeholder="Category (Campus Life, Events, Labs)" value={albumForm.category} onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <input placeholder="Cover Image URL" value={albumForm.cover_image_url} onChange={(e) => setAlbumForm({ ...albumForm, cover_image_url: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <textarea rows={2} placeholder="Description" value={albumForm.description} onChange={(e) => setAlbumForm({ ...albumForm, description: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Create Album</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {items.map((a) => (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-sm text-slate-900">{a.title}</div>
                  <div className="text-xs text-slate-500">/gallery/{a.slug} • {a.category} • {a.media_count || 0} media items</div>
                </div>
                <button type="button" onClick={() => handleDelete(`/cms/albums/${a.id}`)} className="p-2 rounded bg-rose-50 text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'downloads' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateDoc} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900">Publish Downloadable Document</h3>
            <input
              required
              placeholder="Document Title *"
              value={docForm.title}
              onChange={(e) => {
                const title = e.target.value;
                const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                setDocForm((prev) => ({ ...prev, title, slug: prev.slug || slug }));
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <input required placeholder="Slug *" value={docForm.slug} onChange={(e) => setDocForm({ ...docForm, slug: e.target.value })} className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              <select value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
                <option value="prospectus">Prospectus</option>
                <option value="academic_calendar">Academic Calendar</option>
                <option value="syllabus">Syllabus</option>
                <option value="scholarship_form">Scholarship Form</option>
                <option value="circular">Circular</option>
              </select>
              <input placeholder="Academic Year" value={docForm.academic_year} onChange={(e) => setDocForm({ ...docForm, academic_year: e.target.value })} className="px-3 py-2 text-xs rounded-lg border border-slate-300" />
            </div>
            <input required placeholder="Document File / URL *" value={docForm.file_url} onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300" />
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">Publish Document</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {items.map((d) => (
              <div key={d.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-sm text-slate-900">{d.title}</div>
                  <div className="text-xs text-slate-500">{d.category} • {d.academic_year} • {d.download_count || 0} downloads</div>
                </div>
                <button type="button" onClick={() => handleDelete(`/cms/documents/${d.id}`)} className="p-2 rounded bg-rose-50 text-rose-700">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'branches' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {items.map((b) => (
            <div key={b.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900">{b.code} — {b.display_name || b.name}</div>
                <div className="text-xs text-slate-500">Public slug: /academics/branches/{b.public_slug || b.code?.toLowerCase()}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleBranchPublic(b)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  b.show_on_website ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-300'
                }`}
              >
                {b.show_on_website ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {b.show_on_website ? 'Shown on Website' : 'Hidden from Website'}
              </button>
            </div>
          ))}
        </div>
      )}

      {mode === 'faculty' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <p className="text-xs text-slate-600">Only faculty toggled to &quot;Visible on Public Directory&quot; appear at <code>/faculty</code>. Phone numbers, emails, addresses, and salary are strictly omitted on public APIs.</p>
          {items.map((f) => (
            <div key={f.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900">{f.first_name} {f.last_name} ({f.employee_code})</div>
                <div className="text-xs text-slate-500">{f.designation} • {f.department_name || 'Department'}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleFacultyPublic(f)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  f.is_public_visible ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-300'
                }`}
              >
                {f.is_public_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {f.is_public_visible ? 'Publicly Visible' : 'Hidden'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CmsMediaGalleryBranchesWorkspace;
