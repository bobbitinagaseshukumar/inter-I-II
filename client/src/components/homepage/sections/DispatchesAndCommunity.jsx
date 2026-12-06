import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, Star, X } from 'lucide-react';
import ResponsiveCmsImage from '../../media/ResponsiveCmsImage';
import SectionShell from './SectionShell';

export const NoticesSection = ({ section, bundle, onOpenPublication }) => {
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const items = (bundle?.notices || []).slice(0, limit);

  return (
    <section
      className="py-8 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="rounded-2xl border border-slate-200 bg-[#FAFAFA] p-5 sm:p-6 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4" style={{ color: 'var(--cms-accent, #2563EB)' }} />
              <h3 className="font-bold text-sm text-slate-900">
                {section?.heading || 'Official Circulars & Board Notifications'}
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase">
                Live Dispatch
              </span>
            </div>
            <Link to="/announcements" className="text-xs font-semibold hover:underline" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
              All Circulars →
            </Link>
          </div>
          {items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {items.map((notice) => (
                <div
                  key={notice.id}
                  onClick={() => onOpenPublication?.(notice)}
                  className="cursor-pointer p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-500/50 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {notice.notice_number || 'CIRCULAR'}
                      </span>
                      {notice.notice_is_urgent && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full uppercase">
                          Urgent
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-xs text-slate-900">{notice.title}</h4>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-1">{notice.summary}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-medium text-blue-600">Read circular →</span>
                    <span>{new Date(notice.publish_at || notice.created_at || new Date()).toLocaleDateString('en-IN')}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-4 text-center">No active institutional notices published yet.</p>
          )}
        </div>
      </div>
    </section>
  );
};

export const NewsSection = ({ section, visibleSections, bundle, onOpenPublication }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const visibleKeys = useMemo(() => new Set((visibleSections || []).map((s) => s.section_key)), [visibleSections]);

  const dispatchTabs = useMemo(() => {
    const tabs = [];
    if (visibleKeys.has('news')) tabs.push({ id: 'news', label: 'Campus News', count: bundle?.news?.length || 0 });
    if (visibleKeys.has('timetables')) tabs.push({ id: 'timetables', label: 'Class Timetables', count: bundle?.timetables?.length || 0 });
    if (visibleKeys.has('exams')) tabs.push({ id: 'exams', label: 'Examinations', count: bundle?.exams?.length || 0 });
    if (visibleKeys.has('holidays')) tabs.push({ id: 'holidays', label: 'Holiday Recesses', count: bundle?.holidays?.length || 0 });
    return tabs;
  }, [visibleKeys, bundle]);

  const [activeTab, setActiveTab] = useState(dispatchTabs[0]?.id || 'news');
  useEffect(() => {
    if (dispatchTabs.length > 0 && !dispatchTabs.some((t) => t.id === activeTab)) {
      setActiveTab(dispatchTabs[0].id);
    }
  }, [dispatchTabs, activeTab]);

  if (dispatchTabs.length === 0) return null;

  return (
    <section
      id="news"
      className="scroll-mt-20 py-12 sm:py-16 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
              {cfg.eyebrow || 'Campus Dispatch & Announcements'}
            </span>
            <h2 className="text-3xl font-bold tracking-tight mt-1.5" style={{ color: 'var(--cms-heading-color, #171717)' }}>
              {section?.heading || 'Official News, Timetables & Examinations'}
            </h2>
            <p className="text-xs text-[#626A73] mt-1">
              {section?.subheading || 'Real-time collegiate updates published from centralized Announcements.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 p-1 bg-[#F7F8FA] border border-[#E8EAED] rounded-xl text-xs font-semibold">
            {dispatchTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === tab.id ? 'bg-white shadow-2xs font-bold border border-slate-200/80' : 'text-[#626A73]'
                }`}
                style={activeTab === tab.id ? { color: 'var(--cms-accent, #2563EB)' } : undefined}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] px-1.5 rounded-full bg-slate-100 text-slate-500">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'news' && (() => {
          const newsList = (bundle?.news || []).slice(0, limit);
          const newsGrid =
            newsList.length === 1
              ? 'grid grid-cols-1 max-w-xl'
              : newsList.length === 2 || newsList.length === 4
              ? 'grid grid-cols-1 md:grid-cols-2 gap-5'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5';
          return (
          <div className={newsGrid}>
            {newsList.map((art) => (
              <div
                key={art.id}
                onClick={() => onOpenPublication?.(art)}
                className="cursor-pointer bg-white border overflow-hidden shadow-xs hover:border-blue-400/60 flex flex-col justify-between"
                style={{ borderRadius: 'var(--cms-card-radius, 16px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}
              >
                <div>
                  {art.featured_image_url && (
                    <div className="h-44 overflow-hidden bg-slate-100">
                      <ResponsiveCmsImage src={art.featured_image_url} alt={art.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5 space-y-2">
                    <span className="text-[10px] font-bold uppercase bg-blue-50 px-2 py-0.5 rounded" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                      {art.news_category || 'Campus News'}
                    </span>
                    <h3 className="text-sm font-bold text-[#171717]">{art.title}</h3>
                    <p className="text-xs text-[#626A73] line-clamp-2">{art.summary}</p>
                  </div>
                </div>
                <div className="px-5 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-semibold text-blue-600">Read Article →</span>
                  <span>{new Date(art.publish_at || art.created_at || new Date()).toLocaleDateString('en-IN')}</span>
                </div>
              </div>
            ))}
            {(!bundle?.news || bundle.news.length === 0) && (
              <div className="col-span-full p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                No news articles published yet. Visit <Link to="/announcements" className="text-blue-600 underline font-semibold">Announcements</Link>.
              </div>
            )}
          </div>
          );
        })()}

        {activeTab !== 'news' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(bundle?.[activeTab] || []).slice(0, limit).map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenPublication?.(item)}
                className="cursor-pointer p-5 rounded-xl border border-[#E8EAED] bg-white shadow-2xs"
              >
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                  {activeTab}
                </span>
                <h4 className="font-bold text-sm text-slate-900 mt-2">{item.holiday_name || item.title}</h4>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.summary || item.start_date}</p>
              </div>
            ))}
            {(!bundle?.[activeTab] || bundle[activeTab].length === 0) && (
              <div className="col-span-full p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                No {activeTab} published yet.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export const GallerySection = ({ section, bootstrap, bundle, liveSettings }) => {
  const cfg = section?.section_config || {};
  const layout = section?.layout_style || 'grid';
  const limit = Math.max(1, Number(section?.max_items) || 8);
  const [catFilter, setCatFilter] = useState('all');
  const [lightboxItem, setLightboxItem] = useState(null);

  const curatedPhotos = Array.isArray(cfg.photos) ? cfg.photos.filter((p) => p.isVisible !== false) : [];
  const rawItems =
    curatedPhotos.length > 0
      ? curatedPhotos.map((p, idx) => ({
          id: p.id || idx,
          title: p.caption || p.title || 'Campus Highlight',
          category: p.category || 'Campus',
          media_url: p.imageUrl || p.url,
          media: p.imageMedia,
          event_name: p.eventName || '',
          academic_year: p.academicYear || '',
        }))
      : bundle?.gallery?.length > 0
      ? bundle.gallery
      : (bootstrap?.galleryAlbums || []).map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          media_url: a.cover_image_url,
          media_type: 'image',
        }));

  if (rawItems.length === 0) return null;

  const categories = ['all', ...Array.from(new Set(rawItems.map((i) => i.category || 'Campus')))];
  const galleryItems = (catFilter === 'all' ? rawItems : rawItems.filter((i) => (i.category || 'Campus') === catFilter)).slice(0, limit);

  return (
    <SectionShell section={section} id="gallery" defaultBg="var(--cms-section-bg, #F7F8FA)">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Campus Visual Gallery'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1" style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || `Life at ${liveSettings.shortName}`}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {categories.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${catFilter === c ? 'text-white' : 'bg-white text-[#626A73] border border-[#E8EAED]'}`}
              style={catFilter === c ? { backgroundColor: 'var(--cms-btn-bg, #2563EB)' } : undefined}
            >
              {c}
            </button>
          ))}
          <Link to="/gallery" className="text-xs font-semibold hover:underline ml-2" style={{ color: 'var(--cms-link-color, #2563EB)' }}>
            Explore Full Gallery →
          </Link>
        </div>
      </div>

      <div
        className={
          layout === 'masonry'
            ? 'columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5'
            : layout === 'carousel'
            ? 'flex gap-5 overflow-x-auto pb-3 snap-x'
            : galleryItems.length <= 2
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-5'
            : galleryItems.length === 3
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5'
        }
      >
        {galleryItems.map((item) => (
          <div
            key={item.id}
            onClick={() => setLightboxItem(item)}
            className={`cursor-pointer overflow-hidden border bg-white shadow-xs group break-inside-avoid ${layout === 'carousel' ? 'min-w-[260px] snap-start' : ''}`}
            style={{ borderRadius: 'var(--cms-card-radius, 12px)', borderColor: 'var(--cms-border-color, #E8EAED)' }}
          >
            <div className={`${layout === 'masonry' ? 'min-h-[160px]' : 'h-44'} overflow-hidden bg-slate-100`}>
              <ResponsiveCmsImage
                src={item.media_url || 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&auto=format&fit=crop&q=80'}
                media={item.media}
                alt={item.alt_text || item.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
                  {item.category || 'Campus'}
                </span>
                {item.academic_year && <span className="text-[10px] text-[#626A73]">{item.academic_year}</span>}
              </div>
              <h4 className="text-xs font-bold text-[#171717] mt-0.5 truncate">{item.title}</h4>
              {item.event_name && <p className="text-[11px] text-[#626A73] truncate">{item.event_name}</p>}
            </div>
          </div>
        ))}
      </div>

      {lightboxItem && (
        <div
          className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div>
                <h4 className="text-sm font-bold text-slate-900">{lightboxItem.title}</h4>
                <p className="text-xs text-slate-500">{lightboxItem.category}{lightboxItem.event_name ? ` • ${lightboxItem.event_name}` : ''}</p>
              </div>
              <button type="button" onClick={() => setLightboxItem(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4 text-slate-700" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
              <ResponsiveCmsImage
                src={lightboxItem.media_url}
                media={lightboxItem.media}
                alt={lightboxItem.title}
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};

export const AchievementsSection = ({ section, bundle, liveSettings }) => {
  if (!liveSettings.showToppersOnHomepage) return null;
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 6);
  const toppers = (bundle?.toppers || []).map((t) => ({
    id: `top-${t.id}`,
    recipient_name: t.student_name,
    achievement_title: `${t.exam_name || 'Board Exam'} • ${t.branch_name || 'Merit'}`,
    rank_or_score: t.rank_title || `${t.marks_obtained || ''}${t.percentage ? ` (${t.percentage}%)` : ''}`,
    achieve_category: t.academic_year_label || 'Official Topper',
    photo_url: t.photo_url,
  }));
  const customCards = Array.isArray(cfg.cards) && cfg.cards.length > 0 ? cfg.cards : [];
  const list = (toppers.length > 0 ? toppers : (bundle?.achievements?.length > 0 ? bundle.achievements : customCards)).slice(0, limit);
  if (list.length === 0) return null;

  return (
    <section
      className="py-12 sm:py-16 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-section-bg, #F7F8FA)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Proven Track Record'}
          </span>
          <h2 className="text-3xl font-bold tracking-tight mt-1.5" style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Milestones of Collegiate Distinction'}
          </h2>
          <p className="text-xs text-[#626A73] mt-1.5">
            {section?.subheading || 'Celebrating verified achievers across competitive and board examinations.'}
          </p>
        </div>
        <div
          className={
            list.length === 1
              ? 'grid grid-cols-1 max-w-xs mx-auto gap-5'
              : list.length === 2
              ? 'grid grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto gap-5'
              : list.length === 3
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto gap-5'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5'
          }
        >
          {list.map((ach, idx) => (
            <div key={ach.id || idx} className="bg-white border border-slate-200 p-4 shadow-2xs text-center" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <div className="w-20 h-20 mx-auto rounded-full overflow-hidden border-2 border-blue-500 mb-3 bg-slate-100 flex items-center justify-center">
                {ach.photo_url ? (
                  <ResponsiveCmsImage src={ach.photo_url} alt={ach.recipient_name || ach.title} className="w-full h-full object-cover" />
                ) : (
                  <Award className="w-8 h-8 text-blue-600" />
                )}
              </div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-full inline-block">
                {ach.achieve_category || ach.category || 'Topper'}
              </span>
              <h4 className="font-bold text-sm text-slate-900 mt-2">{ach.recipient_name || ach.title}</h4>
              <p className="text-[11px] text-slate-500 font-medium">{ach.achievement_title || ach.description}</p>
              {(ach.rank_or_score || ach.score) && (
                <div className="mt-3 p-1.5 rounded-lg bg-slate-50 text-xs font-bold text-emerald-600">
                  {ach.rank_or_score || ach.score}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const ReviewsSection = ({ section, bootstrap }) => {
  const cfg = section?.section_config || {};
  const limit = Math.max(1, Number(section?.max_items) || 4);
  const revs = (bootstrap?.reviews || []).slice(0, limit);
  if (revs.length === 0) return null;

  return (
    <section
      className="py-16 border-b"
      style={{
        backgroundColor: section?.style_config?.backgroundColor || 'var(--cms-page-bg, #FFFFFF)',
        borderColor: 'var(--cms-border-color, #E8EAED)',
      }}
    >
      <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: 'var(--cms-max-width, 1280px)' }}>
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--cms-accent, #2563EB)' }}>
            {cfg.eyebrow || 'Community Voices'}
          </span>
          <h2 className="text-3xl font-bold tracking-tight mt-1.5" style={{ color: 'var(--cms-heading-color, #171717)' }}>
            {section?.heading || 'Parent & Student Reflections'}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {revs.map((rev) => (
            <div key={rev.id} className="p-6 border border-[#E8EAED] bg-[#F7F8FA] space-y-3" style={{ borderRadius: 'var(--cms-card-radius, 12px)' }}>
              <div className="flex items-center gap-1 text-amber-500">
                {Array.from({ length: Number(rev.rating) || 5 }).map((_, idx) => (
                  <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                ))}
              </div>
              <p className="text-xs text-[#626A73] leading-relaxed">&ldquo;{rev.review_text}&rdquo;</p>
              <div className="text-xs font-bold text-[#171717]">
                {rev.author_name} <span className="font-normal text-[#626A73] capitalize">• {rev.affiliation_type || 'parent'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
