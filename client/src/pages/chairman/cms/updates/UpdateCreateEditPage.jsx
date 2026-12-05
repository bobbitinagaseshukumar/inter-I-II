import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, Clock, Image as ImageIcon, Rocket, Save } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';
import MediaPickerModal from '../../../../components/media/MediaPickerModal';

const CATEGORIES = [
  'General News',
  'Circular',
  'Examination',
  'Results',
  'Admission',
  'Academic',
  'Events',
  'Holiday',
  'Emergency',
  'Sports',
  'Achievement',
  'Important Notice',
];

export const UpdateCreateEditPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    title: '',
    short_description: '',
    content: '',
    category: 'General News',
    priority: 'Normal',
    media_asset_id: null,
    image_url: '',
    destination_type: 'modal',
    destination: '',
    action_button_text: 'View Details',
    attachment_url: '',
    audience_type: 'public',
    publication_status: 'draft',
    is_featured: false,
    is_pinned: false,
    is_visible: true,
    scheduled_at: '',
    expires_at: '',
    send_notifications: false,
  });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiClient
      .get(`/homepage-updates/${id}`)
      .then((res) => {
        const d = res?.data;
        if (!d) return;
        setForm({
          title: d.title || '',
          short_description: d.short_description || '',
          content: d.content || '',
          category: d.category || 'General News',
          priority: d.priority || 'Normal',
          media_asset_id: d.media_asset_id || null,
          image_url: d.resolved_image_url || d.image_url || '',
          destination_type: d.destination_type || 'modal',
          destination: d.destination || '',
          action_button_text: d.action_button_text || 'View Details',
          attachment_url: d.attachment_url || '',
          audience_type: d.audience_type || 'public',
          publication_status: d.publication_status || 'draft',
          is_featured: Boolean(d.is_featured),
          is_pinned: Boolean(d.is_pinned),
          is_visible: d.is_visible !== false,
          scheduled_at: d.scheduled_at ? new Date(d.scheduled_at).toISOString().slice(0, 16) : '',
          expires_at: d.expires_at ? new Date(d.expires_at).toISOString().slice(0, 16) : '',
          send_notifications: false,
        });
        setHistory(d.history || []);
      })
      .catch((err) => setNotice({ type: 'error', message: err?.message || 'Unable to load update record.' }))
      .finally(() => setLoading(false));
  }, [id]);

  const submitWithStatus = async (targetStatus) => {
    if (!form.title.trim()) {
      setNotice({ type: 'error', message: 'Title is required.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        publication_status: targetStatus,
        scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      };
      if (isEdit) {
        await apiClient.patch(`/homepage-updates/${id}`, payload);
        setNotice({ type: 'success', message: `Saved update (${targetStatus}).` });
      } else {
        const res = await apiClient.post('/homepage-updates', payload);
        setNotice({ type: 'success', message: `Created update (${targetStatus}).` });
        if (res?.data?.id) {
          navigate(`/admin/website/updates/edit/${res.data.id}`);
        }
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={isEdit ? 'Edit Homepage Update' : 'Create New Homepage Update'}
        subtitle="Author an official notice, examination dispatch, holiday alert, or news highlight with full Media Library, scheduling, and destination support."
        actions={
          <Link to="/admin/website/updates/all" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Updates
          </Link>
        }
      />

      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading editor...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="font-bold text-slate-700 block mb-1">Update Headline / Ticker Title *</label>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Second-Year Board Practical Examinations Timetable Released"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 font-semibold"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Priority Level</label>
              <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
                <option value="Emergency">Emergency (Chairman Only)</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Audience Visibility</label>
              <select value={form.audience_type} onChange={(e) => setForm((f) => ({ ...f, audience_type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="public">Public Website Visitors</option>
                <option value="students_parents">Students & Parents</option>
                <option value="internal">Internal Only (Hidden from Public Ticker)</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="font-bold text-slate-700 block mb-1">Short Description (Shown in Cards & Modal)</label>
              <textarea rows={2} value={form.short_description} onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>

            <div className="sm:col-span-3">
              <label className="font-bold text-slate-700 block mb-1">Full Announcement Body</label>
              <textarea rows={4} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Click Behavior / Destination Type</label>
              <select value={form.destination_type} onChange={(e) => setForm((f) => ({ ...f, destination_type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="modal">Open Update Details Modal</option>
                <option value="internal">Internal Page (/admissions, /events...)</option>
                <option value="login">Student / Parent Login Portal</option>
                <option value="document">Open Document / PDF Attachment</option>
                <option value="external">External URL</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Destination Path or URL</label>
              <input value={form.destination} onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))} placeholder="/announcements or https://..." className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Action Button Label</label>
              <input value={form.action_button_text} onChange={(e) => setForm((f) => ({ ...f, action_button_text: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>

            <div className="sm:col-span-2 flex items-end gap-2">
              <div className="flex-1">
                <label className="font-bold text-slate-700 block mb-1">Optional Image URL (Media Library Integrated)</label>
                <input value={form.image_url} onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <button type="button" onClick={() => setMediaOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700">
                <ImageIcon className="w-3.5 h-3.5" /> Pick Media
              </button>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Optional Attachment PDF URL</label>
              <input value={form.attachment_url} onChange={(e) => setForm((f) => ({ ...f, attachment_url: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Schedule Publication At</label>
              <input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm((f) => ({ ...f, scheduled_at: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Auto-Expire At</label>
              <input type="datetime-local" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-5">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm((f) => ({ ...f, is_pinned: e.target.checked }))} />
                <span>Pin First</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))} />
                <span>Featured</span>
              </label>
            </div>
          </div>

          {/* Optional Explicit Notification Dispatch */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={form.send_notifications}
              onChange={(e) => setForm((f) => ({ ...f, send_notifications: e.target.checked }))}
              className="mt-0.5"
            />
            <div>
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-600" /> Dispatch Portal In-App Notification Upon Publish (Optional)
              </div>
              <div className="text-[11px] text-slate-500">
                Disabled by default so homepage edits never spam users. Check only when Chairman wants Students, Parents & Faculty alerted in their notification inbox.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => submitWithStatus('draft')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Save className="w-3.5 h-3.5" /> Save as Draft
            </button>
            <button
              type="button"
              disabled={saving || !form.scheduled_at}
              onClick={() => submitWithStatus('scheduled')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
            >
              <Clock className="w-3.5 h-3.5" /> Schedule Update
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitWithStatus('published')}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
            >
              <Rocket className="w-3.5 h-3.5" /> Publish Immediately
            </button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Revision History</h3>
          <div className="divide-y divide-slate-100">
            {history.map((h) => (
              <div key={h.id} className="py-2 flex justify-between">
                <span><strong className="font-mono text-blue-600">{h.action}</strong> • {h.changed_by_name}</span>
                <span className="text-slate-400">{new Date(h.changed_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        sectionKey="news"
        fieldKey="imageUrl"
        onSelectMedia={(picked) =>
          setForm((f) => ({
            ...f,
            media_asset_id: picked.mediaAssetId || null,
            image_url: picked.url || f.image_url,
          }))
        }
      />
    </div>
  );
};

export default UpdateCreateEditPage;
