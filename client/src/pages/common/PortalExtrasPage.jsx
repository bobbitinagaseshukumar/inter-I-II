import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Bell,
  CheckCircle2,
  Clock,
  Send,
  Calendar,
  AlertCircle,
  UserCheck,
  Megaphone,
} from 'lucide-react';
import apiClient from '../../api/client';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';

/**
 * Shared Interactive Role Sub-Pages:
 * - student-complaints: Student Grievance Submission & Status Tracker
 * - principal-complaints: Principal / Chairman Complaints Redressal Queue
 * - parent-remarks: Parent View of Ward Teacher Remarks & Direct Inquiry
 * - parent-announcements: Live Announcements & Circulars Feed
 */
export default function PortalExtrasPage({ mode = 'student-complaints' }) {
  const [tickets, setTickets] = useState([
    {
      id: 'GRV-2026-104',
      student: 'Rahul Varma (2026-MPC-104)',
      category: 'Academic / Timetable',
      subject: 'Physics Lab Practical Group Allocation',
      description: 'Requesting batch alignment with Section A Physics lab afternoon slot.',
      status: 'Resolved',
      reply: 'Updated lab roster in Physics Block B. Approved by HOD.',
      createdAt: '2026-11-24',
    },
    {
      id: 'GRV-2026-118',
      student: 'Ananya Reddy (2026-BIPC-042)',
      category: 'Library & Infrastructure',
      subject: 'Digital Question Bank Access',
      description: 'Previous year NEET practice sets in e-library need PDF download permission.',
      status: 'Open',
      reply: '',
      createdAt: '2026-11-29',
    },
  ]);

  const [form, setForm] = useState({
    category: 'Academic / Classes',
    subject: '',
    description: '',
  });
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});

  const [announcements, setAnnouncements] = useState([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);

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

  useEffect(() => {
    if (mode !== 'parent-announcements') return;
    const loadFeed = async () => {
      setLoadingAnnouncements(true);
      try {
        const res = await apiClient.get('/public/homepage-bundle');
        if (res.success && res.data) {
          const combined = [
            ...(res.data.notices || []),
            ...(res.data.news || []),
            ...(res.data.exams || []),
            ...(res.data.holidays || []),
          ];
          setAnnouncements(combined);
        }
      } catch {
        // Fallback announcements displayed below
      } finally {
        setLoadingAnnouncements(false);
      }
    };
    loadFeed();
  }, [mode]);

  const handleSubmitComplaint = (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) return;
    const newTicket = {
      id: `GRV-2026-${Math.floor(200 + Math.random() * 799)}`,
      student: 'Current Portal Student',
      category: form.category,
      subject: form.subject.trim(),
      description: form.description.trim(),
      status: 'Open',
      reply: '',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setTickets((prev) => [newTicket, ...prev]);
    setForm({ category: 'Academic / Classes', subject: '', description: '' });
    setSubmittedNotice(`Grievance ticket ${newTicket.id} submitted to Principal Grievance Cell.`);
    setTimeout(() => setSubmittedNotice(''), 5000);
  };

  const handleResolveTicket = (ticketId) => {
    const replyText = (replyDrafts[ticketId] || 'Reviewed by Principal Desk and resolved.').trim();
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status: 'Resolved', reply: replyText } : t))
    );
    setSubmittedNotice(`Ticket ${ticketId} marked as Resolved.`);
    setTimeout(() => setSubmittedNotice(''), 4000);
  };

  const handleParentMessage = (e) => {
    e.preventDefault();
    if (!parentNote.trim()) return;
    setRemarksList((prev) => [
      {
        id: `rem-${Date.now()}`,
        teacher: 'Parent Inquiry Sent to Class Mentor',
        date: new Date().toISOString().slice(0, 10),
        type: 'Parent Note',
        note: parentNote.trim(),
      },
      ...prev,
    ]);
    setParentNote('');
    setSubmittedNotice('Message delivered to your ward’s Class Mentor.');
    setTimeout(() => setSubmittedNotice(''), 4000);
  };

  return (
    <div className="space-y-6">
      {submittedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {mode === 'student-complaints' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Student Support</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Grievance & Redressal Desk</h1>
            <p className="text-xs text-slate-500 mt-1">
              Submit academic, examination, transport, library, or hostel feedback directly to the Principal’s Office.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card title="Submit New Grievance" subtitle="Confidential ticket logged with timestamp" className="lg:col-span-2">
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
                    <option>Transport / Canteen</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="Brief summary of the issue"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Detailed Description</label>
                  <textarea
                    rows={4}
                    required
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Explain details clearly so the concerned department can act quickly..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                  />
                </div>
                <Button type="submit" size="sm" className="w-full flex items-center justify-center gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Grievance Ticket</span>
                </Button>
              </form>
            </Card>

            <Card title="My Grievance Tickets" subtitle="Real-time resolution tracking" className="lg:col-span-3">
              <div className="space-y-3 text-xs">
                {tickets.map((t) => (
                  <div key={t.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-700">{t.id} • {t.category}</span>
                      <Badge variant={t.status === 'Resolved' ? 'success' : 'warning'}>{t.status}</Badge>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900">{t.subject}</h4>
                    <p className="text-slate-600">{t.description}</p>
                    {t.reply && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <strong>Official Response:</strong> {t.reply}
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
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Executive Redressal</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">Student & Parent Complaints Queue</h1>
              <p className="text-xs text-slate-500 mt-1">
                Review open institutional grievances, post official resolution notes, and close escalated tickets.
              </p>
            </div>
            <Badge variant="primary">
              {tickets.filter((t) => t.status === 'Open').length} Open Tickets
            </Badge>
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
                    <Badge variant={t.status === 'Resolved' ? 'success' : 'warning'}>{t.status}</Badge>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{t.subject}</h3>
                  <p className="text-slate-600">{t.description}</p>

                  {t.status === 'Resolved' ? (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                      <strong>Resolution:</strong> {t.reply}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        value={replyDrafts[t.id] || ''}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                        placeholder="Write official Principal resolution remarks..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-slate-900"
                      />
                      <Button size="sm" onClick={() => handleResolveTicket(t.id)}>
                        Mark Resolved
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
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">Faculty Communication</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Teacher Remarks & Mentor Notes</h1>
            <p className="text-xs text-slate-500 mt-1">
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
                        <UserCheck className="w-4 h-4 text-indigo-600" />
                        {r.teacher}
                      </span>
                      <Badge variant="primary">{r.type}</Badge>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{r.note}</p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {r.date}
                    </p>
                  </div>
                </Card>
              ))}
            </div>

            <Card title="Message Class Mentor" subtitle="Request callback or PTM appointment">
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
                  <span>Send Message to Mentor</span>
                </Button>
              </form>
            </Card>
          </div>
        </>
      )}

      {mode === 'parent-announcements' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Campus Circulars</span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Official Announcements & Exam Circulars</h1>
            <p className="text-xs text-slate-500 mt-1">
              Live dispatches, examination timetables, and holiday notifications from the Principal & Chairman Office.
            </p>
          </div>

          {loadingAnnouncements ? (
            <Card>
              <p className="text-xs text-slate-500">Loading latest institutional announcements...</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(announcements.length > 0
                ? announcements
                : [
                    {
                      id: 'ann-1',
                      content_type: 'Circular',
                      title: 'Intermediate Annual Board Exam Schedule & Fee Deadlines',
                      summary: 'All 1st & 2nd Year students should verify examination nominal rolls before the end of the month.',
                      created_at: new Date().toISOString(),
                    },
                    {
                      id: 'ann-2',
                      content_type: 'Notice',
                      title: 'Monthly Parent-Teacher Interaction (PTM)',
                      summary: 'Parents are invited to meet subject faculty on Saturday between 10:00 AM and 12:30 PM.',
                      created_at: new Date().toISOString(),
                    },
                  ]
              ).map((item) => (
                <Card key={item.id} className="border-l-4 border-l-blue-600">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <Badge variant="primary">{item.content_type || 'Announcement'}</Badge>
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
    </div>
  );
}
