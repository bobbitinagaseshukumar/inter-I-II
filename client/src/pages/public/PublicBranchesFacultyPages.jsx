import React, { useEffect, useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  Users,
  Briefcase,
} from 'lucide-react';
import { apiClient } from '../../services/api/apiClient';
import { useDocumentSeo } from '../../context/PublicCmsContext';
import { fetchCachedPublic, getPublicCachedSnapshot } from '../../services/cache/publicDataCache';

export const PublicBranchesPage = () => {
  useDocumentSeo({
    title: 'Academic Branches & Streams (1st & 2nd Year) | College Portal',
    description: 'Explore Intermediate 1st and 2nd Year branches including MPC, BiPC, MA and specialized streams.',
  });

  const [branches, setBranches] = useState(() => getPublicCachedSnapshot('/public/branches') || []);
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot('/public/branches'));
  const [query, setQuery] = useState('');

  useEffect(() => {
    fetchCachedPublic('/public/branches', { ttlMs: 120_000 })
      .then((data) => setBranches(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.code?.toLowerCase().includes(q) ||
        b.name?.toLowerCase().includes(q) ||
        b.public_summary?.toLowerCase().includes(q)
    );
  }, [branches, query]);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
              <Layers className="w-3.5 h-3.5" /> Intermediate 1st & 2nd Year
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">Academic Branches & Programs</h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Live database-synchronized academic streams with board-aligned curricula, dedicated labs, and competitive guidance.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search branch (MPC, BiPC...)"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-200/70 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
            <p className="text-sm text-slate-600">No branches matched your filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((b) => (
              <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between hover:border-blue-400 transition-all">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-bold text-xs border border-blue-200">
                      {b.code}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{b.seat_capacity || 120} Seats</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{b.display_name || b.name}</h2>
                  <p className="text-sm text-slate-600 mt-2 line-clamp-3">
                    {b.public_summary || b.description || 'Structured 1st & 2nd Year Intermediate curriculum with board preparation.'}
                  </p>
                  {Array.isArray(b.subjects) && b.subjects.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Core Subjects</div>
                      <div className="flex flex-wrap gap-1.5">
                        {b.subjects.slice(0, 5).map((s) => (
                          <span key={s.id} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    to={`/academics/branches/${b.slug}`}
                    className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    Curriculum & Faculty <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/admissions/apply"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Apply
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PublicBranchDetailPage = () => {
  const { slug } = useParams();
  const [branch, setBranch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get(`/public/branches/${encodeURIComponent(slug)}`)
      .then((res) => setBranch(res?.data || null))
      .catch(() => setBranch(null))
      .finally(() => setLoading(false));
  }, [slug]);

  useDocumentSeo({
    title: branch?.seo_title || (branch ? `${branch.code} — ${branch.name} | College Portal` : 'Academic Branch'),
    description: branch?.seo_description || branch?.public_summary || branch?.description,
  });

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-16"><div className="h-48 bg-slate-100 rounded-2xl animate-pulse" /></div>;
  }

  if (!branch) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="text-2xl font-bold text-slate-900">Branch Not Found</h1>
        <Link to="/academics/branches" className="text-sm font-semibold text-blue-600 hover:underline">
          ← View all academic branches
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-slate-50/40 min-h-[75vh] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <Link to="/academics/branches" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to All Branches
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-md bg-blue-600 text-white text-xs font-bold">{branch.code}</span>
            <span className="px-3 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">{branch.branch_category || 'Intermediate Program'}</span>
            <span className="px-3 py-1 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold">Intake: {branch.seat_capacity || 120} Seats</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900">{branch.display_name || branch.name}</h1>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            {branch.public_summary || branch.description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 pt-6 border-t border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-600" /> Eligibility Criteria
              </h2>
              <p className="text-sm text-slate-600">{branch.eligibility_criteria || 'Pass in 10th Class / SSC or equivalent recognized board examination.'}</p>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-600" /> Higher Studies & Career Pathways
              </h2>
              <p className="text-sm text-slate-600">{branch.career_outcomes || 'Prepares students for university degree programs and competitive entrance tracks.'}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600" /> Prescribed Subjects (1st & 2nd Year)
            </h2>
            {branch.subjects?.length ? (
              <div className="space-y-2">
                {branch.subjects.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{sub.name}</div>
                      <div className="text-xs text-slate-500">{sub.code} • {sub.subject_type || 'Core'}</div>
                    </div>
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      {sub.year_name}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Core and language subjects configured by the Board of Intermediate Education.</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> Dedicated Branch Faculty
            </h2>
            {branch.faculty?.length ? (
              <div className="space-y-3">
                {branch.faculty.map((f) => (
                  <Link key={f.id} to={`/faculty/${f.slug}`} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
                      {f.first_name?.[0]}{f.last_name?.[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{f.full_name}</div>
                      <div className="text-xs text-slate-600 truncate">{f.designation} • {f.qualifications || f.specialization}</div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">View all faculty specialists in our <Link to="/faculty" className="text-blue-600 underline">Faculty Directory</Link>.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PublicFacultyDirectoryPage = () => {
  useDocumentSeo({
    title: 'Faculty Directory | Premier Junior College',
    description: 'Meet our qualified lecturers and heads of department across Science, Mathematics, and Humanities.',
  });

  const [faculty, setFaculty] = useState(() => getPublicCachedSnapshot('/public/faculty') || []);
  const [loading, setLoading] = useState(() => !getPublicCachedSnapshot('/public/faculty'));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');

  useEffect(() => {
    fetchCachedPublic('/public/faculty', { ttlMs: 120_000 })
      .then((data) => setFaculty(Array.isArray(data) ? data : []))
      .catch(() => setFaculty([]))
      .finally(() => setLoading(false));
  }, []);

  const departments = useMemo(
    () => ['all', ...Array.from(new Set(faculty.map((f) => f.department_name).filter(Boolean)))],
    [faculty]
  );
  const branchOptions = useMemo(
    () => ['all', ...Array.from(new Set(faculty.flatMap((f) => f.branches || []).filter(Boolean)))],
    [faculty]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty.filter((f) => {
      if (deptFilter !== 'all' && f.department_name !== deptFilter) return false;
      if (branchFilter !== 'all' && !(f.branches || []).includes(branchFilter)) return false;
      if (!q) return true;
      return (
        f.full_name?.toLowerCase().includes(q) ||
        f.designation?.toLowerCase().includes(q) ||
        f.department_name?.toLowerCase().includes(q) ||
        f.specialization?.toLowerCase().includes(q)
      );
    });
  }, [faculty, search, deptFilter, branchFilter]);

  return (
    <div className="bg-slate-50/40 min-h-[75vh]">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Academic Mentors
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">Faculty Directory</h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Experienced subject lecturers guiding 1st &amp; 2nd Year Intermediate learners. Private contact details remain protected.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 w-full lg:w-auto">
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
              {departments.map((d) => <option key={d} value={d}>{d === 'all' ? 'All Departments' : d}</option>)}
            </select>
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white">
              {branchOptions.map((b) => <option key={b} value={b}>{b === 'all' ? 'All Branches' : b}</option>)}
            </select>
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or subject..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <div key={i} className="h-56 bg-slate-200/70 rounded-2xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
            No public faculty profiles matched your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((f) => (
              <Link
                key={f.id}
                to={`/faculty/${f.slug}`}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-blue-400 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3.5">
                    {f.photo_url ? (
                      <img src={f.photo_url} alt={f.full_name} className="w-14 h-14 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-700 font-bold text-lg flex items-center justify-center border border-blue-200">
                        {f.first_name?.[0]}{f.last_name?.[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 truncate">{f.full_name}</h2>
                      <p className="text-xs font-semibold text-blue-600 truncate">{f.designation}</p>
                      {f.department_name && <p className="text-xs text-slate-500 truncate">{f.department_name}</p>}
                    </div>
                  </div>
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    {f.qualifications && <div><strong>Qualifications:</strong> {f.qualifications}</div>}
                    {f.specialization && <div><strong>Specialization:</strong> {f.specialization}</div>}
                    {Number(f.years_of_experience) > 0 && <div><strong>Experience:</strong> {f.years_of_experience}+ years</div>}
                  </div>
                </div>
                {Array.isArray(f.subjects) && f.subjects.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {f.subjects.slice(0, 4).map((s) => (
                      <span key={s} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">{s}</span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PublicFacultyDetailPage = () => {
  const { slug } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get(`/public/faculty/${encodeURIComponent(slug)}`)
      .then((res) => setProfile(res?.data || null))
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [slug]);

  useDocumentSeo({
    title: profile ? `${profile.full_name} — ${profile.designation} | Faculty` : 'Faculty Profile',
    description: profile?.bio || profile?.specialization,
  });

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-16"><div className="h-44 bg-slate-100 rounded-2xl animate-pulse" /></div>;

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <h1 className="text-2xl font-bold text-slate-900">Faculty Profile Unavailable</h1>
        <Link to="/faculty" className="text-sm font-semibold text-blue-600 hover:underline">← Back to Faculty Directory</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link to="/faculty" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Faculty Directory
      </Link>
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {profile.photo_url ? (
            <img src={profile.photo_url} alt={profile.full_name} className="w-24 h-24 rounded-2xl object-cover border border-slate-200" />
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-blue-50 text-blue-700 font-bold text-2xl flex items-center justify-center border border-blue-200">
              {profile.first_name?.[0]}{profile.last_name?.[0]}
            </div>
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{profile.full_name}</h1>
            <p className="text-sm font-semibold text-blue-600 mt-1">{profile.designation}{profile.department_name ? ` • ${profile.department_name}` : ''}</p>
            {profile.qualifications && <p className="text-xs text-slate-600 mt-1">{profile.qualifications}</p>}
          </div>
        </div>

        {profile.bio && (
          <div className="mt-6 pt-6 border-t border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 mb-2">Academic Biography</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{profile.bio}</p>
          </div>
        )}

        {profile.subjects?.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 mb-2">Subjects Taught</h2>
            <div className="flex flex-wrap gap-2">
              {profile.subjects.map((sub) => (
                <span key={sub} className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200">
                  {sub}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
