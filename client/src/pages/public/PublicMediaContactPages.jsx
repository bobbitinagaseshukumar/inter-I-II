import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Search,
  Send,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/api/apiClient';
import { usePublicCms, useDocumentSeo } from '../../context/PublicCmsContext';
import { fetchCachedPublic, getPublicCachedSnapshot } from '../../services/cache/publicDataCache';

export const PublicEventsNewsPage = ({ defaultTab = 'all' }) => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(defaultTab);
  const [items, setItems] = useState(() => ({
    events: getPublicCachedSnapshot('/public/events', { limit: 30 })?.publications || [],
    news: getPublicCachedSnapshot('/public/news', { limit: 30 })?.publications || [],
    notices: getPublicCachedSnapshot('/public/notices', { limit: 30 })?.publications || [],
  }));
  const [detail, setDetail] = useState(() => (slug ? getPublicCachedSnapshot(`/public/publications/${encodeURIComponent(slug)}`) : null));
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [loading, setLoading] = useState(() => {
    if (slug) return !getPublicCachedSnapshot(`/public/publications/${encodeURIComponent(slug)}`);
    return !getPublicCachedSnapshot('/public/news', { limit: 30 });
  });

  useDocumentSeo({
    title: detail ? `${detail.title} | Campus Updates` : 'Events, News & Official Circulars',
    description: detail?.summary || 'Latest institutional events, academic news dispatches, and official circulars.',
  });

  useEffect(() => {
    if (slug) {
      const ep = `/public/publications/${encodeURIComponent(slug)}`;
      if (!getPublicCachedSnapshot(ep)) setLoading(true);
      fetchCachedPublic(ep, { ttlMs: 120_000 })
        .then((data) => setDetail(data || null))
        .catch(() => {})
        .finally(() => setLoading(false));
      return;
    }

    const params = { limit: 30, ...(search ? { search } : {}) };
    if (!getPublicCachedSnapshot('/public/news', params)) setLoading(true);
    Promise.allSettled([
      fetchCachedPublic('/public/events', { params, ttlMs: 60_000 }),
      fetchCachedPublic('/public/news', { params, ttlMs: 60_000 }),
      fetchCachedPublic('/public/notices', { params, ttlMs: 60_000 }),
    ])
      .then(([ev, nw, nt]) => {
        setItems({
          events: ev.status === 'fulfilled' ? ev.value?.publications || [] : [],
          news: nw.status === 'fulfilled' ? nw.value?.publications || [] : [],
          notices: nt.status === 'fulfilled' ? nt.value?.publications || [] : [],
        });
      })
      .finally(() => setLoading(false));
  }, [slug, search]);

  if (slug) {
    if (loading) return <div className="max-w-4xl mx-auto px-4 py-16"><div className="h-48 bg-slate-100 rounded-2xl animate-pulse" /></div>;
    if (!detail) {
      return (
        <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
          <h1 className="text-2xl font-bold text-slate-900">Announcement Not Found</h1>
          <Link to="/events" className="text-sm font-semibold text-blue-600 hover:underline">← View all updates</Link>
        </div>
      );
    }
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <Link to="/events" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Events & News
        </Link>
        <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
          <span className="px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-bold uppercase border border-blue-200">
            {detail.content_type}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{detail.title}</h1>
          <p className="text-xs text-slate-500">
            Published {new Date(detail.publish_at || detail.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </p>
          {detail.summary && <p className="text-base text-slate-700 font-medium leading-relaxed">{detail.summary}</p>}
          {detail.content_body && <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{detail.content_body}</div>}
        </article>
      </div>
    );
  }

  const combined = [
    ...items.notices.map((x) => ({ ...x, _group: 'notices' })),
    ...items.events.map((x) => ({ ...x, _group: 'events' })),
    ...items.news.map((x) => ({ ...x, _group: 'news' })),
  ].filter((x) => tab === 'all' || x._group === tab);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
              <Newspaper className="w-3.5 h-3.5" /> Campus Publications
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">Events, News & Official Notices</h1>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter notices, news, events..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Updates' },
            { id: 'notices', label: `Notices (${items.notices.length})` },
            { id: 'events', label: `Events (${items.events.length})` },
            { id: 'news', label: `News (${items.news.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                tab === t.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => <div key={i} className="h-44 bg-slate-200/70 rounded-2xl animate-pulse" />)}
          </div>
        ) : combined.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
            No published updates matched your criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {combined.map((pub) => (
              <Link
                key={pub.id}
                to={`/${pub._group === 'events' ? 'events' : 'news'}/${pub.slug}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-blue-400 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      {pub.content_type}
                    </span>
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(pub.publish_at || pub.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 line-clamp-2">{pub.title}</h2>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-3">{pub.summary}</p>
                </div>
                <span className="text-xs font-semibold text-blue-600 mt-4 inline-block">Read full circular →</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PublicGalleryPage = () => {
  const { slug } = useParams();
  const [albums, setAlbums] = useState([]);
  const [media, setMedia] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [loading, setLoading] = useState(true);

  useDocumentSeo({ title: selectedAlbum ? `${selectedAlbum.title} | Gallery` : 'Campus Photo & Media Gallery' });

  useEffect(() => {
    setLoading(true);
    if (slug) {
      apiClient
        .get(`/public/gallery/${encodeURIComponent(slug)}`)
        .then((res) => {
          setSelectedAlbum(res?.data?.album || null);
          setMedia(res?.data?.items || []);
        })
        .catch(() => setSelectedAlbum(null))
        .finally(() => setLoading(false));
    } else {
      apiClient
        .get('/public/gallery')
        .then((res) => {
          setAlbums(res?.data?.albums || []);
          setMedia(res?.data?.media || []);
          setSelectedAlbum(null);
        })
        .finally(() => setLoading(false));
    }
  }, [slug]);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          {selectedAlbum ? (
            <>
              <Link to="/gallery" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 mb-3">
                <ArrowLeft className="w-3.5 h-3.5" /> All Albums
              </Link>
              <h1 className="text-3xl font-extrabold text-slate-900">{selectedAlbum.title}</h1>
              {selectedAlbum.description && <p className="text-sm text-slate-600 mt-2">{selectedAlbum.description}</p>}
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
                <ImageIcon className="w-3.5 h-3.5" /> Campus Moments
              </span>
              <h1 className="text-3xl font-extrabold text-slate-900">Campus Gallery & Albums</h1>
            </>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">{[1, 2, 3].map((i) => <div key={i} className="h-56 bg-slate-200 rounded-2xl animate-pulse" />)}</div>
        ) : (
          <>
            {!slug && albums.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {albums.map((a) => (
                  <Link key={a.id} to={`/gallery/${a.slug}`} className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:border-blue-400 transition-all">
                    <div className="aspect-video bg-slate-100 overflow-hidden">
                      {a.cover_image_url ? (
                        <img src={a.cover_image_url} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400"><ImageIcon className="w-8 h-8" /></div>
                      )}
                    </div>
                    <div className="p-5">
                      <span className="text-[11px] font-semibold text-blue-600 uppercase">{a.category}</span>
                      <h2 className="text-base font-bold text-slate-900 mt-1">{a.title}</h2>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{a.description}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {media.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-4">{selectedAlbum ? 'Photos & Media' : 'Recent Campus Media'}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {media.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLightboxItem(m)}
                      className="group relative aspect-square rounded-xl overflow-hidden bg-slate-100 border border-slate-200 text-left"
                    >
                      <img src={m.url} alt={m.alt_text || m.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 p-2.5 text-white">
                        <div className="text-xs font-semibold truncate">{m.title}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {lightboxItem && (
        <div className="fixed inset-0 z-[1600] bg-black/80 flex items-center justify-center p-4" onClick={() => setLightboxItem(null)}>
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">{lightboxItem.title}</h3>
              <button type="button" onClick={() => setLightboxItem(null)} className="p-1 text-slate-500 hover:text-slate-900"><X className="w-5 h-5" /></button>
            </div>
            <img src={lightboxItem.url} alt={lightboxItem.alt_text || lightboxItem.title} className="w-full max-h-[70vh] object-contain bg-slate-950" />
            {lightboxItem.caption && <p className="p-4 text-xs text-slate-600">{lightboxItem.caption}</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export const PublicDownloadsPage = () => {
  useDocumentSeo({ title: 'Prospectus, Syllabi & Public Downloads | College Portal' });
  const [docs, setDocs] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get('/public/documents', { params: { category } })
      .then((res) => setDocs(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setDocs([]))
      .finally(() => setLoading(false));
  }, [category]);

  const handleOpenDoc = async (doc) => {
    try {
      await apiClient.post(`/public/documents/${encodeURIComponent(doc.slug)}/download`);
    } catch {
      // Non-fatal analytics increment
    }
    if (doc.file_url) {
      window.open(doc.file_url, doc.file_url.startsWith('/') ? '_self' : '_blank', 'noopener');
    }
  };

  return (
    <div className="bg-slate-50/40 min-h-[75vh] py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
          <h1 className="text-3xl font-extrabold text-slate-900">Downloads, Prospectus & Official Forms</h1>
          <p className="text-sm text-slate-600 mt-2">Official documents published by the college administration.</p>
          <div className="flex flex-wrap gap-2 mt-5">
            {['all', 'prospectus', 'academic_calendar', 'syllabus', 'scholarship_form', 'circular'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border ${
                  category === cat ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-44 bg-slate-200 rounded-2xl animate-pulse" />
        ) : (
          <div className="space-y-3">
            {docs.map((d) => (
              <div key={d.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">{d.title}</h2>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{d.academic_year}</span>
                    </div>
                    {d.description && <p className="text-xs text-slate-600 mt-1">{d.description}</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenDoc(d)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                >
                  <Download className="w-3.5 h-3.5" /> Open ({d.file_size_label || 'PDF'})
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PublicContactPage = () => {
  useDocumentSeo({ title: 'Contact Us & Campus Enquiry Desk | College Portal' });
  const { bootstrap } = usePublicCms();
  const s = bootstrap?.settings || {};

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    enquiry_type: 'admission',
    branch_interested: 'MPC',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiClient.post('/public/contact', form);
      setSubmittedRef(res?.data?.reference_number || 'RECEIVED');
      setForm({ full_name: '', email: '', phone: '', enquiry_type: 'admission', branch_interested: 'MPC', subject: '', message: '' });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to submit enquiry. Please verify fields and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50/40 min-h-[75vh] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">Contact Admissions & Campus Office</h1>
            <p className="text-sm text-slate-600">Reach our administrative desk for admission guidance, campus tours, or official records.</p>
            <div className="space-y-3 pt-2 text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-1" />
                <span>{s.address || 'College Road, Vidya Nagar'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{s.admissionPhone || s.phone || '+91 98765 43210'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{s.admissionEmail || s.email || 'admissions@collegeportal.edu'}</span>
              </div>
            </div>
            {s.campusMapEmbedUrl && (
              <div className="rounded-xl overflow-hidden border border-slate-200 h-56 mt-4">
                <iframe title="Campus Location" src={s.campusMapEmbedUrl} className="w-full h-full border-0" loading="lazy" />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
          <h2 className="text-xl font-bold text-slate-900 mb-1">Send an Enquiry</h2>
          <p className="text-xs text-slate-500 mb-6">Your enquiry is saved directly to the college office inbox with a tracking reference number.</p>

          {submittedRef ? (
            <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-base font-bold text-emerald-900">Enquiry Submitted</h3>
              <p className="text-sm text-emerald-800">
                Reference Code: <span className="font-mono font-bold">{submittedRef}</span>
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef('')}
                className="mt-2 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                Submit Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Full Name *</label>
                  <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Email *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Phone *</label>
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Enquiry Type</label>
                  <select value={form.enquiry_type} onChange={(e) => setForm({ ...form, enquiry_type: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white">
                    <option value="admission">Admission</option>
                    <option value="academic">Academic</option>
                    <option value="fee">Fee / Scholarship</option>
                    <option value="callback">Request Callback</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Branch</label>
                  <input value={form.branch_interested} onChange={(e) => setForm({ ...form, branch_interested: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Subject *</label>
                <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Message *</label>
                <textarea rows={4} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300" />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                <Send className="w-4 h-4" /> {submitting ? 'Submitting...' : 'Submit Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
