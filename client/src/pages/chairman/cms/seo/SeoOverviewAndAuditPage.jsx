import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSearch,
  Globe,
  History,
  Image as ImageIcon,
  Link2Off,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

export const SeoOverviewAndAuditPage = ({ mode = 'overview' }) => {
  const [overview, setOverview] = useState(null);
  const [auditData, setAuditData] = useState({ runs: [], latestIssues: [] });
  const [revisions, setRevisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [runningAudit, setRunningAudit] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, auRes, revRes] = await Promise.all([
        apiClient.get('/seo/overview'),
        apiClient.get('/seo/audit/runs'),
        mode === 'history' || mode === 'overview' ? apiClient.get('/seo/history', { params: { limit: 60 } }) : Promise.resolve({ data: [] }),
      ]);
      setOverview(ovRes?.data || null);
      setAuditData(auRes?.data || { runs: [], latestIssues: [] });
      if (revRes?.data) setRevisions(revRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load SEO diagnostics' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunAudit = async () => {
    setRunningAudit(true);
    setNotice(null);
    try {
      const res = await apiClient.post('/seo/audit/run');
      setNotice({
        type: 'success',
        message: `Technical SEO audit finished: ${res?.data?.run?.pages_checked || 0} pages inspected, ${res?.data?.run?.issues_found || 0} findings logged.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'SEO audit failed' });
    } finally {
      setRunningAudit(false);
    }
  };

  const handleRestore = async (revId) => {
    setRestoringId(revId);
    setNotice(null);
    try {
      await apiClient.post(`/seo/history/${revId}/restore`);
      setNotice({ type: 'success', message: 'SEO snapshot restored cleanly and public metadata caches refreshed.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to restore SEO snapshot' });
    } finally {
      setRestoringId(null);
    }
  };

  const handleDownloadCsvReport = () => {
    const issues = auditData.latestIssues || [];
    const header = ['Severity', 'Route', 'Issue Type', 'Description', 'Suggested Action'];
    const rows = issues.map((i) =>
      [i.severity, i.route_path, i.issue_type, `"${String(i.description || '').replace(/"/g, '""')}"`, `"${String(i.suggested_action || '').replace(/"/g, '""')}"`].join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seo-technical-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = overview?.stats || {};
  const gsc = overview?.searchConsole || {};
  const latestIssues = auditData.latestIssues || [];
  const displayedIssues = latestIssues.filter((iss) => {
    if (mode === 'broken-links') {
      return ['potential_broken_internal_link', 'missing_media_object_file'].includes(iss.issue_type);
    }
    if (severityFilter !== 'all') return iss.severity === severityFilter;
    return true;
  });

  const headerTitle =
    mode === 'audit'
      ? 'Technical SEO Audit'
      : mode === 'broken-links'
      ? 'Broken Link & Asset Monitoring'
      : mode === 'reports'
      ? 'SEO Verification Reports'
      : mode === 'history'
      ? 'SEO Revision History'
      : 'SEO & Social Sharing Overview';

  return (
    <div className="space-y-6">
      <ChairmanHeader
        title={headerTitle}
        subtitle="Manage search engine visibility, structured metadata, canonical links, social sharing previews, and technical crawlability."
        badge="SEO Control Center"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(mode === 'audit' || mode === 'reports') && (
              <button
                type="button"
                onClick={handleDownloadCsvReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV Report
              </button>
            )}
            <button
              type="button"
              onClick={handleRunAudit}
              disabled={runningAudit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
              {runningAudit ? 'Scanning Database & Routes...' : 'Run Real SEO Audit'}
            </button>
          </div>
        }
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {overview?.globalSettings?.default_robots?.index === false && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-start gap-3 text-rose-900">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold">Critical Indexing Alert: Global indexing is currently turned OFF (`noindex`).</p>
            <p className="mt-0.5">
              Search engines are instructed not to index any public college page. Enable indexing under{' '}
              <Link to="/admin/website/seo/global" className="underline font-semibold">Global SEO Settings</Link> when ready for public search traffic.
            </p>
          </div>
        </div>
      )}

      {mode === 'overview' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Tracked Public Routes</span>
                <Globe className="w-4 h-4 text-blue-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.totalTrackedPages ?? 0}</p>
              <p className="mt-1 text-[11px] text-slate-500">{stats.sitemapIncludedCount ?? 0} included in XML sitemap</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Missing Title / Meta Desc</span>
                <FileSearch className="w-4 h-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.pagesMissingMeta ?? 0}</p>
              <p className="mt-1 text-[11px] text-slate-500">{stats.pagesMissingSocialImage ?? 0} missing custom OG image</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Active Redirect Rules</span>
                <ExternalLink className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.activeRedirectsCount ?? 0}</p>
              <p className="mt-1 text-[11px] text-slate-500">{stats.noindexPagesCount ?? 0} route(s) set to noindex</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                <span>Images Missing Alt Text</span>
                <ImageIcon className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{loading ? '—' : stats.imagesMissingAltCount ?? 0}</p>
              <p className="mt-1 text-[11px] text-slate-500">Out of {stats.totalImagesCount ?? 0} active library images</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Quick SEO Actions & Tools</h2>
                  <p className="text-xs text-slate-500">Edit real titles, social preview cards, schema markup, and sitemaps directly.</p>
                </div>
                <span className="text-[11px] font-mono text-slate-500">SEO Cache v{overview?.cacheVersions?.seoVersion || 1}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { label: 'Homepage SEO', path: '/admin/website/seo/homepage', desc: 'Title, H1 alignment, canonical & schema' },
                  { label: 'Page SEO Manager', path: '/admin/website/seo/pages', desc: 'All 18+ public routes & CMS pages' },
                  { label: 'Search & Social Preview', path: '/admin/website/seo/preview', desc: 'SERP snippet & Open Graph card estimator' },
                  { label: 'Structured Data', path: '/admin/website/seo/structured-data', desc: 'EducationalOrganization JSON-LD builder' },
                  { label: 'Sitemap & Robots', path: '/admin/website/seo/sitemap', desc: 'Live XML sitemap & crawler rules' },
                  { label: 'Redirect Rules', path: '/admin/website/seo/redirects', desc: '301/302 URL preservation & loop guard' },
                ].map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="rounded-lg border border-slate-200 p-3 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                  >
                    <p className="text-xs font-bold text-slate-900">{item.label}</p>
                    <p className="mt-1 text-[11px] text-slate-500 leading-snug">{item.desc}</p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Search Console Status</h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    gsc.connection_status === 'connected'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {gsc.connection_status || 'unconfigured'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {gsc.connection_status === 'connected'
                  ? `Connected property: ${gsc.property_identifier}`
                  : 'Google Search Console API credentials are not configured yet. Real crawl/impression metrics only appear once connected.'}
              </p>
              <Link
                to="/admin/website/seo/search-console"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Configure Verification & Credentials →
              </Link>
              <hr className="border-slate-100" />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Latest Technical Audit</p>
                {auditData.runs?.[0] ? (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Checked {auditData.runs[0].pages_checked} pages • {auditData.runs[0].checks_passed} checks passed •{' '}
                    {auditData.runs[0].issues_found} actionable issues found.
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">No audit executed yet. Click &ldquo;Run Real SEO Audit&rdquo; above.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {(mode === 'overview' || mode === 'audit' || mode === 'broken-links' || mode === 'reports') && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {mode === 'broken-links' ? 'Broken Link & Missing Asset Checks' : 'Real Technical SEO Findings'}
              </h2>
              <p className="text-xs text-slate-500">
                Inspects live database metadata, canonical conflicts, alt attributes, media object health, and internal links.
              </p>
            </div>
            {mode !== 'broken-links' && (
              <div className="flex items-center gap-1.5">
                {['all', 'critical', 'warning', 'info'].map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                      severityFilter === sev ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            )}
          </div>

          {displayedIssues.length === 0 ? (
            <div className="rounded-lg border border-dashed border-emerald-200 bg-emerald-50/50 p-6 text-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-emerald-900">
                {auditData.runs?.length ? 'No matching issues detected in latest scan.' : 'Run your first SEO audit scan to inspect routes.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {displayedIssues.map((iss) => (
                <div key={iss.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          iss.severity === 'critical'
                            ? 'bg-rose-100 text-rose-700'
                            : iss.severity === 'warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {iss.severity}
                      </span>
                      <code className="text-xs font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">{iss.route_path}</code>
                      <span className="text-[11px] text-slate-400">{iss.issue_type}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-800">{iss.description}</p>
                    {iss.suggested_action && <p className="text-[11px] text-slate-500">Suggested: {iss.suggested_action}</p>}
                  </div>
                  {iss.fix_route && (
                    <Link
                      to={iss.fix_route}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Fix Issue →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(mode === 'history' || mode === 'overview') && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">SEO Change History & Snapshots</h2>
          </div>
          {revisions.length === 0 ? (
            <p className="text-xs text-slate-500">No SEO changes logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {revisions.map((rev) => (
                <div key={rev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {rev.target_type}
                      </span>
                      {rev.route_path && <code className="text-xs font-mono text-blue-700">{rev.route_path}</code>}
                      <span className="text-xs text-slate-800 font-semibold">{rev.change_summary}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      By {rev.changed_by_name || 'Chairman'} • {new Date(rev.changed_at).toLocaleString()}
                    </p>
                  </div>
                  {rev.previous_values && (rev.target_type === 'global' || rev.target_type === 'page') && (
                    <button
                      type="button"
                      onClick={() => handleRestore(rev.id)}
                      disabled={restoringId === rev.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {restoringId === rev.id ? 'Restoring...' : 'Restore Previous'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SeoOverviewAndAuditPage;
