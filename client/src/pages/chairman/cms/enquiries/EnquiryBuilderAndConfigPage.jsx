import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Rocket, Save, Trash2 } from 'lucide-react';
import apiClient from '../../../../api/client';
import { ChairmanHeader, ToastBanner } from '../../ChairmanShared';

const FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'date', 'select', 'multiselect', 'radio', 'checkbox', 'file', 'consent'];

export const EnquiryBuilderAndConfigPage = ({ mode = 'form-builder' }) => {
  const [forms, setForms] = useState([]);
  const [activeForm, setActiveForm] = useState({ form_name: 'Custom Website Form', form_key: '', form_type: 'custom', description: '', schema_json: [] });
  const [categories, setCategories] = useState([]);
  const [catDraft, setCatDraft] = useState({ name: '', description: '' });
  const [templates, setTemplates] = useState([]);
  const [tplDraft, setTplDraft] = useState({ template_code: '', template_name: '', subject_template: '', body_html_template: '' });
  const [settings, setSettings] = useState(null);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [fRes, cRes, tRes, sRes] = await Promise.all([
        mode === 'form-builder' ? apiClient.get('/enquiries/forms') : Promise.resolve({ data: [] }),
        mode === 'categories' ? apiClient.get('/enquiries/categories') : Promise.resolve({ data: [] }),
        mode === 'templates' ? apiClient.get('/enquiries/templates') : Promise.resolve({ data: [] }),
        mode === 'settings' ? apiClient.get('/enquiries/settings') : Promise.resolve({ data: null }),
      ]);
      if (fRes?.data?.length) {
        setForms(fRes.data);
        setActiveForm(fRes.data[0]);
      }
      if (cRes?.data) setCategories(cRes.data);
      if (tRes?.data) setTemplates(tRes.data);
      if (sRes?.data) setSettings(sRes.data);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Failed to load configuration' });
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveForm = async (publish = false) => {
    try {
      const res = await apiClient.post('/enquiries/forms', {
        form_name: activeForm.form_name,
        form_key: activeForm.form_key,
        form_type: activeForm.form_type,
        description: activeForm.description,
        schema_json: activeForm.schema_json || [],
        publish,
      });
      setNotice({ type: 'success', message: publish ? `Published v${res?.data?.version?.version_number} cleanly.` : 'Form draft saved.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Form save failed' });
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <ChairmanHeader
        eyebrow="Website Management • Enquiry Configuration"
        title={
          mode === 'categories'
            ? 'Enquiry Categories Manager'
            : mode === 'templates'
            ? 'Email Response Templates'
            : mode === 'settings'
            ? 'Enquiry & Privacy Settings'
            : 'Dynamic Versioned Enquiry Form Builder'
        }
        subtitle="Manage dynamic form schemas (preserving past submission versions), email response templates, categories, and privacy controls."
      />

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {mode === 'form-builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 h-fit">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-900">Saved Public Forms</span>
              <button
                type="button"
                onClick={() => setActiveForm({ form_name: 'New Enquiry Form', form_key: `form_${Date.now().toString(36)}`, form_type: 'custom', schema_json: [{ key: 'full_name', label: 'Full Name', type: 'text', required: true }] })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white font-semibold"
              >
                <Plus className="w-3 h-3" /> New Form
              </button>
            </div>
            {forms.map((f) => (
              <button
                key={f.form_key}
                type="button"
                onClick={() => setActiveForm(f)}
                className={`w-full text-left p-3 rounded-xl border ${activeForm.form_key === f.form_key ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <div className="font-bold text-slate-900">{f.form_name}</div>
                <div className="text-[11px] font-mono text-slate-500">{f.form_key} • v{f.active_version || 1} ({f.publication_status})</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={activeForm.form_name || ''} onChange={(e) => setActiveForm({ ...activeForm, form_name: e.target.value })} placeholder="Form Name" className="px-3 py-2 rounded-lg border" />
              <input value={activeForm.form_key || ''} onChange={(e) => setActiveForm({ ...activeForm, form_key: e.target.value })} placeholder="form_key" className="px-3 py-2 rounded-lg border font-mono" />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="font-bold text-slate-900">Fields ({(activeForm.schema_json || []).length})</span>
              <button
                type="button"
                onClick={() =>
                  setActiveForm({
                    ...activeForm,
                    schema_json: [...(activeForm.schema_json || []), { key: `field_${Date.now().toString(36)}`, label: 'Custom Field', type: 'text', required: false, isVisible: true }],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Field
              </button>
            </div>

            <div className="space-y-2.5">
              {(activeForm.schema_json || []).map((fld, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                  <input value={fld.label || ''} onChange={(e) => { const a = [...activeForm.schema_json]; a[idx] = { ...fld, label: e.target.value }; setActiveForm({ ...activeForm, schema_json: a }); }} placeholder="Label" className="md:col-span-4 px-2 py-1.5 rounded border bg-white" />
                  <select value={fld.type || 'text'} onChange={(e) => { const a = [...activeForm.schema_json]; a[idx] = { ...fld, type: e.target.value }; setActiveForm({ ...activeForm, schema_json: a }); }} className="md:col-span-3 px-2 py-1.5 rounded border bg-white">
                    {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <label className="md:col-span-2 inline-flex items-center gap-1 font-semibold">
                    <input type="checkbox" checked={Boolean(fld.required)} onChange={(e) => { const a = [...activeForm.schema_json]; a[idx] = { ...fld, required: e.target.checked }; setActiveForm({ ...activeForm, schema_json: a }); }} />
                    Required
                  </label>
                  <div className="md:col-span-3 flex justify-end gap-1">
                    <button type="button" onClick={() => { if (idx === 0) return; const a = [...activeForm.schema_json]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; setActiveForm({ ...activeForm, schema_json: a }); }} className="p-1 border rounded bg-white"><ArrowUp className="w-3 h-3" /></button>
                    <button type="button" onClick={() => { if (idx >= activeForm.schema_json.length - 1) return; const a = [...activeForm.schema_json]; [a[idx + 1], a[idx]] = [a[idx], a[idx + 1]]; setActiveForm({ ...activeForm, schema_json: a }); }} className="p-1 border rounded bg-white"><ArrowDown className="w-3 h-3" /></button>
                    <button type="button" onClick={() => setActiveForm({ ...activeForm, schema_json: activeForm.schema_json.filter((_, i) => i !== idx) })} className="p-1 border rounded bg-white text-rose-600"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <button type="button" onClick={() => handleSaveForm(false)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 font-semibold">
                <Save className="w-3.5 h-3.5" /> Save Schema
              </button>
              <button type="button" onClick={() => handleSaveForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">
                <Rocket className="w-3.5 h-3.5" /> Publish New Version
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'categories' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <input placeholder="New Category Name" value={catDraft.name} onChange={(e) => setCatDraft({ ...catDraft, name: e.target.value })} className="px-3 py-2 rounded-lg border flex-1" />
            <input placeholder="Description" value={catDraft.description} onChange={(e) => setCatDraft({ ...catDraft, description: e.target.value })} className="px-3 py-2 rounded-lg border flex-1" />
            <button type="button" onClick={async () => { await apiClient.post('/enquiries/categories', catDraft); setCatDraft({ name: '', description: '' }); await loadData(); }} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold">Add Category</button>
          </div>
          <div className="divide-y divide-slate-100">
            {categories.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between">
                <div><strong>{c.name}</strong> <code className="text-slate-500 ml-2">{c.category_key}</code><p className="text-slate-500">{c.description}</p></div>
                <button type="button" onClick={async () => { await apiClient.delete(`/enquiries/categories/${c.id}`); await loadData(); }} className="text-rose-600 p-1"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'templates' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border">
            <input placeholder="Template Code (e.g. ENQUIRY_ACK)" value={tplDraft.template_code} onChange={(e) => setTplDraft({ ...tplDraft, template_code: e.target.value })} className="px-3 py-2 rounded-lg border bg-white font-mono" />
            <input placeholder="Template Display Name" value={tplDraft.template_name} onChange={(e) => setTplDraft({ ...tplDraft, template_name: e.target.value })} className="px-3 py-2 rounded-lg border bg-white" />
            <input placeholder="Subject Line ({{reference_number}} supported)" value={tplDraft.subject_template} onChange={(e) => setTplDraft({ ...tplDraft, subject_template: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border bg-white" />
            <textarea rows={3} placeholder="Safe HTML body template..." value={tplDraft.body_html_template} onChange={(e) => setTplDraft({ ...tplDraft, body_html_template: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border bg-white" />
            <button type="button" onClick={async () => { await apiClient.post('/enquiries/templates', tplDraft); setTplDraft({ template_code: '', template_name: '', subject_template: '', body_html_template: '' }); await loadData(); }} className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold w-fit">Save Template</button>
          </div>
          <div className="divide-y divide-slate-100">
            {templates.map((t) => (
              <div key={t.id} className="py-2.5">
                <span className="font-mono font-bold text-blue-700">{t.template_code}</span> — <strong>{t.template_name}</strong> (v{t.version_number})
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'settings' && settings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settings.send_acknowledgement_email} onChange={(e) => setSettings({ ...settings, send_acknowledgement_email: e.target.checked })} /> Send Visitor Acknowledgement Email on Submit</label>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settings.notify_chairman_on_new} onChange={(e) => setSettings({ ...settings, notify_chairman_on_new: e.target.checked })} /> Notify Chairman &amp; Principal on New Enquiries</label>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settings.notify_admission_staff} onChange={(e) => setSettings({ ...settings, notify_admission_staff: e.target.checked })} /> Notify Admission Staff on Admission/Visit Leads</label>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={settings.enable_attachments} onChange={(e) => setSettings({ ...settings, enable_attachments: e.target.checked })} /> Allow Public File Attachments</label>
            <div>
              <label className="font-bold block mb-1">Homepage Default Enquiry Form</label>
              <select value={settings.homepage_default_form || 'contact'} onChange={(e) => setSettings({ ...settings, homepage_default_form: e.target.value })} className="w-full px-3 py-2 rounded-lg border bg-white">
                <option value="contact">Contact Form</option>
                <option value="general">General Enquiry</option>
                <option value="admission">Admission Lead</option>
                <option value="callback">Callback Request</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Personal Data Retention (Days)</label>
              <input type="number" min={30} value={settings.retention_days || 730} onChange={(e) => setSettings({ ...settings, retention_days: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border" />
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await apiClient.patch('/enquiries/settings', settings);
              setSettings(res?.data || settings);
              setNotice({ type: 'success', message: 'Enquiry governance settings saved.' });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold"
          >
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        </div>
      )}
    </div>
  );
};

export default EnquiryBuilderAndConfigPage;
