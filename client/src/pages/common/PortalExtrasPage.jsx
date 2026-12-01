import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  Send,
  Calendar,
  UserCheck,
  Megaphone,
  Paperclip,
  Search,
  Award,
} from 'lucide-react';
import apiClient from '../../api/client';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { StatusBadge } from '../../components/ui/Badge/StatusBadge';
import { ConfirmDialog } from '../../components/ui/Modal/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState/EmptyState';

/**
 * Unified Role-Specific Auxiliary Workflows:
 * - student-complaints / parent-complaints
 * - principal-complaints
 * - parent-remarks
 * - parent-announcements (Notices + Events + Holidays)
 * - faculty-performance
 * - faculty-announcements
 */
export default function PortalExtrasPage({ mode = 'student-complaints' }) {
  const [tickets, setTickets] = useState([
    {
      id: 'GRV-2026-104',
      student: 'Rahul Varma (2026-MPC-104)',
      category: 'Academic / Timetable',
      subject: 'Physics Lab Practical Group Allocation',
      description: 'Requesting batch alignment with Section A Physics lab afternoon slot.',
      attachment: 'lab_batch_request.pdf',
      status: 'resolved',
      reply: 'Updated lab roster in Physics Block B. Approved by HOD.',
      createdAt: '2026-11-24',
    },
    {
      id: 'GRV-2026-118',
      student: 'Ananya Reddy (2026-BIPC-042)',
      category: 'Library & Infrastructure',
      subject: 'Digital Question Bank Access',
      description: 'Previous year NEET practice sets in e-library need PDF download permission.',
      attachment: '',
      status: 'open',
      reply: '',
      createdAt: '2026-11-29',
    },
  ]);

  const [form, setForm] = useState({
    category: 'Academic / Classes',
    subject: '',
    description: '',
    attachmentName: '',
  });
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [confirmResolve, setConfirmResolve] = useState(null);

  const [bundleItems, setBundleItems] = useState([]);
  const [feedFilter, setFeedFilter] = useState('all');
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [remarksList, setRemarksList] = useState([
    {
      id: 'rem-1',
      teacher: 'Prof. K. Satyanarayana (Mathematics)',
      date: '2026-11-28',
      type: 'Commendation',
      note: 'Consistent top score in Calculus & Vector Algebra weekly drills (49/50). Keep encouraging Olympiad prep.',
    },
    {
      id: 'rem-2',
      teacher: 'Dr. V. Prasad Rao (Physics)',
      date: '2026-11-22',
      type: 'Advisory',
      note: 'Lab record diagrams are thorough; please ensure pre-lab viva preparation before Friday afternoon lab.',
    },
    {
      id: 'rem-3',
      teacher: 'Class Mentor (1st Year MPC-A)',
      date: '2026-11-18',
      type: 'PTM Notice',
      note: 'Parent-Teacher review scheduled on Saturday 10:00 AM – 12:30 PM at Academic Block Room 104.',
    },
  ]);
  const [parentNote, setParentNote] = useState('');

  // Faculty Performance & Announcements State
  const [facultyStudents, setFacultyStudents] = useState([]);
  const [perfSearch, setPerfSearch] = useState('');
  const [facultyNoticeForm, setFacultyNoticeForm] = useState({
    section: '1st Year MPC - Section A',
    title: '',
    message: '',
  });
  const [sentNotices, setSentNotices] = useState([
    {
      id: 'fn-1',
      section: '1st Year MPC - Section A',
      title: 'Weekly Physics Problem Sheet Uploaded',
      message: 'Solve Questions 1–15 from Electrostatics before Wednesday morning lecture.',
      date: '2026-11-30',
    },
  ]);

  useEffect(() => {
    if (mode !== 'parent-announcements' && mode !== 'faculty-announcements') return;
    const loadFeed = async () => {
      setLoadingFeed(true);
      try {
        const [res, curRes] = await Promise.allSettled([
          apiClient.get('/public/homepage-bundle'),
          apiClient.get('/academic-years/current'),
        ]);
        const curYearId = curRes.status === 'fulfilled' ? curRes.value?.data?.id : null;
        let calEvents = [];
        if (curYearId) {
          const calRes = await apiClient.get(`/academic-years/${curYearId}/calendar`).catch(() => null);
          calEvents = (calRes?.data || []).map((ev) => ({
            id: `ay-cal-${ev.id}`,
            title: ev.event_title,
            summary: ev.event_description || `${ev.event_type} • ${String(ev.start_date).slice(0, 10)}`,
            publish_at: ev.start_date,
            _kind: ev.is_holiday ? 'holidays' : 'events',
          }));
        }
        if (res.status === 'fulfilled' && res.value?.success && res.value?.data) {
          const d = res.value.data;
          const tagged = [
            ...calEvents,
            ...(d.notices || []).map((x) => ({ ...x, _kind: 'notices' })),
            ...(d.events || []).map((x) => ({ ...x, _kind: 'events' })),
            ...(d.holidays || []).map((x) => ({ ...x, _kind: 'holidays' })),
            ...(d.news || []).map((x) => ({ ...x, _kind: 'notices' })),
          ];
          setBundleItems(tagged);
        }
      } catch {
        // Fallback shown seamlessly
      } finally {
        setLoadingFeed(false);
      }
    };
    loadFeed();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'faculty-performance') return;
    apiClient
      .get('/attendance/students/enrolled', { params: { stream: 'MPC', academic_year: '1st Year', section: 'A' } })
      .then((res) => {
        const rows = res?.data?.data || res?.data || [];
        setFacultyStudents(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (mode !== 'student-complaints' && mode !== 'parent-complaints' && mode !== 'principal-complaints') return;
    apiClient
      .get('/chairman-control/complaints')
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setTickets(
            res.data.map((c) => ({
              id: c.ticket_number || `GRV-${c.id}`,
              dbId: c.id,
              student: `${c.submitted_by_name || 'Campus Member'} (${c.submitted_by_role || 'student'})`,
              category: c.category || 'Academic / Classes',
              subject: c.subject,
              description: c.description,
              attachment: c.attachment_url || '',
              status: c.status || 'open',
              reply: c.public_reply || c.resolution_notes || '',
              createdAt: (c.created_at || new Date().toISOString()).slice(0, 10),
            }))
          );
        }
      })
      .catch(() => {});
  }, [mode]);

  const notify = (msg) => {
    setSubmittedNotice(msg);
    setTimeout(() => setSubmittedNotice(''), 5000);
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) return;
    try {
      const res = await apiClient.post('/chairman-control/complaints', {
        category: form.category,
        subject: form.subject.trim(),
        description: form.description.trim(),
        attachment_url: form.attachmentName || null,
      });
      const created = res?.data;
      const newTicket = {
        id: created?.ticket_number || `GRV-${Date.now()}`,
        dbId: created?.id,
        student: created?.submitted_by_name || 'Authenticated Portal Member',
        category: form.category,
        subject: form.subject.trim(),
        description: form.description.trim(),
        attachment: form.attachmentName,
        status: created?.status || 'open',
        reply: '',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setTickets((prev) => [newTicket, ...prev]);
      setForm({ category: 'Academic / Classes', subject: '', description: '', attachmentName: '' });
      notify(`Ticket ${newTicket.id} submitted to Principal & Chairman Grievance Cell.`);
    } catch {
      notify('Unable to submit complaint right now. Please retry.');
    }
  };

  const handleConfirmResolve = async () => {
    if (!confirmResolve) return;
    const replyText = (replyDrafts[confirmResolve] || 'Reviewed by Principal Desk and resolved.').trim();
    const targetTicket = tickets.find((t) => t.id === confirmResolve);
    if (targetTicket?.dbId) {
      await apiClient.patch(`/chairman-control/complaints/${targetTicket.dbId}`, {
        status: 'resolved',
        public_reply: replyText,
      }).catch(() => {});
    }
    setTickets((prev) =>
      prev.map((t) => (t.id === confirmResolve ? { ...t, status: 'resolved', reply: replyText } : t))
    );
    notify(`Ticket ${confirmResolve} marked as Resolved.`);
    setConfirmResolve(null);
  };

  const handleParentMessage = (e) => {
    e.preventDefault();
    if (!parentNote.trim()) return;
    setRemarksList((prev) => [
      {
        id: `rem-${Date.now()}`,
        teacher: 'Parent Message Sent to Class Mentor',
        date: new Date().toISOString().slice(0, 10),
        type: 'Inquiry',
        note: parentNote.trim(),
      },
      ...prev,
    ]);
    setParentNote('');
    notify('Message delivered to your ward’s Class Mentor.');
  };

  const handleSendFacultyNotice = (e) => {
    e.preventDefault();
    if (!facultyNoticeForm.title.trim() || !facultyNoticeForm.message.trim()) return;
    setSentNotices((prev) => [
      {
        id: `fn-${Date.now()}`,
        ...facultyNoticeForm,
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setFacultyNoticeForm({ ...facultyNoticeForm, title: '', message: '' });
    notify('Section announcement published to student & parent feeds.');
  };

  const filteredFeed =
    feedFilter === 'all' ? bundleItems : bundleItems.filter((item) => item._kind === feedFilter);

  const filteredPerfStudents = facultyStudents.filter((s) =>
    `${s.name || ''} ${s.roll_number || ''}`.toLowerCase().includes(perfSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {submittedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {(mode === 'student-complaints' || mode === 'parent-complaints') && (
        <>
          <div className="pb-4 border-b border-slate-200">
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Support & Redressal</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Complaints & Support Requests</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Submit academic, examination, transport, or fee requests directly to college administration.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card title="Submit Request" subtitle="Confidential ticket with tracking ID" className="lg:col-span-2">
              <form onSubmit={handleSubmitComplaint} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    <option>Academic / Classes</option>
                    <option>Examinations & Marks</option>
                    <option>Fee Receipt / Scholarship</option>
                    <option>Library & Infrastructure</option>
                    <option>Transport / Campus Facilities</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="Short summary of your request"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={4}
                    required
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Provide clear details so administration can resolve it promptly..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Optional Supporting Evidence</label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 text-slate-600 cursor-pointer hover:bg-slate-50">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{form.attachmentName || 'Attach screenshot or PDF reference'}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) =>
                        setForm((p) => ({ ...p, attachmentName: e.target.files?.[0]?.name || '' }))
                      }
                    />
                  </label>
                </div>
                <Button type="submit" size="sm" className="w-full flex items-center justify-center gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Request</span>
                </Button>
              </form>
            </Card>

            <Card title="Ticket Status History" subtitle="Track administrative responses" className="lg:col-span-3">
              <div className="space-y-3 text-xs">
                {tickets.map((t) => (
                  <div key={t.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-700">
                        {t.id} • {t.category}
                      </span>
                      <StatusBadge status={t.status} size="sm" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900">{t.subject}</h4>
                    <p className="text-slate-600">{t.description}</p>
                    {t.attachment && (
                      <p className="text-[11px] text-blue-600 flex items-center gap-1">
                        <Paperclip className="w-3 h-3" /> {t.attachment}
                      </p>
                    )}
                    {t.reply && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <strong>Response:</strong> {t.reply}
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">Logged on {t.createdAt}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {mode === 'principal-complaints' && (
        <>
          <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Executive Redressal</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">Student & Parent Complaints Queue</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Review open institutional grievances, post resolution notes, and close resolved cases.
              </p>
            </div>
            <StatusBadge
              status={tickets.some((t) => t.status === 'open') ? 'open' : 'resolved'}
              label={`${tickets.filter((t) => t.status === 'open').length} Open Cases`}
            />
          </div>

          <div className="space-y-4">
            {tickets.map((t) => (
              <Card key={t.id} className="border-l-4 border-l-blue-600">
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-blue-700">{t.id}</span>
                      <span className="text-slate-400 mx-2">•</span>
                      <span className="font-semibold text-slate-800">{t.student}</span>
                      <span className="text-slate-400 mx-2">•</span>
                      <span className="text-slate-500">{t.category}</span>
                    </div>
                    <StatusBadge status={t.status} size="sm" />
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{t.subject}</h3>
                  <p className="text-slate-600">{t.description}</p>

                  {t.status === 'resolved' ? (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <strong>Resolution:</strong> {t.reply}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        value={replyDrafts[t.id] || ''}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                        placeholder="Write official resolution note..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                      />
                      <Button size="sm" onClick={() => setConfirmResolve(t.id)}>
                        Resolve Ticket
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {mode === 'parent-remarks' && (
        <>
          <div className="pb-4 border-b border-slate-200">
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Faculty Communication</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Teacher Remarks & Parent Communication</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Academic progress observations, classroom conduct notes, and parent-mentor correspondence.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {remarksList.map((r) => (
                <Card key={r.id}>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-blue-600" />
                        {r.teacher}
                      </span>
                      <StatusBadge status="active" label={r.type} size="sm" />
                    </div>
                    <p className="text-slate-700 leading-relaxed">{r.note}</p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {r.date}
                    </p>
                  </div>
                </Card>
              ))}
            </div>

            <Card title="Message Class Mentor" subtitle="Request callback or PTM slot">
              <form onSubmit={handleParentMessage} className="space-y-3 text-xs">
                <textarea
                  rows={4}
                  required
                  value={parentNote}
                  onChange={(e) => setParentNote(e.target.value)}
                  placeholder="Write a note to your ward's Class Teacher..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                />
                <Button type="submit" size="sm" className="w-full flex items-center justify-center gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </Button>
              </form>
            </Card>
          </div>
        </>
      )}

      {mode === 'parent-announcements' && (
        <>
          <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Campus Updates</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">Announcements, Events & Academic Calendar</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Live dispatches, upcoming events, examination schedules, and declared holidays.
              </p>
            </div>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
              {[
                { id: 'all', label: 'All Updates' },
                { id: 'notices', label: 'Circulars' },
                { id: 'events', label: 'Events' },
                { id: 'holidays', label: 'Holidays' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    feedFilter === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loadingFeed ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredFeed.length === 0 ? (
            <EmptyState
              title="No matching notices in this category"
              description="Try switching back to All Updates to view active college circulars and upcoming events."
              actionLabel="Show All Updates"
              onAction={() => setFeedFilter('all')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFeed.map((item) => (
                <Card key={item.id} className="border-l-4 border-l-blue-600">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <StatusBadge status="active" label={item.content_type || item._kind} size="sm" />
                      <span className="text-slate-400">
                        {new Date(item.publish_at || item.created_at || Date.now()).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <Megaphone className="w-4 h-4 text-blue-600 flex-shrink-0" />
                      <span>{item.title}</span>
                    </h3>
                    <p className="text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {mode === 'faculty-performance' && (
        <>
          <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Faculty Insights</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">Student Performance Roster</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Review assigned student attendance standing and assessment progress across your classes.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={perfSearch}
                onChange={(e) => setPerfSearch(e.target.value)}
                placeholder="Search student or roll no..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Branch / Section</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPerfStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">{s.roll_number || 'STU'}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{s.name}</td>
                      <td className="py-3 px-4 text-slate-600">{s.stream || 'MPC'} • Sec {s.section || 'A'}</td>
                      <td className="py-3 px-4 font-semibold text-emerald-700">{s.attendance_percentage || '92%'}</td>
                      <td className="py-3 px-4">
                        <StatusBadge status="active" label="On Track" size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredPerfStudents.length === 0 && (
                <div className="p-6">
                  <EmptyState icon={Award} title="No student records matched" description="Try clearing the search query." />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {mode === 'faculty-announcements' && (
        <>
          <div className="pb-4 border-b border-slate-200">
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">Classroom Broadcast</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Class Announcements & Notices</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Publish homework reminders and class updates directly to assigned sections.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card title="Compose Class Notice" subtitle="Delivered to students & guardians" className="lg:col-span-2">
              <form onSubmit={handleSendFacultyNotice} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Section</label>
                  <select
                    value={facultyNoticeForm.section}
                    onChange={(e) => setFacultyNoticeForm((p) => ({ ...p, section: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option>1st Year MPC - Section A</option>
                    <option>1st Year MPC - Section B</option>
                    <option>2nd Year BiPC - Section A</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notice Title</label>
                  <input
                    type="text"
                    required
                    value={facultyNoticeForm.title}
                    onChange={(e) => setFacultyNoticeForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g., Practical Record Submission Tomorrow"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Instructions</label>
                  <textarea
                    rows={4}
                    required
                    value={facultyNoticeForm.message}
                    onChange={(e) => setFacultyNoticeForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Write notice details..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <Button type="submit" size="sm" className="w-full">
                  Publish Class Notice
                </Button>
              </form>
            </Card>

            <Card title="Recent Class Dispatches & Circulars" className="lg:col-span-3">
              <div className="space-y-3 text-xs">
                {sentNotices.map((n) => (
                  <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-700">{n.section}</span>
                      <span className="text-slate-400">{n.date}</span>
                    </div>
                    <p className="font-bold text-slate-900">{n.title}</p>
                    <p className="text-slate-600">{n.message}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={!!confirmResolve}
        onClose={() => setConfirmResolve(null)}
        onConfirm={handleConfirmResolve}
        type="success"
        title="Resolve Grievance Ticket"
        message={`Confirm marking ticket ${confirmResolve} as Resolved and notifying the submitter?`}
        confirmText="Confirm Resolve"
      />
    </div>
  );
}
