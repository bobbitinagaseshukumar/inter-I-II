import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';

const SECTION_ROUTES = {
  hero: '/admin/website/homepage/hero',
  principal_message: '/admin/website/homepage/principal-message',
  chairman_message: '/admin/website/homepage/chairman-message',
  vision_mission: '/admin/website/homepage/vision-mission',
  about: '/admin/website/homepage/introduction',
  stats: '/admin/website/homepage/statistics',
  branches: '/admin/website/homepage/programs',
  faculty_highlights: '/admin/website/homepage/faculty-spotlight',
  student_features: '/admin/website/homepage/student-features',
  facilities: '/admin/website/homepage/facilities',
  gallery: '/admin/website/homepage/gallery',
  events: '/admin/website/homepage/events',
  calendar: '/admin/website/homepage/calendar',
  quick_resources: '/admin/website/homepage/resources',
  campus_life: '/admin/website/homepage/campus-life',
  portal_quick_links: '/admin/website/homepage/portal-links',
  faq: '/admin/website/homepage/faq',
  news: '/admin/website/homepage/news-placement',
  achievements: '/admin/website/homepage/achievements',
  reviews: '/admin/website/homepage/testimonials',
  admission_info: '/admin/website/homepage/admission-info',
  admissions_cta: '/admin/website/homepage/admission-cta',
  newsletter: '/admin/website/homepage/newsletter',
  contact_cta: '/admin/website/homepage/campus-visit',
};

export const HomepageSectionManagerPage = () => {
  const [draftState, setDraftState] = useState(null);
  const [sectionTypes, setSectionTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [draggedKey, setDraggedKey] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSection, setNewSection] = useState({
    section_key: '',
    section_type: 'custom',
    display_name: '',
    heading: '',
    subheading: '',
    layout_style: 'grid',
    max_items: 4,
    is_visible: true,
    save_as_draft: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, typesRes] = await Promise.all([
        apiClient.get('/cms/homepage/draft'),
        apiClient.get('/cms/homepage/section-types').catch(() => ({ data: [] })),
      ]);
      setDraftState(res?.data || null);
      if (Array.isArray(typesRes?.data)) setSectionTypes(typesRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load section manager' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sections = draftState?.sections || [];
  const filtered = sections.filter(
    (s) =>
      !search.trim() ||
      s.display_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.section_key?.toLowerCase().includes(search.toLowerCase())
  );

  const persistOrder = async (orderedKeys) => {
    try {
      await apiClient.patch('/cms/homepage-sections/reorder', {
        ordered_keys: orderedKeys,
        save_as_draft: true,
      });
      setNotice({ type: 'success', message: 'Section order staged in draft. Click Publish Live when ready.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Reorder failed' });
    }
  };

  const handleMove = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const keys = sections.map((s) => s.section_key);
    const [moved] = keys.splice(index, 1);
    keys.splice(target, 0, moved);
    persistOrder(keys);
  };

  const handleDrop = (targetKey) => {
    if (!draggedKey || draggedKey === targetKey) return;
    const keys = sections.map((s) => s.section_key);
    const fromIdx = keys.indexOf(draggedKey);
    const toIdx = keys.indexOf(targetKey);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = keys.splice(fromIdx, 1);
    keys.splice(toIdx, 0, moved);
    setDraggedKey(null);
    persistOrder(keys);
  };

  const handleToggleVisibility = async (sec) => {
    try {
      await apiClient.patch(`/cms/homepage-sections/${sec.section_key}`, {
        is_visible: !sec.is_visible,
        save_as_draft: true,
      });
      setNotice({ type: 'success', message: `Staged "${sec.display_name}" as ${!sec.is_visible ? 'Visible' : 'Hidden'} in draft.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to toggle section' });
    }
  };

  const handleDuplicate = async (sec) => {
    try {
      await apiClient.post(`/cms/homepage-sections/${sec.section_key}/duplicate`);
      setNotice({ type: 'success', message: `Duplicated "${sec.display_name}" into draft.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Duplicate failed' });
    }
  };

  const handleDelete = async (sec) => {
    if (!window.confirm(`Permanently delete section "${sec.display_name}" (${sec.section_key})?`)) return;
    try {
      await apiClient.delete(`/cms/homepage-sections/${sec.section_key}`);
      setNotice({ type: 'success', message: `Deleted section "${sec.display_name}".` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Cannot delete section' });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/cms/homepage-sections', newSection);
      setNotice({ type: 'success', message: `Created "${newSection.display_name}" in draft.` });
      setShowAddModal(false);
      setNewSection({
        section_key: '',
        section_type: 'custom',
        display_name: '',
        heading: '',
        subheading: '',
        layout_style: 'grid',
        max_items: 4,
        is_visible: true,
        save_as_draft: true,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Failed to add section' });
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Section Architecture"
        title="Homepage Section Manager"
        subtitle="Add, duplicate, remove, show/hide, and drag-and-drop reorder homepage sections. Edit each section in its dedicated page."
        actions={
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Add Homepage Section
          </button>
        }
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} />

      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">Drag rows by the handle or use Up/Down arrows to reorder homepage position.</div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter sections..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading homepage sections...</div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((sec) => {
              const globalIdx = sections.findIndex((s) => s.section_key === sec.section_key);
              return (
                <div
                  key={sec.section_key}
                  draggable={!search.trim()}
                  onDragStart={() => setDraggedKey(sec.section_key)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDrop(sec.section_key)}
                  className={`p-4 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    draggedKey === sec.section_key ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 cursor-grab text-slate-400 hover:text-slate-600" title="Drag to reorder">
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          #{globalIdx + 1}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {sec.section_key}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{sec.display_name}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${sec.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {sec.is_visible ? 'Visible' : 'Hidden'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${sec.has_draft ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                          {sec.has_draft ? 'Draft' : 'Published'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {sec.heading || 'No heading'} • Updated {sec.updated_at ? new Date(sec.updated_at).toLocaleDateString() : '—'} by {sec.updated_by_name || 'System'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-xs">
                    <button type="button" disabled={globalIdx <= 0} onClick={() => handleMove(globalIdx, -1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35" title="Move Up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={globalIdx >= sections.length - 1} onClick={() => handleMove(globalIdx, 1)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-35" title="Move Down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      to={SECTION_ROUTES[sec.section_key] || `/admin/website/homepage/section/${sec.section_key}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </Link>
                    <button type="button" onClick={() => handleToggleVisibility(sec)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700">
                      {sec.is_visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {sec.is_visible ? 'Hide' : 'Show'}
                    </button>
                    <button type="button" onClick={() => handleDuplicate(sec)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700" title="Duplicate Section">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {sec.section_key !== 'hero' && (
                      <button type="button" onClick={() => handleDelete(sec)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold" title="Delete Section">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-[1500] bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Add New Homepage Section</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Display Name *</label>
                <input
                  required
                  value={newSection.display_name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
                    setNewSection((prev) => ({ ...prev, display_name: name, section_key: prev.section_key || key }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Section Key *</label>
                <input
                  required
                  value={newSection.section_key}
                  onChange={(e) => setNewSection({ ...newSection, section_key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Section Template Type</label>
                <select value={newSection.section_type} onChange={(e) => setNewSection({ ...newSection, section_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  {sectionTypes.length > 0 ? (
                    sectionTypes.map((st) => (
                      <option key={st.type} value={st.type}>
                        {st.label} ({st.category})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="custom">Custom Content Block Builder</option>
                      <option value="principal_message">Principal&apos;s Welcome Message</option>
                      <option value="chairman_message">Chairman&apos;s Message</option>
                      <option value="vision_mission">Vision, Mission & Core Values</option>
                      <option value="stats">Statistics Strip</option>
                      <option value="student_features">Features Grid</option>
                      <option value="facilities">Facilities Cards</option>
                      <option value="faq">FAQ Section</option>
                      <option value="admissions_cta">Call-To-Action Banner</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Layout Style</label>
                <select value={newSection.layout_style} onChange={(e) => setNewSection({ ...newSection, layout_style: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="grid">Grid</option>
                  <option value="split">Split</option>
                  <option value="banner">Banner</option>
                  <option value="list">List</option>
                </select>
              </div>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Public Heading</label>
              <input value={newSection.heading} onChange={(e) => setNewSection({ ...newSection, heading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Public Subheading</label>
              <textarea rows={2} value={newSection.subheading} onChange={(e) => setNewSection({ ...newSection, subheading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Create Section in Draft</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default HomepageSectionManagerPage;
