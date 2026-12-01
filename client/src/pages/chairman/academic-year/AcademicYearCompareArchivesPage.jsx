import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, Archive, RotateCcw, Eye, Lock, X } from 'lucide-react';
import apiClient from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton } from '../ChairmanShared';
import { formatINR, formatDate } from '../../../components/fees/feeUtils';

export const AcademicYearCompareArchivesPage = ({ mode = 'comparison' }) => {
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [comparison, setComparison] = useState([]);

  const [archives, setArchives] = useState([]);
  const [search, setSearch] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [correctionModal, setCorrectionModal] = useState(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionDesc, setCorrectionDesc] = useState('');

  const loadComparison = useCallback(async (ids) => {
    setLoading(true);
    try {
      const res = await apiClient.get('/academic-years/compare', {
        params: ids?.length ? { ids: ids.join(',') } : {},
      });
      setComparison(res?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadArchives = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/academic-years/archives', { params: { search } });
      setArchives(res?.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (mode === 'comparison') {
      apiClient.get('/academic-years').then((res) => {
        const list = res?.data?.items || [];
        setYears(list);
        const initial = list.slice(0, 3).map((y) => y.id);
        setSelectedIds(initial);
        loadComparison(initial);
      });
    } else {
      loadArchives();
    }
  }, [mode, loadComparison, loadArchives]);

  if (mode === 'archives') {
    const handleRestore = async (yr) => {
      await apiClient.post(`/academic-years/${yr.id}/restore`);
      setNotice({ type: 'success', message: `Archived year "${yr.name}" restored cleanly.` });
      await loadArchives();
    };

    const handleCorrectionSubmit = async (e) => {
      e.preventDefault();
      if (!correctionModal || !correctionReason.trim()) return;
      await apiClient.patch(`/academic-years/${correctionModal.id}`, {
        description: correctionDesc,
        reason: correctionReason,
        is_controlled_correction: true,
      });
      setNotice({ type: 'success', message: 'Controlled historical correction recorded in immutable audit log.' });
      setCorrectionModal(null);
      await loadArchives();
    };

    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Institution Setup • Part 11"
          title="Previous Academic Year Archives & Historical Ledger"
          subtitle="Inspect completed & archived years in read-only safe mode, view historical student/fee snapshots, or apply audited chairman corrections."
          actions={
            <input
              placeholder="Search archived year..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading historical archives...</div>
          ) : archives.length === 0 ? (
            <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No archived or completed previous academic years yet.</div>
          ) : archives.map((yr) => (
            <div key={yr.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold text-slate-400">{yr.code || `AY-${yr.id}`}</span>
                  <h3 className="text-base font-bold text-slate-900">{yr.name}</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] uppercase inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {yr.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>Enrolled Students: <strong>{yr.student_count ?? 0}</strong></div>
                <div>Fees Collected: <strong>{formatINR(yr.total_collected || 0)}</strong></div>
                <div>Start: <strong>{formatDate(yr.start_date)}</strong></div>
                <div>End: <strong>{formatDate(yr.end_date)}</strong></div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 font-semibold">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiClient.get(`/academic-years/${yr.id}/summary`);
                    setSnapshot(res?.data);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View Historical Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => { setCorrectionModal(yr); setCorrectionDesc(yr.description || ''); setCorrectionReason(''); }}
                  className="px-3 py-1.5 rounded-lg border border-amber-200 text-amber-800 hover:bg-amber-50"
                >
                  Controlled Correction
                </button>
                {yr.is_archived && (
                  <button type="button" onClick={() => handleRestore(yr)} className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1">
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {snapshot && (
          <div className="fixed inset-0 z-[1500] bg-slate-950/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900">Read-Only Historical Archive: {snapshot.name}</h3>
                <button type="button" onClick={() => setSnapshot(null)}><X className="w-4 h-4" /></button>
              </div>
              <div>Periods ({snapshot.periods?.length || 0}): {(snapshot.periods || []).map((p) => p.period_name).join(', ')}</div>
              <div>Configured Branches ({snapshot.branches?.length || 0}): {(snapshot.branches || []).map((b) => b.branch_code).join(', ')}</div>
              <div>Calendar Events ({snapshot.events?.length || 0}) • Holidays ({snapshot.holidays?.length || 0})</div>
            </div>
          </div>
        )}

        {correctionModal && (
          <div className="fixed inset-0 z-[1500] bg-slate-950/60 flex items-center justify-center p-4">
            <form onSubmit={handleCorrectionSubmit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Audited Historical Correction ({correctionModal.name})</h3>
              <input required placeholder="Mandatory Audit Remarks / Authorization Note *" value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <textarea rows={3} placeholder="Updated historical description" value={correctionDesc} onChange={(e) => setCorrectionDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCorrectionModal(null)} className="px-3 py-2 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Apply Audited Correction</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ==================== ACADEMIC YEAR COMPARISON ====================
  const maxStu = Math.max(1, ...comparison.map((c) => Number(c.studentsCount || 0)));
  const maxFee = Math.max(1, ...comparison.map((c) => Number(c.finance?.collected || 0)));

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Institution Setup • Part 10"
        title="Multi-Year Performance & Financial Comparison"
        subtitle="Compare enrollment growth, branch strength, admission conversion, and strictly scoped fee recovery side-by-side using real SQL aggregation."
        actions={
          <ExportCsvButton
            filename="academic-year-comparison.csv"
            columns={[
              { key: 'name', label: 'Academic Year' },
              { key: 'studentsCount', label: 'Students' },
              { key: 'sectionsCount', label: 'Sections' },
              { key: 'status', label: 'Status' },
            ]}
            rows={comparison}
          />
        }
      />

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold text-slate-700">Select Years to Compare:</span>
        {years.map((y) => {
          const active = selectedIds.includes(y.id);
          return (
            <button
              key={y.id}
              type="button"
              onClick={() => {
                const next = active ? selectedIds.filter((i) => i !== y.id) : [...selectedIds, y.id];
                setSelectedIds(next);
                if (next.length > 0) loadComparison(next);
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {y.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">Aggregating year-wise records...</div>
        ) : comparison.map((c) => (
          <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="font-bold text-base text-slate-900 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-blue-600" />{c.name}</div>
              <span className="uppercase font-bold text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700">{c.status}</span>
            </div>

            <div>
              <div className="flex justify-between mb-1"><span>Enrolled Students</span><strong>{c.studentsCount}</strong></div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-blue-600" style={{ width: `${Math.round((c.studentsCount / maxStu) * 100)}%` }} /></div>
            </div>

            <div>
              <div className="flex justify-between mb-1"><span>Fees Collected</span><strong>{formatINR(c.finance?.collected || 0)}</strong></div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-600" style={{ width: `${Math.round((Number(c.finance?.collected || 0) / maxFee) * 100)}%` }} /></div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
              <div>Sections Active: <strong>{c.sectionsCount}</strong></div>
              <div>Admissions Approved: <strong>{c.admissions?.approved_apps ?? 0}/{c.admissions?.total_apps ?? 0}</strong></div>
              <div>Assigned Fees: <strong>{formatINR(c.finance?.assigned || 0)}</strong></div>
              <div>Pending Dues: <strong>{formatINR(c.finance?.dues || 0)}</strong></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AcademicYearCompareArchivesPage;
