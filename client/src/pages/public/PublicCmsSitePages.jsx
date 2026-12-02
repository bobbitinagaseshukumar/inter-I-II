import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  FlaskConical,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiClient } from '../../services/api/apiClient';
import { usePublicCms, useDocumentSeo } from '../../context/PublicCmsContext';

const CmsBlockRenderer = ({ block, settings, branches }) => {
  const type = block?.type || 'text';

  if (type === 'hero_banner') {
    return (
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 text-white p-8 sm:p-10 mb-8 shadow-sm">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 border border-white/15 mb-3">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Official Overview
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{block.title}</h2>
        {block.subtitle && <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl leading-relaxed">{block.subtitle}</p>}
      </div>
    );
  }

  if (type === 'stats_strip') {
    const stats = settings?.quickStats?.length
      ? settings.quickStats
      : [
          { label: 'Years of Academic Legacy', value: '28+' },
          { label: 'Board Pass Record', value: '99.4%' },
          { label: 'Experienced Faculty', value: '65+' },
          { label: 'Smart Classrooms & Labs', value: '38' },
        ];
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-8">
        {stats.map((st, idx) => (
          <div key={idx} className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-700">{st.value}</div>
            <div className="text-xs text-slate-600 mt-1 font-medium">{st.label}</div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'feature_cards') {
    return (
      <section className="my-8">
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(block.items || []).map((item, idx) => (
            <div key={idx} className="p-6 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-blue-300 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'leadership_showcase') {
    return (
      <section className="my-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">Chairman&apos;s Message</div>
          <h3 className="text-lg font-bold text-slate-900">{settings?.chairmanName || 'Honorable Chairman'}</h3>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            {settings?.chairmanMessage || 'Education is the cornerstone of character and opportunity. We are committed to transparent academic excellence.'}
          </p>
        </div>
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">Principal&apos;s Desk</div>
          <h3 className="text-lg font-bold text-slate-900">{settings?.principalName || 'College Principal'}</h3>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            {settings?.principalMessage || 'We partner closely with parents and lecturers to nurture conceptual mastery and holistic growth.'}
          </p>
        </div>
      </section>
    );
  }

  if (type === 'facilities_showcase') {
    const facilities = settings?.facilitiesShowcase?.length ? settings.facilitiesShowcase : [];
    return (
      <section className="my-8">
        {block.title && <h2 className="text-xl font-bold text-slate-900 mb-4">{block.title}</h2>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {facilities.map((fac, idx) => (
            <div key={idx} className="p-6 rounded-xl border border-slate-200 bg-white shadow-xs flex gap-4">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{fac.title}</h3>
                  {fac.metric && <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">{fac.metric}</span>}
                </div>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{fac.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (type === 'branches_showcase') {
    return (
      <section className="my-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">{block.title || 'Academic Branches'}</h2>
          <Link to="/academics/branches" className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1">
            Explore all branches <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(branches || []).map((b) => (
            <Link key={b.id} to={`/academics/branches/${b.slug}`} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm transition-all">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">{b.code}</span>
              <h3 className="text-base font-bold text-slate-900 mt-1">{b.display_name || b.name}</h3>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3">{b.public_summary || b.description}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Intake: {b.seat_capacity || 120}</span>
                <span className="text-blue-600 font-semibold">View details →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="p-6 rounded-xl bg-white border border-slate-200 my-6">
      {block.title && <h3 className="text-lg font-bold text-slate-900">{block.title}</h3>}
      {block.subtitle && <p className="text-sm text-slate-600 mt-1">{block.subtitle}</p>}
      {block.body && <p className="text-sm text-slate-700 mt-3 leading-relaxed">{block.body}</p>}
    </div>
  );
};

export const CmsDynamicPage = ({ fixedSlug }) => {
  const params = useParams();
  const slug = fixedSlug || params.slug || 'about';
  const { bootstrap } = usePublicCms();

  const [page, setPage] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [pageRes, brRes] = await Promise.allSettled([
          apiClient.get(`/public/pages/${encodeURIComponent(slug)}`),
          apiClient.get('/public/branches'),
        ]);
        if (!active) return;
        if (pageRes.status === 'fulfilled' && pageRes.value?.data) {
          setPage(pageRes.value.data);
        } else {
          setError('The requested page is not published or could not be found.');
        }
        if (brRes.status === 'fulfilled' && Array.isArray(brRes.value?.data)) {
          setBranches(brRes.value.data);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  useDocumentSeo({
    title: page?.seo_title || (page?.title ? `${page.title} | ${bootstrap?.settings?.collegeName || 'College Portal'}` : undefined),
    description: page?.seo_description || page?.summary,
    noIndex: Boolean(page?.no_index),
  });

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 bg-slate-200 rounded" />
          <div className="h-4 w-full bg-slate-100 rounded" />
          <div className="h-48 w-full bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-slate-400 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">Page Not Available</h1>
        <p className="text-sm text-slate-600">{error || 'This page does not exist or has been unpublished.'}</p>
        <Link to="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">
          Return to Homepage <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const sections = Array.isArray(page.sections_json) ? page.sections_json : [];

  return (
    <div className="bg-slate-50/40 min-h-[70vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
            <Link to="/" className="hover:text-blue-600">Home</Link>
            <span>/</span>
            <span className="capitalize text-slate-700 font-medium">{page.page_type?.replace('_', ' ')}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">{page.title}</h1>
          {page.summary && <p className="text-base text-slate-600 mt-3 max-w-3xl leading-relaxed">{page.summary}</p>}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {sections.map((block, idx) => (
          <CmsBlockRenderer key={block.id || idx} block={block} settings={bootstrap?.settings} branches={branches} />
        ))}

        {page.content_html && (
          <article className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs prose prose-slate max-w-none prose-headings:font-bold prose-a:text-blue-600">
            <div dangerouslySetInnerHTML={{ __html: page.content_html }} />
          </article>
        )}

        <div className="mt-10 p-6 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <GraduationCap className="w-8 h-8 text-blue-600 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Interested in Admissions for 2026–2027?</h3>
              <p className="text-xs text-slate-600">Apply online or contact our campus counselors for personalized branch guidance.</p>
            </div>
          </div>
          <div className="flex gap-2.5 shrink-0">
            <Link to="/admissions/apply" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              Apply Online
            </Link>
            <Link to="/contact" className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold">
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CmsDynamicPage;
