import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../../api/client';
import { ChairmanHeader, ToastBanner, ExportCsvButton, PrintPageButton } from '../ChairmanShared';

export default function StudentServicesGovernancePage({ mode = 'documents' }) {
  const [notice, setNotice] = useState(null);
  const [rows, setRows] = useState([]);
  const [refs, setRefs] = useState({ branches: [], sections: [], academicYears: [] });
  const [reportType, setReportType] = useState('complete_list');
  const [csvText, setCsvText] = useState('admission_number,first_name,last_name,primary_phone,branch_code,section_name\n');
  const [importPreview, setImportPreview] = useState(null);
  const [cfForm, setCfForm] = useState({ fieldKey: '', fieldLabel: '', fieldType: 'text', isRequired: false });

  const loadData = useCallback(async () => {
    try {
      const [rRes, sRes] = await Promise.all([apiClient.get('/sections/reference-options'), apiClient.get('/sections', { params: { limit: 150 } })]);
      const rd = rRes.data?.data || {};
      setRefs({ branches: rd.branches || [], sections: sRes.data?.data?.sections || [], academicYears: rd.academicYears || [] });

      if (mode === 'documents') setRows((await apiClient.get('/students/documents')).data?.data || []);
      else if (mode === 'id-cards') setRows((await apiClient.get('/students/id-cards')).data?.data?.cards || []);
      else if (mode === 'accounts') setRows((await apiClient.get('/students/accounts')).data?.data || []);
      else if (mode === 'reports') setRows((await apiClient.get('/students/reports', { params: { type: reportType } })).data?.data || []);
      else if (mode === 'custom-fields') setRows((await apiClient.get('/students/custom-fields')).data?.data || []);
      else if (mode === 'activity') setRows((await apiClient.get('/students/audit-logs')).data?.data || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.response?.data?.message || 'Service load error' });
    }
  }, [mode, reportType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const parseCsvAndPreview = async () => {
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return setNotice({ type: 'error', message: 'Provide header + at least 1 row' });
    const headers = lines[0].split(',').map((h) => h.trim());
    const parsedRows = lines.slice(1).map((line) => {
      const cols = line.split(',');
      const obj = {};
      headers.forEach((h, i) => { obj[h] = (cols[i] || '').trim(); });
      return obj;
    });
    const res = await apiClient.post('/students/import/preview', { rows: parsedRows });
    setImportPreview(res.data?.data || null);
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Student Services & Governance"
        title={`Student ${mode.replace(/-/g, ' ').toUpperCase()}`}
        subtitle="Manage private document reviews, QR verification ID cards, portal logins, bulk CSV validation, live reports, custom fields, and audit history."
        actions={<div className="flex gap-2"><ExportCsvButton rows={rows} filename={`student-${mode}`} /><PrintPageButton /></div>}
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {/* DOCUMENTS */}
      {mode === 'documents' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Student</th><th className="py-3 px-4">Document</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? <tr><td colSpan={4} className="py-8 text-center text-slate-400">No documents submitted yet.</td></tr> : rows.map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 px-4 font-semibold">{d.admission_number} — {d.first_name}</td>
                  <td className="py-2.5 px-4">{d.document_title} ({d.document_category})</td>
                  <td className="py-2.5 px-4 font-bold uppercase text-[10px]">{d.verification_status}</td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    <button type="button" onClick={async () => { await apiClient.post(`/students/documents/${d.id}/verify`, { verificationStatus: 'verified' }); setNotice({ type: 'success', message: 'Document verified' }); loadData(); }} className="text-emerald-700 font-bold">Verify</button>
                    <button type="button" onClick={async () => { await apiClient.post(`/students/documents/${d.id}/verify`, { verificationStatus: 'rejected', remarks: 'Unclear scan' }); setNotice({ type: 'success', message: 'Document rejected' }); loadData(); }} className="text-rose-600 font-bold">Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ID CARDS */}
      {mode === 'id-cards' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex justify-between items-center text-xs">
            <span className="font-semibold text-slate-600">Opaque QR verification tokens protect private student PII.</span>
            <button type="button" onClick={async () => {
              const res = await apiClient.post('/students/id-cards/generate', { academicYearId: refs.academicYears[0]?.id });
              setNotice({ type: 'success', message: `Generated ${res.data?.data?.generatedCount || 0} QR ID cards` });
              loadData();
            }} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Generate Active Batch ID Cards</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {rows.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex justify-between font-bold text-slate-900"><span>{c.first_name} {c.last_name}</span><span className="text-blue-700">{c.card_number}</span></div>
                <div className="text-slate-500">Adm: {c.admission_number} • {c.branch_code} / {c.section_name || '—'}</div>
                <div className="font-mono text-[10px] bg-slate-50 p-2 rounded-lg">QR Token: {c.qr_code_token} • Valid Until: {String(c.valid_until).slice(0, 10)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LOGIN ACCOUNTS */}
      {mode === 'accounts' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-3 px-4">Student</th><th className="py-3 px-4">Username / Email</th><th className="py-3 px-4">Access State</th><th className="py-3 px-4 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((a) => (
                <tr key={a.student_id}>
                  <td className="py-2.5 px-4 font-semibold">{a.admission_number} — {a.first_name} {a.last_name}</td>
                  <td className="py-2.5 px-4 font-mono">{a.username || 'Not Provisioned'} • {a.login_email || a.personal_email || '—'}</td>
                  <td className="py-2.5 px-4 uppercase font-bold text-[10px]">{a.portal_access_status}</td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    {!a.user_id ? (
                      <button type="button" onClick={async () => { await apiClient.post(`/students/${a.student_id}/portal-access`, { action: 'create' }); setNotice({ type: 'success', message: 'Account created safely' }); loadData(); }} className="text-blue-700 font-bold">Create Login</button>
                    ) : (
                      <button type="button" onClick={async () => { await apiClient.post(`/students/${a.student_id}/portal-access`, { action: a.login_active ? 'deactivate' : 'activate' }); setNotice({ type: 'success', message: 'Account toggled' }); loadData(); }} className="text-slate-700 font-bold">{a.login_active ? 'Deactivate' : 'Activate'}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* BULK IMPORT & EXPORT */}
      {mode === 'import-export' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
          <textarea rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 font-mono" />
          <div className="flex gap-2">
            <button type="button" onClick={parseCsvAndPreview} className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">Validate & Preview CSV</button>
            {importPreview && importPreview.validCount > 0 && (
              <button type="button" onClick={async () => {
                const res = await apiClient.post('/students/import/execute', { rows: importPreview.validRows, academicYearId: refs.academicYears[0]?.id });
                setNotice({ type: 'success', message: `Imported ${res.data?.data?.importedCount || 0} valid students cleanly` });
                setImportPreview(null);
              }} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Execute Import ({importPreview.validCount} valid)</button>
            )}
          </div>
          {importPreview && <div className="text-xs font-semibold">Valid: {importPreview.validCount} • Invalid/Duplicates: {importPreview.invalidCount}</div>}
        </div>
      )}

      {/* REPORTS */}
      {mode === 'reports' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between text-xs">
            <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 font-semibold">
              <option value="complete_list">Complete Student List</option>
              <option value="missing_documents">Missing / Unverified Documents Report</option>
              <option value="without_login">Students Without Portal Login</option>
              <option value="promotions">Promotion Batch History</option>
              <option value="transfers">Student Transfer History</option>
              <option value="inactive_or_status">Inactive / Non-Active Status Report</option>
            </select>
            <ExportCsvButton rows={rows} filename={`student-report-${reportType}`} label="Download CSV Report" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500"><th className="py-2.5 px-4">Admission #</th><th className="py-2.5 px-4">Student</th><th className="py-2.5 px-4">Branch / Section</th><th className="py-2.5 px-4">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r, i) => <tr key={i}><td className="py-2 px-4 font-mono">{r.admission_number || r.batch_code || '—'}</td><td className="py-2 px-4 font-semibold">{r.first_name} {r.last_name}</td><td className="py-2 px-4">{r.branch || '—'} / {r.section || '—'}</td><td className="py-2 px-4">{r.status}</td></tr>)}</tbody></table></div>
        </div>
      )}

      {/* CUSTOM FIELDS */}
      {mode === 'custom-fields' && (
        <div className="space-y-4">
          <form onSubmit={async (e) => { e.preventDefault(); await apiClient.post('/students/custom-fields', cfForm); setNotice({ type: 'success', message: 'Student custom field added' }); setCfForm({ fieldKey: '', fieldLabel: '', fieldType: 'text', isRequired: false }); loadData(); }} className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <input required value={cfForm.fieldKey} onChange={(e) => setCfForm({ ...cfForm, fieldKey: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} placeholder="field_key" className="rounded-xl border border-slate-200 px-3 py-2 font-mono" />
            <input required value={cfForm.fieldLabel} onChange={(e) => setCfForm({ ...cfForm, fieldLabel: e.target.value })} placeholder="Field Label" className="rounded-xl border border-slate-200 px-3 py-2" />
            <select value={cfForm.fieldType} onChange={(e) => setCfForm({ ...cfForm, fieldType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Yes/No</option><option value="dropdown">Dropdown</option></select>
            <button type="submit" className="rounded-xl bg-blue-600 text-white font-semibold py-2">+ Create Field</button>
          </form>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 divide-y divide-slate-100 text-xs">{rows.map((c) => <div key={c.id} className="py-2 flex justify-between"><span className="font-mono font-bold text-blue-700">{c.field_key} — {c.field_label}</span><span>{c.field_type}</span></div>)}</div>
        </div>
      )}

      {/* ACTIVITY HISTORY */}
      {mode === 'activity' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 divide-y divide-slate-100 text-xs">
          {rows.map((l) => <div key={l.id} className="py-2.5 flex justify-between"><span><strong>{l.action}</strong> • {l.admission_number} {l.first_name} ({l.reason})</span><span className="text-slate-400 tabular-nums">{new Date(l.created_at).toLocaleString()}</span></div>)}
        </div>
      )}
    </div>
  );
}
