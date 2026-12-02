import React, { useState, useEffect, useCallback } from 'react';
import { Barcode, Layers, AlertOctagon, ClipboardCheck } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LibInventoryCopiesPage({ mode = 'inventory' }) {
  const toast = useToast();
  const [books, setBooks] = useState([]);
  const [copies, setCopies] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [audits, setAudits] = useState([]);
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState('');
  const [copyForm, setCopyForm] = useState({
    book_id: '', accession_number: '', barcode: '', library_location_id: '', shelf_location: 'RACK-B1', condition: 'Good Condition',
  });
  const [incForm, setIncForm] = useState({
    copy_id: '', incident_category: 'Damaged by member', description: '', assessed_cost: 250,
  });
  const [auditName, setAuditName] = useState('');
  const [scanBarcode, setScanBarcode] = useState('');
  const [activeSessionId, setActiveSessionId] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [refRes, bkRes, cpRes, incRes, audRes] = await Promise.all([
        apiClient.get('/library/v2/reference-options'),
        apiClient.get('/library/v2/books'),
        apiClient.get('/library/v2/copies', {
          params: {
            search: search || undefined,
            status: mode === 'lost' ? 'lost' : mode === 'damaged' ? 'damaged' : undefined,
          },
        }),
        apiClient.get('/library/v2/incidents'),
        apiClient.get('/library/v2/inventory/sessions'),
      ]);
      const rf = refRes.data?.data || {};
      const bk = bkRes.data?.data || [];
      const cp = cpRes.data?.data || [];
      setLocations(rf.locations || []);
      setBooks(bk);
      setCopies(cp);
      setIncidents(incRes.data?.data || []);
      const sessions = audRes.data?.data || [];
      setAudits(sessions);
      setCopyForm((p) => ({
        ...p,
        book_id: p.book_id || bk[0]?.id || '',
        library_location_id: p.library_location_id || rf.locations?.[0]?.id || '',
      }));
      setIncForm((p) => ({ ...p, copy_id: p.copy_id || cp[0]?.id || '' }));
      setActiveSessionId((prev) => prev || sessions.find((s) => s.status === 'in_progress')?.id || '');
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load library inventory');
    }
  }, [mode, search, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddCopy = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/copies', copyForm);
      toast?.success('Physical copy registered with unique barcode & accession number.');
      setCopyForm((p) => ({ ...p, accession_number: '', barcode: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not register physical copy');
    }
  };

  const handleReportIncident = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/incidents', { ...incForm, assessed_cost: Number(incForm.assessed_cost || 0) });
      toast?.success('Lost / damaged book incident logged cleanly.');
      setIncForm((p) => ({ ...p, description: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not log incident');
    }
  };

  const handleStartAudit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/library/v2/inventory/sessions', { session_name: auditName || `Stock Audit ${new Date().toISOString().slice(0, 10)}` });
      setActiveSessionId(res.data?.data?.id || '');
      setAuditName('');
      toast?.success('Stock audit session started.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not start audit session');
    }
  };

  const handleScanBarcode = async (e) => {
    e.preventDefault();
    if (!activeSessionId) return;
    try {
      await apiClient.post(`/library/v2/inventory/sessions/${activeSessionId}/scan`, { barcode: scanBarcode, verification_status: 'verified' });
      setScanBarcode('');
      toast?.success('Barcode scanned into stock audit session.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Barcode scan failed');
    }
  };

  const handleCompleteAudit = async (id) => {
    try {
      await apiClient.post(`/library/v2/inventory/sessions/${id}/complete`);
      toast?.success('Inventory audit completed.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not complete audit');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'barcodes' ? 'Barcode & Accession Registration Desk'
              : mode === 'lost' ? 'Lost & Missing Books Tracker'
                : mode === 'damaged' ? 'Damaged Books & Condition Incidents'
                  : mode === 'audits' ? 'Library Stock Verification & Shelf Audits'
                    : 'Physical Copy Inventory'}
          </h1>
          <p className="text-sm text-slate-600">Track individual accessioned physical copies, barcodes, shelf locations, loss/damage incidents & stock audits.</p>
        </div>

        {(mode === 'inventory' || mode === 'copies' || mode === 'barcodes') && (
          <form onSubmit={handleAddCopy} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Barcode className="w-4 h-4 text-indigo-600" /> Register New Physical Copy
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={copyForm.book_id}
                onChange={(e) => setCopyForm((p) => ({ ...p, book_id: e.target.value }))}>
                <option value="">Select Book Title *</option>
                {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
              <input required placeholder="Accession No *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={copyForm.accession_number}
                onChange={(e) => setCopyForm((p) => ({ ...p, accession_number: e.target.value }))} />
              <input required placeholder="Barcode *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={copyForm.barcode}
                onChange={(e) => setCopyForm((p) => ({ ...p, barcode: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={copyForm.library_location_id}
                onChange={(e) => setCopyForm((p) => ({ ...p, library_location_id: e.target.value }))}>
                <option value="">Library Wing</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Add Copy</button>
            </div>
          </form>
        )}

        {(mode === 'lost' || mode === 'damaged') && (
          <form onSubmit={handleReportIncident} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-red-600" /> Log Lost / Damaged Book Incident
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select required className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={incForm.copy_id}
                onChange={(e) => setIncForm((p) => ({ ...p, copy_id: e.target.value }))}>
                <option value="">Select Physical Copy *</option>
                {copies.map((c) => <option key={c.id} value={c.id}>{c.accession_number} — {c.book_title}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={incForm.incident_category}
                onChange={(e) => setIncForm((p) => ({ ...p, incident_category: e.target.value }))}>
                <option value="Damaged by member">Damaged by member</option>
                <option value="Lost by member">Lost by member</option>
                <option value="Missing from shelf">Missing from shelf</option>
                <option value="Pages missing">Pages missing</option>
                <option value="Binding damaged">Binding damaged</option>
              </select>
              <input required placeholder="Description *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={incForm.description}
                onChange={(e) => setIncForm((p) => ({ ...p, description: e.target.value }))} />
              <div className="flex gap-2">
                <input type="number" min={0} placeholder="Cost ₹" className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={incForm.assessed_cost} onChange={(e) => setIncForm((p) => ({ ...p, assessed_cost: e.target.value }))} />
                <button type="submit" className="flex-1 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold">Record Incident</button>
              </div>
            </div>
          </form>
        )}

        {mode === 'audits' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" /> Stock Verification Audit Scanner
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form onSubmit={handleStartAudit} className="flex gap-2">
                <input placeholder="New Audit Session Name..." className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={auditName} onChange={(e) => setAuditName(e.target.value)} />
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Start Audit</button>
              </form>
              <form onSubmit={handleScanBarcode} className="flex gap-2">
                <input required placeholder="Scan Copy Barcode / Accession..." className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={scanBarcode} onChange={(e) => setScanBarcode(e.target.value)} />
                <button type="submit" disabled={!activeSessionId} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold disabled:opacity-50">
                  Verify Scan
                </button>
              </form>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="py-2 px-3">Session</th>
                    <th className="py-2 px-3">Expected</th>
                    <th className="py-2 px-3">Scanned / Verified</th>
                    <th className="py-2 px-3">Missing</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {audits.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-medium">{a.session_name} <span className="text-xs text-slate-500">({a.session_code})</span></td>
                      <td className="py-2 px-3">{a.total_expected_count}</td>
                      <td className="py-2 px-3">{a.scanned_count} / {a.verified_count}</td>
                      <td className="py-2 px-3 text-red-600">{a.missing_count}</td>
                      <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{a.status}</span></td>
                      <td className="py-2 px-3">
                        {a.status === 'in_progress' && (
                          <button onClick={() => handleCompleteAudit(a.id)} className="text-xs px-2.5 py-1 rounded bg-emerald-600 text-white">Complete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-600" /> Physical Copy Inventory ({copies.length})
            </h2>
            <input placeholder="Search accession / barcode / title..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Accession / Barcode</th>
                  <th className="py-2 px-3">Book Title</th>
                  <th className="py-2 px-3">Location & Shelf</th>
                  <th className="py-2 px-3">Condition</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Active Borrower</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {copies.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 px-3 font-mono text-xs">{c.accession_number}<div className="text-slate-500">{c.barcode}</div></td>
                    <td className="py-2 px-3 font-medium text-slate-900">{c.book_title}</td>
                    <td className="py-2 px-3 text-slate-600">{c.location_name || 'Main Library'} · {c.shelf_location || '—'}</td>
                    <td className="py-2 px-3 text-slate-600">{c.condition}</td>
                    <td className="py-2 px-3"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">{c.status}</span></td>
                    <td className="py-2 px-3 text-xs text-slate-600">{c.borrower_name ? `${c.borrower_name} (${c.member_number})` : '—'}</td>
                  </tr>
                ))}
                {!copies.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No physical copies matching filter.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {(mode === 'lost' || mode === 'damaged') && incidents.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Logged Incident Cases ({incidents.length})</h2>
            <div className="space-y-2">
              {incidents.map((i) => (
                <div key={i.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2 text-sm">
                  <div>
                    <span className="font-semibold">{i.incident_number}</span> · {i.book_title} ({i.accession_number}) — <span className="text-red-700">{i.incident_category}</span>
                    <div className="text-xs text-slate-500">{i.description}</div>
                  </div>
                  <div className="font-semibold text-slate-800">Assessed: ₹{Number(i.assessed_cost || 0).toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
