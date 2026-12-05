import React, { useState, useEffect, useCallback } from 'react';
import { Image as ImageIcon, Plus, Rocket, Save, Trash2 } from 'lucide-react';
import apiClient from '../../../../api/client';
import { usePublicCms } from '../../../../context/PublicCmsContext';
import { useSettings } from '../../../../context/SettingsContext';
import { ChairmanHeader, ToastBanner, FilePickerButton } from '../../ChairmanShared';
import HomepageDraftToolbar from './HomepageDraftToolbar';
import MediaPickerModal from '../../../../components/media/MediaPickerModal';
import { resolveMediaUrl } from '../../../../components/media/mediaUtils';

export const FooterEditorPage = () => {
  const { refresh: refreshPublic } = usePublicCms();
  const { refreshSettings } = useSettings();

  const [draftState, setDraftState] = useState(null);
  const [form, setForm] = useState({
    college_name: '',
    address: '',
    phone: '',
    email: '',
    accreditation_text: '',
    footer_text: '',
    social_links: { linkedin: '', youtube: '', facebook: '', instagram: '' },
    footer_columns: [],
    footer_config: {
      footerBg: '#FFFFFF',
      footerTextColor: '#171717',
      footerDescription: '',
      footerLogoUrl: '',
      showBrandColumn: true,
      showColumn1: true,
      showColumn2: true,
      showContactColumn: true,
    },
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/cms/homepage/draft');
      const d = res?.data || {};
      const s = d.settings || {};
      setDraftState(d);
      setForm({
        college_name: s.college_name || '',
        address: s.address || '',
        phone: s.phone || '',
        email: s.email || '',
        accreditation_text: s.accreditation_text || '',
        footer_text: s.footer_text || '',
        social_links: s.social_links || { linkedin: '', youtube: '', facebook: '', instagram: '' },
        footer_columns: Array.isArray(s.footer_columns) ? s.footer_columns : [],
        footer_config: {
          footerBg: '#FFFFFF',
          footerTextColor: '#171717',
          footerDescription: '',
          footerLogoUrl: '',
          showBrandColumn: true,
          showColumn1: true,
          showColumn2: true,
          showContactColumn: true,
          ...(s.footer_config || {}),
        },
      });
      setDirty(false);
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to load footer editor' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const patchForm = (patch) => {
    setDirty(true);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = async (publishNow = false) => {
    setSaving(true);
    try {
      await apiClient.patch('/cms/settings', {
        ...form,
        save_as_draft: !publishNow,
        change_note: publishNow ? 'Published website footer configuration' : 'Saved footer draft changes',
      });
      if (publishNow) await Promise.all([refreshPublic?.(), refreshSettings?.()]);
      setNotice({
        type: 'success',
        message: publishNow ? 'Footer & contact details published live.' : 'Footer changes saved as draft.',
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Management • Institutional Footer"
        title="Footer Editor"
        subtitle="Configure footer branding, description, copyright, social links, link columns, column visibility, logo, and footer colors."
      />
      {notice && <ToastBanner notice={notice} onDismiss={() => setNotice(null)} onClear={() => setNotice(null)} />}
      <HomepageDraftToolbar draftState={draftState} onRefresh={loadData} onNotice={setNotice} hasUnsavedLocal={dirty} />

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading footer settings...</div>
      ) : (
        <div className="space-y-6 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Brand Identity, Contact & Copyright</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Footer College Name</label>
                <input value={form.college_name} onChange={(e) => patchForm({ college_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Phone</label>
                <input value={form.phone} onChange={(e) => patchForm({ phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Email</label>
                <input value={form.email} onChange={(e) => patchForm({ email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div className="sm:col-span-3">
                <label className="font-semibold text-slate-700 block mb-1">Campus Address</label>
                <input value={form.address} onChange={(e) => patchForm({ address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
              <div className="sm:col-span-3">
                <label className="font-semibold text-slate-700 block mb-1">Footer Description / Accreditation Summary</label>
                <textarea
                  rows={2}
                  value={form.footer_config.footerDescription || ''}
                  onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerDescription: e.target.value } })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-2">
                {form.footer_config.footerLogoUrl && (
                  <img src={resolveMediaUrl(form.footer_config.footerLogoUrl)} alt="Footer logo preview" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                )}
                <div className="flex-1">
                  <label className="font-semibold text-slate-700 block mb-1">Footer Logo URL</label>
                  <input
                    value={form.footer_config.footerLogoUrl || ''}
                    onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerLogoUrl: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMediaOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Media Library
                </button>
                <FilePickerButton
                  label="Quick File"
                  accept="image/*"
                  onFileLoaded={(r) => r?.dataUrl && patchForm({ footer_config: { ...form.footer_config, footerLogoUrl: r.dataUrl } })}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Copyright Legal Text</label>
                <input value={form.footer_text} onChange={(e) => patchForm({ footer_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Colors, Column Visibility & Social Links</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Footer Background Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={form.footer_config.footerBg || '#FFFFFF'} onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerBg: e.target.value } })} className="h-9 w-11 rounded border border-slate-200" />
                  <input value={form.footer_config.footerBg || ''} onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerBg: e.target.value } })} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Footer Text Color</label>
                <div className="flex items-center gap-2">
                  <input type="color" value={form.footer_config.footerTextColor || '#171717'} onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerTextColor: e.target.value } })} className="h-9 w-11 rounded border border-slate-200" />
                  <input value={form.footer_config.footerTextColor || ''} onChange={(e) => patchForm({ footer_config: { ...form.footer_config, footerTextColor: e.target.value } })} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                </div>
              </div>
              {['linkedin', 'youtube', 'facebook', 'instagram'].map((net) => (
                <div key={net}>
                  <label className="font-semibold text-slate-700 block mb-1 capitalize">{net} URL</label>
                  <input
                    value={form.social_links?.[net] || ''}
                    onChange={(e) => patchForm({ social_links: { ...(form.social_links || {}), [net]: e.target.value } })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 pt-2">
              {[
                ['showBrandColumn', 'Show Brand Column'],
                ['showColumn1', 'Show Column 1'],
                ['showColumn2', 'Show Column 2'],
                ['showContactColumn', 'Show Contact Column'],
              ].map(([k, label]) => (
                <label key={k} className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.footer_config[k] !== false}
                    onChange={(e) => patchForm({ footer_config: { ...form.footer_config, [k]: e.target.checked } })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Footer Columns & Useful Links */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Footer Navigation Columns & Useful Links</h2>
              <button
                type="button"
                onClick={() => patchForm({ footer_columns: [...form.footer_columns, { title: 'Quick Links', links: [{ label: 'Home', url: '/' }] }] })}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Column
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {form.footer_columns.map((col, cIdx) => (
                <div key={cIdx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={col.title || ''}
                      onChange={(e) => {
                        const next = [...form.footer_columns];
                        next[cIdx] = { ...col, title: e.target.value };
                        patchForm({ footer_columns: next });
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => patchForm({ footer_columns: form.footer_columns.filter((_, i) => i !== cIdx) })}
                      className="text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(col.links || []).map((lnk, lIdx) => (
                    <div key={lIdx} className="flex items-center gap-2">
                      <input
                        placeholder="Label"
                        value={lnk.label || ''}
                        onChange={(e) => {
                          const next = [...form.footer_columns];
                          const links = [...(col.links || [])];
                          links[lIdx] = { ...lnk, label: e.target.value };
                          next[cIdx] = { ...col, links };
                          patchForm({ footer_columns: next });
                        }}
                        className="flex-1 px-2 py-1 rounded border border-slate-200 bg-white"
                      />
                      <input
                        placeholder="URL"
                        value={lnk.url || ''}
                        onChange={(e) => {
                          const next = [...form.footer_columns];
                          const links = [...(col.links || [])];
                          links[lIdx] = { ...lnk, url: e.target.value };
                          next[cIdx] = { ...col, links };
                          patchForm({ footer_columns: next });
                        }}
                        className="flex-1 px-2 py-1 rounded border border-slate-200 bg-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...form.footer_columns];
                          next[cIdx] = { ...col, links: (col.links || []).filter((_, i) => i !== lIdx) };
                          patchForm({ footer_columns: next });
                        }}
                        className="text-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...form.footer_columns];
                      next[cIdx] = { ...col, links: [...(col.links || []), { label: 'New Link', url: '/' }] };
                      patchForm({ footer_columns: next });
                    }}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    + Add Link
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" disabled={saving} onClick={() => handleSave(false)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800 disabled:opacity-50">
              <Save className="w-4 h-4" /> Save as Draft
            </button>
            <button type="button" disabled={saving} onClick={() => handleSave(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 font-semibold text-white disabled:opacity-50">
              <Rocket className="w-4 h-4" /> Publish Footer Live
            </button>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        sectionKey="footer"
        fieldKey="footerLogoUrl"
        title="Select or Crop Footer Brand Logo"
        onSelectMedia={(picked) =>
          patchForm({
            footer_config: {
              ...form.footer_config,
              footerLogoUrl: picked.url,
              footerLogoMedia: picked,
            },
          })
        }
      />
    </div>
  );
};

export default FooterEditorPage;
