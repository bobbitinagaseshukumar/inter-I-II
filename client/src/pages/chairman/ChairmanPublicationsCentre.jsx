import React, { useState, useEffect, useCallback } from 'react';
import { Award, Plus, Globe, EyeOff, Image as ImageIcon, Video, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner, FilePickerButton } from './ChairmanShared';
import { PublicationsHubTab } from '../superadmin/tabs/PublicationsHubTab';
import { useSettings } from '../../context/SettingsContext';

export const ChairmanPublicationsCentre = ({ mode = 'toppers' }) => {
  const { refreshSettings } = useSettings();
  const [notice, setNotice] = useState(null);
  const [toppers, setToppers] = useState([]);
  const [mediaList, setMediaList] = useState([]);
  const [loading, setLoading] = useState(false);

  const [showTopperForm, setShowTopperForm] = useState(false);
  const [topperForm, setTopperForm] = useState({
    id: null,
    student_name: '',
    academic_year_label: '2025-2026',
    branch_name: 'MPC',
    exam_name: 'BIE Board / IIT-JEE',
    rank_title: '',
    marks_obtained: '',
    percentage: '',
    photo_url: '',
    certificate_url: '',
    testimonial: '',
    is_featured: true,
    is_published: true,
  });

  const [showMediaForm, setShowMediaForm] = useState(false);
  const [mediaForm, setMediaForm] = useState({
    title: '',
    media_type: 'image',
    category: 'Campus Life',
    media_url: '',
    alt_text: '',
    caption: '',
    is_published: true,
  });

  const loadToppers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/chairman-control/toppers');
      if (res?.success) setToppers(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/chairman-control/media');
      if (res?.success) setMediaList(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'toppers') loadToppers();
    if (mode === 'gallery') loadGallery();
  }, [mode, loadToppers, loadGallery]);

  const handleSaveTopper = async (e) => {
    e.preventDefault();
    try {
      if (topperForm.id) {
        await apiClient.patch(`/chairman-control/toppers/${topperForm.id}`, topperForm);
        setNotice({ type: 'success', message: `Topper "${topperForm.student_name}" updated.` });
      } else {
        await apiClient.post('/chairman-control/toppers', topperForm);
        setNotice({ type: 'success', message: `Topper "${topperForm.student_name}" added and ready for homepage.` });
      }
      setShowTopperForm(false);
      setTopperForm({ id: null, student_name: '', academic_year_label: '2025-2026', branch_name: 'MPC', exam_name: 'BIE Board / IIT-JEE', rank_title: '', marks_obtained: '', percentage: '', photo_url: '', certificate_url: '', testimonial: '', is_featured: true, is_published: true });
      await loadToppers();
      refreshSettings?.();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save topper.' });
    }
  };

  const toggleTopperPublish = async (t) => {
    await apiClient.patch(`/chairman-control/toppers/${t.id}`, { is_published: !t.is_published });
    setNotice({ type: 'success', message: `"${t.student_name}" ${!t.is_published ? 'published to' : 'hidden from'} public website.` });
    await loadToppers();
  };

  const handleSaveMedia = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/chairman-control/media', { ...mediaForm, placement: 'gallery' });
      setNotice({ type: 'success', message: `Gallery media "${mediaForm.title}" uploaded cleanly.` });
      setShowMediaForm(false);
      setMediaForm({ title: '', media_type: 'image', category: 'Campus Life', media_url: '', alt_text: '', caption: '', is_published: true });
      await loadGallery();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to upload media.' });
    }
  };

  const handleDeleteMedia = async (id) => {
    await apiClient.delete(`/chairman-control/media/${id}`);
    setNotice({ type: 'success', message: 'Media removed from gallery.' });
    await loadGallery();
  };

  if (mode === 'achievements' || mode === 'news') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="College Publications • Part 16"
          title={mode === 'achievements' ? 'Achievements & Institutional Recognition' : 'News, Events & Academic Dispatches'}
          subtitle="Create, pin, schedule, publish, or unpublish official college news, student achievements, events, and holiday notices."
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <PublicationsHubTab showNotification={(msg, type) => setNotice({ message: msg, type })} />
        </div>
      </div>
    );
  }

  if (mode === 'gallery') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="College Publications • Part 16"
          title="Campus Photo & Video Gallery"
          subtitle="Upload event photographs and videos from computer or mobile devices, add captions, and publish directly to the public website gallery."
          actions={
            <button type="button" onClick={() => setShowMediaForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              <Plus className="w-4 h-4" /> Upload Photo / Video
            </button>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {showMediaForm && (
          <form onSubmit={handleSaveMedia} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">Upload Gallery Photo or Video</h2>
              <button type="button" onClick={() => setShowMediaForm(false)} className="text-slate-500">Cancel</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div><label className="font-semibold text-slate-700 block mb-1">Title *</label><input required value={mediaForm.title} onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Media Type</label>
                <select value={mediaForm.media_type} onChange={(e) => setMediaForm({ ...mediaForm, media_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                  <option value="image">Photograph / Image</option>
                  <option value="video">Campus Video</option>
                </select>
              </div>
              <div><label className="font-semibold text-slate-700 block mb-1">Category</label><input value={mediaForm.category} onChange={(e) => setMediaForm({ ...mediaForm, category: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              <div><label className="font-semibold text-slate-700 block mb-1">Alt Text / Caption</label><input value={mediaForm.caption} onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value, alt_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input placeholder="Paste direct URL or pick file below *" required value={mediaForm.media_url} onChange={(e) => setMediaForm({ ...mediaForm, media_url: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
              <FilePickerButton
                label="Choose Image/Video File"
                accept="image/*,video/*"
                maxMb={5}
                onFileLoaded={(res) => {
                  if (res?.error) setNotice({ type: 'error', message: res.error });
                  else if (res?.dataUrl) setMediaForm({ ...mediaForm, media_url: res.dataUrl, title: mediaForm.title || res.name });
                }}
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Publish to Gallery</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? (
            <div className="col-span-4 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading campus media gallery...</div>
          ) : mediaList.length === 0 ? (
            <div className="col-span-4 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No gallery media uploaded yet. Upload your first campus photo or video above.</div>
          ) : mediaList.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
              <div>
                <div className="h-40 bg-slate-100 overflow-hidden">
                  {m.media_type === 'video' ? (
                    <video src={m.media_url} controls className="w-full h-full object-cover" />
                  ) : (
                    <img src={m.media_url} alt={m.alt_text || m.title} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 uppercase">
                    {m.media_type === 'video' ? <Video className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                    <span>{m.category || 'Campus'}</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1 truncate">{m.title}</div>
                  {m.caption && <div className="text-slate-500 text-[11px] truncate">{m.caption}</div>}
                </div>
              </div>
              <div className="px-3.5 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className={m.is_published ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>{m.is_published ? 'Published' : 'Hidden'}</span>
                <button type="button" onClick={() => handleDeleteMedia(m.id)} className="text-rose-600 hover:underline inline-flex items-center gap-1 font-semibold">
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="College Publications • Part 16"
        title="Rank Holders & Toppers Showcase Control"
        subtitle="Add official board & competitive exam rank holders with photos, marks, testimonials, and instant website publishing control."
        actions={
          <button
            type="button"
            onClick={() => {
              setTopperForm({ id: null, student_name: '', academic_year_label: '2025-2026', branch_name: 'MPC', exam_name: 'BIE Board / IIT-JEE', rank_title: '', marks_obtained: '', percentage: '', photo_url: '', certificate_url: '', testimonial: '', is_featured: true, is_published: true });
              setShowTopperForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Topper / Rank Holder
          </button>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showTopperForm && (
        <form onSubmit={handleSaveTopper} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">{topperForm.id ? 'Edit Topper' : 'Publish Topper / Rank Holder'}</h2>
            <button type="button" onClick={() => setShowTopperForm(false)} className="text-slate-500">Cancel</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label className="font-semibold text-slate-700 block mb-1">Student Full Name *</label><input required value={topperForm.student_name} onChange={(e) => setTopperForm({ ...topperForm, student_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Academic Year</label><input value={topperForm.academic_year_label} onChange={(e) => setTopperForm({ ...topperForm, academic_year_label: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Branch / Stream</label><input value={topperForm.branch_name} onChange={(e) => setTopperForm({ ...topperForm, branch_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Exam Name</label><input value={topperForm.exam_name} onChange={(e) => setTopperForm({ ...topperForm, exam_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Rank / Distinction</label><input placeholder="State Rank 1 / AIR 14" value={topperForm.rank_title} onChange={(e) => setTopperForm({ ...topperForm, rank_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Marks Obtained</label><input placeholder="992 / 1000" value={topperForm.marks_obtained} onChange={(e) => setTopperForm({ ...topperForm, marks_obtained: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Percentage</label><input placeholder="99.2" value={topperForm.percentage} onChange={(e) => setTopperForm({ ...topperForm, percentage: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Quote / Testimonial</label><input value={topperForm.testimonial} onChange={(e) => setTopperForm({ ...topperForm, testimonial: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input placeholder="Topper Portrait Photo URL" value={topperForm.photo_url} onChange={(e) => setTopperForm({ ...topperForm, photo_url: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
            <FilePickerButton
              label="Upload Portrait Photo"
              accept="image/*"
              onFileLoaded={(res) => res?.dataUrl && setTopperForm({ ...topperForm, photo_url: res.dataUrl })}
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Topper</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          <div className="col-span-4 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading toppers showcase...</div>
        ) : toppers.length === 0 ? (
          <div className="col-span-4 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No toppers saved in registry yet. Add your first rank holder above to publish on the website.</div>
        ) : toppers.map((t) => (
          <div key={t.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs text-center flex flex-col justify-between gap-3">
            <div>
              <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border-2 border-blue-500 bg-slate-100 flex items-center justify-center">
                {t.photo_url ? <img src={t.photo_url} alt={t.student_name} className="w-full h-full object-cover" /> : <Award className="w-6 h-6 text-blue-600" />}
              </div>
              <div className="text-[10px] font-bold uppercase text-blue-600 mt-2">{t.academic_year_label} • {t.branch_name}</div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">{t.student_name}</div>
              <div className="text-xs text-slate-500">{t.exam_name}</div>
              <div className="mt-2 py-1 px-2 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-xs">
                {t.rank_title || t.marks_obtained} {t.percentage ? `(${t.percentage}%)` : ''}
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-100 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => { setTopperForm(t); setShowTopperForm(true); }}
                className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => toggleTopperPublish(t)}
                className="px-2.5 py-1 rounded border border-slate-200 text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1"
              >
                {t.is_published ? <EyeOff className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                <span>{t.is_published ? 'Unpublish' : 'Publish'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChairmanPublicationsCentre;
