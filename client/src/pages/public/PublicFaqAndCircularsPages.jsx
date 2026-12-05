import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronDown, Download, FileText, HelpCircle, Search } from 'lucide-react';
import { useDocumentSeo } from '../../context/PublicCmsContext';
import { fetchCachedPublic, getPublicCachedSnapshot } from '../../services/cache/publicDataCache';
import { trackAnalyticsEvent } from '../../services/analytics/publicTracker';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';

const CIRCULAR_CATEGORIES = [
  { id: 'all', label: 'All Public Circulars' },
  { id: 'academic', label: 'Academic' },
  { id: 'examination', label: 'Examination' },
  { id: 'admission', label: 'Admission' },
  { id: 'holiday', label: 'Holiday' },
  { id: 'general', label: 'General' },
  { id: 'event', label: 'Events' },
];

export const PublicCircularsPage = () => {
  useDocumentSeo({
    title: 'Official Circulars & Public Notices | College Portal',
    description: 'Browse officially approved public academic, examination, admission, holiday, and general college circulars.',
  });

  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState(() => getPublicCachedSnapshot('/public/circulars', { category: 'all' }) || []);
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot('/public/circulars', { category: 'all' }));

  useEffect(() => {
    const params = { category, ...(search.trim() ? { search: search.trim() } : {}) };
    if (!getPublicCachedSnapshot('/public/circulars', params)) setLoading(true);
    fetchCachedPublic('/public/circulars', { params, ttlMs: 45_000 })
      .then((d) => {
        setItems(Array.isArray(d) ? d : []);
        trackAnalyticsEvent({
          event_type: 'circular_view',
          route_path: '/circulars',
          telemetry_data: { category },
          dedupeKey: `circ:${category}`,
        });
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [category, search]);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
              <FileText className="w-3.5 h-3.5" /> Public Information Desk
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">Circulars &amp; Official Public Notices</h1>
            <p className="text-sm text-slate-600 mt-2">
              Only circulars explicitly approved for public access appear here. Internal staff notices remain confidential.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search public circulars..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {CIRCULAR_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                category === c.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-slate-200/70 rounded-xl animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
            No public circulars match this filter right now.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((c) => (
              <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold uppercase border border-blue-200">
                      {c.category}
                    </span>
                    <span className="text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {c.published_at ? new Date(c.published_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Active'}
                    </span>
                    {c.expires_at && (
                      <span className="text-slate-400">
                        • Valid until {new Date(c.expires_at).toLocaleDateString('en-IN')}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{c.title}</h2>
                  {c.description && <p className="text-xs text-slate-600">{c.description}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {c.attachment_url && (
                    <a
                      href={c.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF
                    </a>
                  )}
                  {c.source === 'college_publications' && c.slug && (
                    <Link
                      to={`/news/${c.slug}`}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      Read Details
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const FAQ_CATEGORIES = [
  'All',
  'Admissions',
  'Academics',
  'Examinations',
  'Fees',
  'Facilities',
  'Student Services',
  'Parent Information',
  'Other',
];

export const PublicFaqPage = () => {
  useDocumentSeo({
    title: 'Frequently Asked Questions | College Portal',
    description: 'Search clear answers to common admissions, curriculum, examination, fee, facility, and parent questions.',
  });

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [faqs, setFaqs] = useState(() => getPublicCachedSnapshot('/public/faqs', { category: 'all' }) || []);
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot('/public/faqs', { category: 'all' }));

  useEffect(() => {
    const params = {
      category: category === 'All' ? 'all' : category.toLowerCase(),
      ...(search.trim() ? { search: search.trim() } : {}),
    };
    if (!getPublicCachedSnapshot('/public/faqs', params)) setLoading(true);
    fetchCachedPublic('/public/faqs', { params, ttlMs: 90_000 })
      .then((d) => setFaqs(Array.isArray(d) ? d : []))
      .catch(() => setFaqs([]))
      .finally(() => setLoading(false));
  }, [category, search]);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
              <HelpCircle className="w-3.5 h-3.5" /> Help &amp; Answers
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">Frequently Asked Questions</h1>
            <p className="text-sm text-slate-600 mt-2">
              Official answers maintained by college administration.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {FAQ_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                category === c ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-16 bg-slate-200/70 rounded-xl animate-pulse" />)}</div>
        ) : faqs.length === 0 ? (
          <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
            No FAQs matched your criteria. Have a specific question?{' '}
            <Link to="/contact" className="text-blue-600 font-semibold underline">Ask our college office</Link>.
          </div>
        ) : (
          <div className="space-y-3">
            {faqs.map((f) => {
              const isOpen = openId === f.id;
              return (
                <div key={f.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : f.id)}
                    className="w-full flex items-center justify-between gap-4 p-5 text-left"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">{f.category || 'General'}</span>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">{f.question}</div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-0 border-t border-slate-100 text-xs text-slate-700 leading-relaxed space-y-3">
                      <div className="pt-3" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(f.answer_html) }} />
                      {f.link_url && (
                        <Link to={f.link_url} className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline">
                          {f.link_label || 'Learn More'} →
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
