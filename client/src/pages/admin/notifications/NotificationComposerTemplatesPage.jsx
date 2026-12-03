import React, { useEffect, useState, useCallback } from 'react';
import { Send, FileText, Layers, Users, Eye, Plus, Sparkles } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function NotificationComposerTemplatesPage({ mode = 'create' }) {
  const toast = useToast();
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [bulkJobs, setBulkJobs] = useState([]);
  const [selectedTpl, setSelectedTpl] = useState(null);
  const [previewOut, setPreviewOut] = useState(null);

  const [composeForm, setComposeForm] = useState({
    title: '',
    message: '',
    category: mode === 'announcements' ? 'Announcements' : 'General',
    priority: 'normal',
    channels: ['in_app'],
    roles: ['student'],
    sendToAll: false,
    scheduled_for: '',
    template_key: '',
  });

  const [tplForm, setTplForm] = useState({
    template_key: '',
    name: '',
    category: 'Fees',
    channel: 'all',
    subject_template: 'Notice for {{student_name}}',
    body_template: 'Dear {{parent_name}}, update regarding {{college_name}}.',
    change_note: 'New template draft',
  });

  const loadData = useCallback(async () => {
    try {
      const [tplRes, bulkRes] = await Promise.all([
        apiClient.get('/admin/notifications/templates'),
        mode === 'bulk' ? apiClient.get('/admin/notifications/bulk') : Promise.resolve(null),
      ]);
      const tplData = extract(tplRes) || {};
      setTemplates(tplData.templates || []);
      setCategories(tplData.categories || []);
      if (bulkRes) setBulkJobs(extract(bulkRes) || []);
    } catch {
      toast.error('Failed to load templates or bulk campaigns');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleChannel = (ch) => {
    setComposeForm((prev) => ({
      ...prev,
      channels: prev.channels.includes(ch)
        ? prev.channels.filter((x) => x !== ch)
        : [...prev.channels, ch],
    }));
  };

  const toggleRole = (role) => {
    setComposeForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(role)
        ? prev.roles.filter((x) => x !== role)
        : [...prev.roles, role],
    }));
  };

  const handlePreviewRecipients = async () => {
    try {
      const res = await apiClient.post('/admin/notifications/preview-recipients', {
        roles: composeForm.sendToAll ? [] : composeForm.roles,
        sendToAll: composeForm.sendToAll,
      });
      setPreviewOut(extract(res));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Preview failed');
    }
  };

  const handleSendNotification = async (e) => {
    e.preventDefault();
    try {
      if (mode === 'bulk') {
        await apiClient.post('/admin/notifications/bulk', {
          title: composeForm.title,
          message: composeForm.message,
          category: composeForm.category,
          priority: composeForm.priority,
          channels: composeForm.channels.length ? composeForm.channels : ['in_app'],
          scheduled_for: composeForm.scheduled_for || null,
          audience_filter: {
            roles: composeForm.sendToAll ? [] : composeForm.roles,
            sendToAll: composeForm.sendToAll,
          },
        });
        toast.success('Bulk notification campaign processed');
      } else {
        const res = await apiClient.post('/admin/notifications/send', {
          title: composeForm.title || undefined,
          message: composeForm.message || undefined,
          template_key: composeForm.template_key || undefined,
          category: composeForm.category,
          priority: composeForm.priority,
          channels: composeForm.channels.length ? composeForm.channels : ['in_app'],
          scheduled_for: composeForm.scheduled_for || null,
          recipient_filter: {
            roles: composeForm.sendToAll ? [] : composeForm.roles,
            sendToAll: composeForm.sendToAll,
          },
        });
        const data = extract(res);
        toast.success(`Dispatched to ${data?.createdCount ?? 0} recipient(s)`);
      }
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to dispatch notification');
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admin/notifications/templates', tplForm);
      toast.success('Template saved with new immutable version');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save template');
    }
  };

  const handlePreviewTemplate = async () => {
    try {
      const res = await apiClient.post('/admin/notifications/templates/preview', {
        subject_template: tplForm.subject_template,
        body_template: tplForm.body_template,
        variables: {
          student_name: 'Aarav Sharma',
          parent_name: 'Rajesh Sharma',
          college_name: 'Apex Junior College',
          amount: '15,000',
          due_date: '2026-12-15',
        },
      });
      setSelectedTpl({ preview: extract(res) });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid template placeholders');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'templates'
              ? 'Notification Templates & Versioning'
              : mode === 'categories'
                ? 'Template Categories Overview'
                : mode === 'bulk'
                  ? 'Bulk Notification Campaigns'
                  : mode === 'announcements'
                    ? 'Institutional Announcement Broadcaster'
                    : 'Create & Dispatch Notification'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Compose targeted or scheduled multi-channel alerts with safe template substitution and recipient preview.
          </p>
        </div>

        {(mode === 'create' || mode === 'bulk' || mode === 'announcements') && (
          <form onSubmit={handleSendNotification} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700">Title / Subject</label>
                <input
                  required={!composeForm.template_key}
                  value={composeForm.title}
                  onChange={(e) => setComposeForm({ ...composeForm, title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  placeholder="Important Fee / Academic Update"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Optional Template</label>
                <select
                  value={composeForm.template_key}
                  onChange={(e) => setComposeForm({ ...composeForm, template_key: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">-- Custom Message --</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.template_key}>
                      {t.name} (v{t.version_number})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Message Body</label>
              <textarea
                rows={4}
                required={!composeForm.template_key}
                value={composeForm.message}
                onChange={(e) => setComposeForm({ ...composeForm, message: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                placeholder="Write clear institutional message content..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Channels</label>
                <div className="flex flex-wrap gap-2">
                  {['in_app', 'email', 'sms', 'push'].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => toggleChannel(ch)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        composeForm.channels.includes(ch)
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Priority</label>
                <select
                  value={composeForm.priority}
                  onChange={(e) => setComposeForm({ ...composeForm, priority: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent (Bypasses Opt-Out)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Schedule For (Optional)</label>
                <input
                  type="datetime-local"
                  value={composeForm.scheduled_for}
                  onChange={(e) => setComposeForm({ ...composeForm, scheduled_for: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">Target Roles</label>
              <div className="flex flex-wrap gap-2 items-center">
                {['student', 'parent', 'faculty', 'principal', 'accountant', 'librarian'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRole(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize border ${
                      composeForm.roles.includes(r) && !composeForm.sendToAll
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 ml-2">
                  <input
                    type="checkbox"
                    checked={composeForm.sendToAll}
                    onChange={(e) => setComposeForm({ ...composeForm, sendToAll: e.target.checked })}
                  />
                  All Active Users
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handlePreviewRecipients}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Eye className="w-4 h-4" /> Preview Matching Recipients
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" /> {mode === 'bulk' ? 'Launch Bulk Batch' : 'Dispatch Notification'}
              </button>
            </div>

            {previewOut && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" /> Matched Recipients: {previewOut.count}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(previewOut.recipients || []).slice(0, 12).map((r) => (
                    <span key={r.id} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px]">
                      {r.displayName} ({r.role})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {mode === 'bulk' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Campaign</th>
                  <th className="p-3">Channels</th>
                  <th className="p-3">Total / Processed</th>
                  <th className="p-3">Failed</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bulkJobs.map((j) => (
                  <tr key={j.id}>
                    <td className="p-3 font-semibold text-slate-900">{j.title}</td>
                    <td className="p-3 uppercase">{(j.channels || []).join(', ')}</td>
                    <td className="p-3">{j.processed_count} / {j.total_recipients}</td>
                    <td className="p-3 text-rose-600">{j.failed_count}</td>
                    <td className="p-3 uppercase font-bold">{j.status}</td>
                    <td className="p-3 text-slate-500">{new Date(j.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'categories' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {categories.map((c) => (
              <div key={c.category} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Layers className="w-4 h-4 text-blue-600" /> {c.category}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {c.template_count} templates ({c.published_count} published)
                </p>
              </div>
            ))}
          </div>
        )}

        {mode === 'templates' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveTemplate} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" /> Create / Version Template
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="KEY (e.g. FEE_DUE_V2)"
                  value={tplForm.template_key}
                  onChange={(e) => setTplForm({ ...tplForm, template_key: e.target.value })}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  required
                  placeholder="Template Name"
                  value={tplForm.name}
                  onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <input
                required
                placeholder="Subject Template ({{student_name}})"
                value={tplForm.subject_template}
                onChange={(e) => setTplForm({ ...tplForm, subject_template: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <textarea
                rows={4}
                required
                placeholder="Body Template (approved placeholders only)"
                value={tplForm.body_template}
                onChange={(e) => setTplForm({ ...tplForm, body_template: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handlePreviewTemplate}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Safe Escaped Preview
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Publish Version
                </button>
              </div>
              {selectedTpl?.preview && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-bold text-slate-900">{selectedTpl.preview.subject}</p>
                  <p className="text-slate-600 mt-1">{selectedTpl.preview.body}</p>
                </div>
              )}
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" /> Existing Templates ({templates.length})
              </h2>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {templates.map((t) => (
                  <div key={t.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{t.name}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                        v{t.version_number} · {t.channel}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">{t.subject_template}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
