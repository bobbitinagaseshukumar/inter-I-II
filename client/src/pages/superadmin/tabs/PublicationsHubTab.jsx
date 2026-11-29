import React, { useState, useEffect } from 'react';
import {
  FileText, Plus, Pin, Sparkles, Eye, Trash2, Edit3, CheckCircle2,
  AlertCircle, RefreshCw, Layout, Layers, Calendar, Megaphone,
  Bell, Award, BookOpen, Clock, Check, X, ToggleLeft, ToggleRight
} from 'lucide-react';
import apiClient from '../../../api/client';

export const PublicationsHubTab = ({ showNotification }) => {
  const [activeView, setActiveView] = useState('list'); // 'list' or 'sections'
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Homepage sections state
  const [sections, setSections] = useState([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);

  // Composer Modal state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPub, setEditingPub] = useState(null);
  const [form, setForm] = useState({
    title: '',
    contentType: 'notice',
    summary: '',
    contentBody: '',
    featuredImageUrl: '',
    isFeatured: false,
    isPinned: false,
    priority: 5,
    status: 'published',
    // Specialized
    noticeCategory: 'Examination',
    isUrgent: false,
    newsCategory: 'Campus News',
    readTime: '3 min read',
    holidayName: '',
    holidayStart: '',
    holidayEnd: '',
    holidayType: 'National Holiday',
    eventTitle: '',
    eventStart: '',
    venue: 'College Main Auditorium',
    recipientName: '',
    achievementTitle: '',
    rankOrScore: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchPublications = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.append('contentType', typeFilter);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      params.append('limit', '30');

      const res = await apiClient.get(`/admin-control/publications?${params.toString()}`);
      if (res.success && res.data) {
        setPublications(res.data.publications || []);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch publications', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchSections = async () => {
    setSectionsLoading(true);
    try {
      const res = await apiClient.get('/admin-control/homepage/sections');
      if (res.success && res.data) {
        setSections(res.data);
      }
    } catch (err) {
      showNotification(err.message || 'Failed to fetch homepage sections', 'error');
    } finally {
      setSectionsLoading(false);
    }
  };

  useEffect(() => {
    if (activeView === 'list') fetchPublications();
    if (activeView === 'sections') fetchSections();
  }, [activeView, typeFilter, statusFilter]);

  const openComposer = (pub = null) => {
    if (pub) {
      setEditingPub(pub);
      setForm({
        title: pub.title,
        contentType: pub.content_type,
        summary: pub.summary,
        contentBody: pub.content_body || '',
        featuredImageUrl: pub.featured_image_url || '',
        isFeatured: Boolean(pub.is_featured),
        isPinned: Boolean(pub.is_pinned),
        priority: pub.priority || 5,
        status: pub.status || 'published',
        noticeCategory: pub.notice_category || 'Examination',
        isUrgent: Boolean(pub.notice_is_urgent),
        newsCategory: pub.news_category || 'Campus News',
        readTime: pub.read_time || '3 min read',
        holidayName: pub.holiday_name || '',
        holidayStart: pub.holiday_start || '',
        holidayEnd: pub.holiday_end || '',
        holidayType: pub.holiday_type || 'National Holiday',
        eventTitle: pub.event_title || '',
        eventStart: pub.event_start || '',
        venue: pub.event_venue || 'College Auditorium',
        recipientName: pub.achieve_recipient || '',
        achievementTitle: pub.achieve_title || '',
        rankOrScore: pub.achieve_rank || '',
      });
    } else {
      setEditingPub(null);
      setForm({
        title: '',
        contentType: 'notice',
        summary: '',
        contentBody: '',
        featuredImageUrl: '',
        isFeatured: false,
        isPinned: false,
        priority: 5,
        status: 'published',
        noticeCategory: 'Examination',
        isUrgent: false,
        newsCategory: 'Campus News',
        readTime: '3 min read',
        holidayName: '',
        holidayStart: '',
        holidayEnd: '',
        holidayType: 'National Holiday',
        eventTitle: '',
        eventStart: '',
        venue: 'College Main Auditorium',
        recipientName: '',
        achievementTitle: '',
        rankOrScore: '',
      });
    }
    setComposerOpen(true);
  };

  const handleComposerSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPub) {
        await apiClient.put(`/admin-control/publications/${editingPub.id}`, form);
        showNotification('Publication updated successfully');
      } else {
        await apiClient.post('/admin-control/publications', form);
        showNotification('Publication published to live college portal!');
      }
      setComposerOpen(false);
      fetchPublications();
    } catch (err) {
      showNotification(err.message || 'Failed to save publication', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pub) => {
    const nextStatus = pub.status === 'published' ? 'draft' : 'published';
    try {
      await apiClient.post(`/admin-control/publications/${pub.id}/toggle-status`, { status: nextStatus });
      showNotification(`Publication marked as ${nextStatus}`);
      fetchPublications();
    } catch (err) {
      showNotification(err.message || 'Status toggle failed', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this publication?')) return;
    try {
      await apiClient.delete(`/admin-control/publications/${id}`);
      showNotification('Publication deleted');
      fetchPublications();
    } catch (err) {
      showNotification(err.message || 'Delete failed', 'error');
    }
  };

  const handleSectionToggle = async (section) => {
    try {
      await apiClient.put(`/admin-control/homepage/sections/${section.section_key}`, {
        isVisible: !section.is_visible,
      });
      showNotification(`Section visibility updated`);
      fetchSections();
    } catch (err) {
      showNotification(err.message || 'Failed to update section', 'error');
    }
  };

  const getTypeBadge = (type) => {
    const map = {
      notice: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
      news: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
      timetable: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
      exam: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
      holiday: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
      event: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
      achievement: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
      calendar: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
    };
    const s = map[type] || { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' };
    return (
      <span className={`px-2 py-0.5 rounded-full text-2xs font-bold uppercase tracking-wider border ${s.bg} ${s.text} ${s.border}`}>
        {type}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Action & View Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('list')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeView === 'list' ? 'bg-blue-600 text-white shadow-2xs' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Publications Registry ({publications.length})</span>
          </button>
          <button
            onClick={() => setActiveView('sections')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeView === 'sections' ? 'bg-blue-600 text-white shadow-2xs' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layout className="w-3.5 h-3.5" />
            <span>Homepage Section Controls</span>
          </button>
        </div>

        <button
          onClick={() => openComposer()}
          className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Publish New Notice / Article</span>
        </button>
      </div>

      {/* VIEW 1: PUBLICATIONS REGISTRY TABLE */}
      {activeView === 'list' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'all', label: 'All Content' },
                { id: 'notice', label: 'Notices' },
                { id: 'news', label: 'News' },
                { id: 'timetable', label: 'Timetables' },
                { id: 'exam', label: 'Exams' },
                { id: 'holiday', label: 'Holidays' },
                { id: 'event', label: 'Events' },
                { id: 'achievement', label: 'Achievements' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-2xs font-semibold whitespace-nowrap ${
                    typeFilter === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              onClick={fetchPublications}
              className="p-1 rounded text-slate-400 hover:text-slate-600"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-2xs font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Publication Title & Summary</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Published Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                        Loading publications...
                      </td>
                    </tr>
                  ) : publications.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        No publications found.
                      </td>
                    </tr>
                  ) : (
                    publications.map((pub) => (
                      <tr key={pub.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 max-w-md">
                          <div className="flex items-center gap-1.5">
                            {pub.is_pinned && <Pin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />}
                            <span className="font-bold text-slate-900 line-clamp-1">{pub.title}</span>
                          </div>
                          <p className="text-2xs text-slate-400 line-clamp-1 mt-0.5">{pub.summary}</p>
                        </td>
                        <td className="py-3 px-4">
                          {getTypeBadge(pub.content_type)}
                        </td>
                        <td className="py-3 px-4 font-mono text-2xs text-slate-500">
                          P-{pub.priority || 0}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => handleToggleStatus(pub)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-semibold ${
                              pub.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${pub.status === 'published' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            {pub.status}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-2xs text-slate-400">
                          {new Date(pub.publish_at || pub.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openComposer(pub)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                              title="Edit Publication"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(pub.id)}
                              className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                              title="Delete Publication"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: HOMEPAGE SECTIONS CONTROLS */}
      {activeView === 'sections' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Homepage Section Arrangement & Visibility</h3>
            <p className="text-2xs text-slate-500">Toggle active sections rendered on the public college homepage.</p>
          </div>

          <div className="space-y-3">
            {sections.map((sec) => (
              <div
                key={sec.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xs text-slate-400 font-bold">#{sec.display_order}</span>
                    <span className="font-bold text-slate-900">{sec.display_name}</span>
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">{sec.heading}</p>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`text-2xs font-semibold ${sec.is_visible ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {sec.is_visible ? 'Visible on Homepage' : 'Hidden'}
                  </span>
                  <button
                    onClick={() => handleSectionToggle(sec)}
                    className={`p-1 rounded-lg border transition-colors ${
                      sec.is_visible ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'
                    }`}
                  >
                    {sec.is_visible ? <ToggleRight className="w-5 h-5 text-emerald-600" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMPOSER / EDITOR MODAL */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingPub ? 'Edit Publication' : 'Create Live College Publication'}
                </h2>
                <p className="text-xs text-slate-500">
                  Instantly publish circulars, news updates, exam schedules, and achievements to the public homepage.
                </p>
              </div>
              <button
                onClick={() => setComposerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleComposerSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Content Publication Type</label>
                  <select
                    disabled={Boolean(editingPub)}
                    value={form.contentType}
                    onChange={(e) => setForm({ ...form, contentType: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="notice">Official Notice / Circular</option>
                    <option value="news">Campus News Article</option>
                    <option value="timetable">Timetable Revision</option>
                    <option value="exam">Examination Announcement</option>
                    <option value="holiday">Holiday Declaration</option>
                    <option value="event">Campus Event / Fest</option>
                    <option value="achievement">Student / Faculty Achievement</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Publication Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-200"
                  >
                    <option value="published">Published (Live to Public)</option>
                    <option value="draft">Draft (Internal Only)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Headline / Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Annual Board Practical Exam Schedule 2026–27"
                  className="w-full p-2.5 rounded-lg border border-slate-200 font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Summary / Teaser</label>
                <textarea
                  required
                  rows="2"
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Concise overview shown in cards and circular lists..."
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>

              {/* Dynamic Type-specific fields */}
              {form.contentType === 'notice' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-amber-50/50 border border-amber-200/60">
                  <div>
                    <label className="block font-semibold text-amber-900 mb-1">Notice Category</label>
                    <select
                      value={form.noticeCategory}
                      onChange={(e) => setForm({ ...form, noticeCategory: e.target.value })}
                      className="w-full p-2 rounded border border-amber-200 bg-white"
                    >
                      <option value="Examination">Examination</option>
                      <option value="Academic">Academic</option>
                      <option value="Fee Payment">Fee Payment</option>
                      <option value="General Administration">General Administration</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-5">
                    <input
                      type="checkbox"
                      id="isUrgent"
                      checked={form.isUrgent}
                      onChange={(e) => setForm({ ...form, isUrgent: e.target.checked })}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
                    />
                    <label htmlFor="isUrgent" className="font-bold text-rose-700">Flag as Urgent Notice</label>
                  </div>
                </div>
              )}

              {form.contentType === 'news' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-blue-50/50 border border-blue-200/60">
                  <div>
                    <label className="block font-semibold text-blue-900 mb-1">News Category</label>
                    <input
                      type="text"
                      value={form.newsCategory}
                      onChange={(e) => setForm({ ...form, newsCategory: e.target.value })}
                      className="w-full p-2 rounded border border-blue-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-blue-900 mb-1">Estimated Read Time</label>
                    <input
                      type="text"
                      value={form.readTime}
                      onChange={(e) => setForm({ ...form, readTime: e.target.value })}
                      className="w-full p-2 rounded border border-blue-200 bg-white"
                    />
                  </div>
                </div>
              )}

              {form.contentType === 'achievement' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-orange-50/50 border border-orange-200/60">
                  <div>
                    <label className="block font-semibold text-orange-900 mb-1">Recipient Name</label>
                    <input
                      type="text"
                      value={form.recipientName}
                      onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                      placeholder="e.g. K. Harshitha"
                      className="w-full p-2 rounded border border-orange-200 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-orange-900 mb-1">Rank / Score</label>
                    <input
                      type="text"
                      value={form.rankOrScore}
                      onChange={(e) => setForm({ ...form, rankOrScore: e.target.value })}
                      placeholder="e.g. AIR 14 (JEE Advanced)"
                      className="w-full p-2 rounded border border-orange-200 bg-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Featured Banner / Photo URL (Optional)</label>
                <input
                  type="url"
                  value={form.featuredImageUrl}
                  onChange={(e) => setForm({ ...form, featuredImageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Detailed Content Body</label>
                <textarea
                  rows="4"
                  value={form.contentBody}
                  onChange={(e) => setForm({ ...form, contentBody: e.target.value })}
                  placeholder="Comprehensive announcement details, instructions, or article prose..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 font-mono text-2xs"
                />
              </div>

              <div className="flex items-center gap-6 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPinned}
                    onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-semibold text-slate-700">Pin to Top of Homepage</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="font-semibold text-slate-700">Show in Featured Highlights</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
                >
                  {saving ? 'Publishing...' : 'Publish to Live Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
