import React, { useEffect, useState, useCallback } from 'react';
import { Building2, CheckCircle2, Palette, RotateCcw, Save, Settings } from 'lucide-react';
import apiClient from '../../../api/client';
import { useSettings } from '../../../context/SettingsContext';
import { ChairmanHeader, ToastBanner } from '../../chairman/ChairmanShared';
import { formatDate } from '../../../components/fees/feeUtils';

export const SystemAdminInstitutionBrandingPage = ({ mode = 'institution' }) => {
  const { refreshSettings } = useSettings();
  const [profile, setProfile] = useState({});
  const [versions, setVersions] = useState([]);
  const [settingsList, setSettingsList] = useState([]);
  const [branding, setBranding] = useState({ primary_color: '#183B56', secondary_color: '#0F1E33', accent_color: '#2563EB', font_family: 'Inter', logo_url: '', login_logo_url: '', footer_text: '' });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'institution' || mode === 'branding') {
        const res = await apiClient.get('/system-admin/institution-profile');
        const p = res?.data?.profile || {};
        setProfile(p);
        setVersions(res?.data?.versions || []);
        setBranding({
          primary_color: p.primary_color || '#183B56',
          secondary_color: p.secondary_color || '#0F1E33',
          accent_color: p.accent_color || '#2563EB',
          font_family: p.font_family || 'Inter',
          logo_url: p.logo_url || '',
          login_logo_url: p.login_logo_url || '',
          footer_text: p.footer_text || '',
        });
      } else {
        const cat = mode === 'preferences' ? 'preferences' : mode === 'notifications' ? 'notification' : '';
        const res = await apiClient.get('/system-admin/settings', { params: cat ? { category: cat } : {} });
        setSettingsList(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Unable to load configuration' });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveProfile = async (publishMode = 'publish') => {
    try {
      await apiClient.put('/system-admin/institution-profile', { ...profile, mode: publishMode });
      await refreshSettings();
      setNotice({ type: 'success', message: publishMode === 'publish' ? 'Institutional profile published across website & receipts.' : 'Draft snapshot saved.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Save failed' });
    }
  };

  const restoreVersion = async (versionId) => {
    if (!window.confirm('Restore this historical institutional profile version and publish?')) return;
    try {
      await apiClient.post(`/system-admin/institution-profile/restore/${versionId}`);
      await refreshSettings();
      setNotice({ type: 'success', message: 'Historical institutional profile version restored.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Restore failed' });
    }
  };

  const saveBranding = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/system-admin/branding', branding);
      await refreshSettings();
      setNotice({ type: 'success', message: 'Institutional theme & branding applied across all portals.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Branding save failed' });
    }
  };

  const updateSetting = async (row, nextValueJson) => {
    if (row.requires_confirmation && !window.confirm(`Confirm updating "${row.label}"? Dependent modules: ${(row.dependent_modules || []).join(', ')}`)) return;
    try {
      await apiClient.put(`/system-admin/settings/${encodeURIComponent(row.key)}`, {
        valueJson: nextValueJson,
        reason: 'Updated via System Settings UI',
      });
      setNotice({ type: 'success', message: `"${row.label}" saved and audited.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.response?.data?.message || err?.message || 'Update failed' });
    }
  };

  if (loading) return <div className="h-56 bg-slate-100 rounded-2xl animate-pulse" />;

  if (mode === 'institution') {
    const fields = [
      ['college_name', 'Institution Full Name'],
      ['short_name', 'Short Name'],
      ['code', 'Institution Code'],
      ['registration_number', 'Registration Number'],
      ['institution_type', 'Institution Type'],
      ['accreditation_text', 'Affiliation & Accreditation'],
      ['estd_year', 'Established Year'],
      ['email', 'Official Email'],
      ['phone', 'Contact Phone'],
      ['alt_phone', 'Alternate Phone'],
      ['website', 'Official Website URL'],
      ['principal_name', 'Principal Name'],
      ['chairman_name', 'Chairman Name'],
      ['city', 'City'],
      ['state', 'State'],
      ['country', 'Country'],
      ['postal_code', 'Postal Code'],
      ['logo_url', 'Logo Storage URL Reference'],
      ['official_signature_url', 'Official Signature Reference URL'],
    ];

    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="System Administration • Institutional Profile"
          title="Institutional Profile & Canonical Branding"
          subtitle="Single source of truth consumed by the public website, admission portals, fee receipts, ID cards, report cards, and certificates."
          actions={
            <div className="flex gap-2">
              <button type="button" onClick={() => saveProfile('draft')} className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold">Save Draft</button>
              <button type="button" onClick={() => saveProfile('publish')} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <Save className="w-3.5 h-3.5" /> Publish Changes
              </button>
            </div>
          }
        />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

        <div className="bg-white border border-slate-200 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {fields.map(([k, label]) => (
            <div key={k}>
              <label className="block font-semibold text-slate-600 mb-1">{label}</label>
              <input
                value={profile[k] || ''}
                onChange={(e) => setProfile({ ...profile, [k]: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-slate-900"
              />
            </div>
          ))}
          <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Full Address</label>
              <textarea rows={2} value={profile.address || ''} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Vision</label>
              <textarea rows={2} value={profile.vision_text || ''} onChange={(e) => setProfile({ ...profile, vision_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Mission</label>
              <textarea rows={2} value={profile.mission_text || ''} onChange={(e) => setProfile({ ...profile, mission_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Profile Version History & Rollback</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {versions.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900">Version #{v.version_number}</span>
                  <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 uppercase font-bold text-[10px]">{v.status}</span>
                  <span className="ml-2 text-slate-500">{v.reason} • {formatDate(v.created_at)}</span>
                </div>
                <button type="button" onClick={() => restoreVersion(v.id)} className="px-2.5 py-1 rounded border border-slate-200 font-semibold text-slate-700 inline-flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" /> Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'branding') {
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="System Administration • Branding" title="Branding, Colors & Appearance" subtitle="Customize institution colors, typography, and login branding with live preview." />
        <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={saveBranding} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              {[['primary_color', 'Primary'], ['secondary_color', 'Secondary'], ['accent_color', 'Accent']].map(([k, lbl]) => (
                <div key={k}>
                  <label className="block font-semibold text-slate-600 mb-1">{lbl} Color</label>
                  <input type="color" value={branding[k]} onChange={(e) => setBranding({ ...branding, [k]: e.target.value })} className="w-full h-10 rounded border border-slate-200 cursor-pointer" />
                </div>
              ))}
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Font Family</label>
              <select value={branding.font_family} onChange={(e) => setBranding({ ...branding, font_family: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200">
                <option value="Inter">Inter</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="System UI">System UI</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Portal Logo URL Reference</label>
              <input value={branding.logo_url} onChange={(e) => setBranding({ ...branding, logo_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Footer Text</label>
              <input value={branding.footer_text} onChange={(e) => setBranding({ ...branding, footer_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">Publish Branding</button>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="text-xs font-bold uppercase text-slate-500">Live Branding Preview</div>
            <div className="rounded-xl p-5 text-white" style={{ backgroundColor: branding.primary_color, fontFamily: branding.font_family }}>
              <div className="text-lg font-extrabold">{profile.college_name || 'College Institutional Portal'}</div>
              <div className="text-xs opacity-80 mt-1">{profile.tagline || 'Portal Header Preview'}</div>
              <button type="button" className="mt-4 px-4 py-1.5 rounded-lg text-xs font-bold text-white" style={{ backgroundColor: branding.accent_color }}>Primary Action Button</button>
            </div>
            <div className="p-3 rounded-lg text-xs text-slate-200" style={{ backgroundColor: branding.secondary_color }}>{branding.footer_text || 'All institutional rights reserved.'}</div>
          </div>
        </div>
      </div>
    );
  }

  // General Settings / Global Preferences / Notification Config
  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow={`System Administration • ${mode.toUpperCase()}`}
        title={mode === 'preferences' ? 'Global Institutional Preferences' : mode === 'notifications' ? 'Notification Channel Defaults' : 'General System Settings'}
        subtitle="Validated configuration store with dependency awareness and immutable change history."
      />
      <ToastBanner notice={notice} onDismiss={() => setNotice(null)} />

      <div className="space-y-3">
        {settingsList.map((row) => {
          const valObj = row.value_json || {};
          const singleValue = valObj.value !== undefined ? String(valObj.value) : null;
          return (
            <div key={row.key} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{row.label}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600">{row.key}</span>
                </div>
                <p className="text-slate-600 mt-1">{row.description}</p>
                <div className="text-[11px] text-slate-400 mt-1">Dependent modules: {(row.dependent_modules || []).join(', ') || 'Core'}</div>
              </div>
              <div className="flex items-center gap-2">
                {singleValue !== null ? (
                  <input
                    defaultValue={singleValue}
                    onBlur={(e) => {
                      if (e.target.value !== singleValue) {
                        const parsed = typeof valObj.value === 'number' ? Number(e.target.value) : e.target.value;
                        updateSetting(row, { ...valObj, value: parsed });
                      }
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-900 w-44"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => updateSetting(row, { ...valObj, inApp: true, email: !valObj.email })}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold"
                  >
                    Save / Toggle
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SystemAdminInstitutionBrandingPage;
