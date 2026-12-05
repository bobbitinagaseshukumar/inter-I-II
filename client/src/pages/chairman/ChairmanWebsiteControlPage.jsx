import React, { useState, useEffect, useCallback } from 'react';
import { Globe, Save, Image as ImageIcon, CheckCircle2, Palette, Eye, ExternalLink, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { ChairmanHeader, ToastBanner, FilePickerButton } from './ChairmanShared';
import { LoginPortalDesignTab } from '../superadmin/tabs/LoginPortalDesignTab';
import HomepageCmsStudio from './cms/HomepageCmsStudio';

const ChairmanWebsiteControlInner = ({ mode = 'homepage' }) => {
  const { refreshSettings } = useSettings();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    collegeName: '',
    shortName: '',
    collegeCode: '24018',
    tagline: '',
    academicYear: '2026-2027',
    estdYear: '1998',
    accreditationText: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    logoUrl: '',
    faviconUrl: '',
    heroTitle: '',
    heroSubtitle: '',
    heroImageUrl: '',
    heroVideoUrl: '',
    visionText: '',
    missionText: '',
    principalMessage: '',
    principalPhotoUrl: '',
    footerText: '',
    primaryColor: '#183B56',
    secondaryColor: '#0F1E33',
    accentColor: '#2563EB',
    fontFamily: 'Inter',
    showToppersOnHomepage: true,
    websiteUrl: '',
  });

  const [branches, setBranches] = useState([]);
  const [media, setMedia] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [mediaDraft, setMediaDraft] = useState({
    title: '',
    media_type: 'image',
    category: 'Banner & Branding',
    placement: 'general',
    media_url: '',
    alt_text: '',
    caption: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [setRes, brRes, medRes, revRes] = await Promise.allSettled([
        apiClient.get('/admin/college-settings'),
        apiClient.get('/academics/branches'),
        apiClient.get('/chairman-control/media'),
        apiClient.get('/admin/reviews'),
      ]);

      if (setRes.status === 'fulfilled' && setRes.value?.data) {
        const d = setRes.value.data;
        setForm({
          collegeName: d.collegeName || d.college_name || '',
          shortName: d.shortName || d.short_name || '',
          collegeCode: d.collegeCode || d.college_code || '24018',
          tagline: d.tagline || '',
          academicYear: d.academicYear || d.academic_year || '2026-2027',
          estdYear: d.estdYear || d.estd_year || '1998',
          accreditationText: d.accreditationText || d.accreditation_text || '',
          email: d.email || d.contact_email || '',
          phone: d.phone || d.contact_phone || '',
          address: d.address || '',
          city: d.city || '',
          state: d.state || '',
          logoUrl: d.logoUrl || d.logo_url || '',
          faviconUrl: d.faviconUrl || d.favicon_url || '',
          heroTitle: d.heroTitle || d.hero_title || '',
          heroSubtitle: d.heroSubtitle || d.hero_subtitle || '',
          heroImageUrl: d.heroImageUrl || d.hero_image_url || '',
          heroVideoUrl: d.heroVideoUrl || d.hero_video_url || '',
          visionText: d.visionText || d.vision_text || '',
          missionText: d.missionText || d.mission_text || '',
          principalMessage: d.principalMessage || d.principal_message || '',
          principalPhotoUrl: d.principalPhotoUrl || d.principal_photo_url || '',
          footerText: d.footerText || d.footer_text || '',
          primaryColor: d.primaryColor || d.primary_color || '#183B56',
          secondaryColor: d.secondaryColor || d.secondary_color || '#0F1E33',
          accentColor: d.accentColor || d.accent_color || '#2563EB',
          fontFamily: d.fontFamily || d.font_family || 'Inter',
          showToppersOnHomepage: d.showToppersOnHomepage ?? d.show_toppers_on_homepage ?? true,
          websiteUrl: d.websiteUrl || d.website_url || '',
        });
      }
      if (brRes.status === 'fulfilled') setBranches(brRes.value?.data || []);
      if (medRes.status === 'fulfilled') setMedia(medRes.value?.data || []);
      if (revRes.status === 'fulfilled') setReviews(revRes.value?.data?.reviews || revRes.value?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e?.preventDefault?.();
    setSaving(true);
    try {
      await apiClient.put('/admin/college-settings', form);
      await refreshSettings?.();
      setNotice({ type: 'success', message: 'Live website configuration updated across all public pages and portals.' });
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save website configuration.' });
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'login-portal') {
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="Website Design & Customization • Part 17" title="3D Rotating Login Portal Designer" subtitle="Customize the cinematic 3D glass login experience, campus background, portal card accents, and welcome message." />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <LoginPortalDesignTab showNotification={(msg, type) => setNotice({ message: msg, type })} />
        </div>
      </div>
    );
  }

  if (mode === 'branches') {
    const togglePublicBranch = async (br) => {
      await apiClient.patch(`/academics/branches/${br.id}`, { show_on_website: br.show_on_website === false });
      setNotice({ type: 'success', message: `${br.name} visibility updated on public website.` });
      await loadAll();
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="Website Content Management • Part 17" title="Public Branches & Stream Showcase Control" subtitle="Choose which branches appear in the homepage academic programs section." />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {branches.map((br) => (
            <div key={br.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{br.code}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${br.show_on_website !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {br.show_on_website !== false ? 'Shown on Website' : 'Hidden'}
                </span>
              </div>
              <div className="font-bold text-sm text-slate-900">{br.name}</div>
              <p className="text-slate-500">{br.description || 'Displayed in public Programs section.'}</p>
              <button type="button" onClick={() => togglePublicBranch(br)} className="w-full py-2 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-800">
                {br.show_on_website !== false ? 'Hide From Public Website' : 'Show On Public Website'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'media-library') {
    const uploadAsset = async (e) => {
      e.preventDefault();
      await apiClient.post('/chairman-control/media', mediaDraft);
      setNotice({ type: 'success', message: `Asset "${mediaDraft.title}" added to Website Media Library.` });
      setMediaDraft({ title: '', media_type: 'image', category: 'Banner & Branding', placement: 'general', media_url: '', alt_text: '', caption: '' });
      await loadAll();
    };
    const deleteAsset = async (id) => {
      await apiClient.delete(`/chairman-control/media/${id}`);
      setNotice({ type: 'success', message: 'Media asset deleted.' });
      await loadAll();
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="Website Content Management • Part 17" title="Central Website Media Library" subtitle="Upload banners, logos, event images, videos, and brochures from computer or mobile devices, inspect previews, and reuse asset URLs." />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <form onSubmit={uploadAsset} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required placeholder="Asset Title *" value={mediaDraft.title} onChange={(e) => setMediaDraft({ ...mediaDraft, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <select value={mediaDraft.media_type} onChange={(e) => setMediaDraft({ ...mediaDraft, media_type: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="image">Image</option><option value="video">Video</option><option value="document">PDF / Brochure</option>
            </select>
            <input placeholder="Placement (hero / gallery / logo)" value={mediaDraft.placement} onChange={(e) => setMediaDraft({ ...mediaDraft, placement: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
            <input placeholder="Alt Text / Caption" value={mediaDraft.caption} onChange={(e) => setMediaDraft({ ...mediaDraft, caption: e.target.value, alt_text: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input required placeholder="Asset URL or upload file from computer/mobile *" value={mediaDraft.media_url} onChange={(e) => setMediaDraft({ ...mediaDraft, media_url: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-slate-200" />
            <FilePickerButton label="Choose File" accept="image/*,video/*,application/pdf" maxMb={5} onFileLoaded={(r) => r?.dataUrl && setMediaDraft({ ...mediaDraft, media_url: r.dataUrl, title: mediaDraft.title || r.name })} />
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save to Library</button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {media.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs text-xs">
              <div className="h-36 bg-slate-100 flex items-center justify-center overflow-hidden">
                {m.media_type === 'image' ? <img src={m.media_url} alt={m.alt_text || m.title} className="w-full h-full object-cover" /> : <ImageIcon className="w-8 h-8 text-slate-400" />}
              </div>
              <div className="p-3.5 space-y-2">
                <div className="font-bold text-slate-900 truncate">{m.title}</div>
                <div className="text-[11px] text-slate-500">{m.category} • {m.placement}</div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button type="button" onClick={() => { navigator.clipboard?.writeText(m.media_url); setNotice({ type: 'success', message: 'Copied media URL to clipboard.' }); }} className="text-blue-600 font-semibold hover:underline">Copy URL</button>
                  <button type="button" onClick={() => deleteAsset(m.id)} className="text-rose-600 font-semibold inline-flex items-center gap-1"><Trash2 className="w-3 h-3" />Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'reviews') {
    const moderate = async (id, action) => {
      await apiClient.post(`/admin/reviews/${id}/moderate`, { action });
      setNotice({ type: 'success', message: `Review #${id} marked ${action}.` });
      await loadAll();
    };
    return (
      <div className="space-y-6">
        <ChairmanHeader eyebrow="Website Content Management • Part 17" title="Student & Parent Reviews Moderation" subtitle="Approve, feature, or decline public testimonials submitted via the college website." />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No reviews submitted yet.</div>
          ) : reviews.map((rev) => (
            <div key={rev.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold text-slate-900">{rev.reviewer_name || rev.author_name} <span className="text-amber-600">• {rev.rating || 5}★</span></div>
                <p className="text-slate-600 mt-1">{rev.review_text || rev.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => moderate(rev.id, 'approved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Approve</button>
                <button type="button" onClick={() => moderate(rev.id, 'rejected')} className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold">Reject</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Website Content & Design Control • Part 17"
        title={
          mode === 'college-info' ? 'College Information & Official Branding' :
          mode === 'footer' ? 'Footer, Accreditation & Copyright Control' :
          mode === 'theme' ? 'Website Theme Colors, Fonts & Layout' :
          'Public Homepage Editor & Live Preview'
        }
        subtitle="Changes saved here update the live college homepage, footer, headers, portals, and PDF receipt branding immediately."
        actions={
          <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-blue-700">
            <ExternalLink className="w-3.5 h-3.5" /> Open Live Homepage
          </a>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 text-xs">
        {loading ? (
          <div className="py-8 text-center text-slate-500">Loading current website configuration...</div>
        ) : (
          <>
            {(mode === 'homepage' || mode === 'college-info') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div><label className="font-semibold text-slate-700 block mb-1">Full College Name *</label><input value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Short Name</label><input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Board Code</label><input value={form.collegeCode} onChange={(e) => setForm({ ...form, collegeCode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Institutional Tagline</label><input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Official Email</label><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Official Helpline Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div className="sm:col-span-2 lg:col-span-3"><label className="font-semibold text-slate-700 block mb-1">Campus Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div className="sm:col-span-2 flex items-end gap-2">
                  <div className="flex-1"><label className="font-semibold text-slate-700 block mb-1">College Logo URL</label><input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                  <FilePickerButton label="Upload Logo" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setForm({ ...form, logoUrl: r.dataUrl })} />
                </div>
                <div><label className="font-semibold text-slate-700 block mb-1">Established Year</label><input value={form.estdYear} onChange={(e) => setForm({ ...form, estdYear: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              </div>
            )}

            {mode === 'homepage' && (
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div className="font-bold text-sm text-slate-900 flex items-center gap-2"><Globe className="w-4 h-4 text-blue-600" /> Homepage Hero Banner & Vision Statements</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><label className="font-semibold text-slate-700 block mb-1">Hero Headline</label><input value={form.heroTitle} onChange={(e) => setForm({ ...form, heroTitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1"><label className="font-semibold text-slate-700 block mb-1">Hero Campus Image URL</label><input value={form.heroImageUrl} onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                    <FilePickerButton label="Upload Banner" accept="image/*" onFileLoaded={(r) => r?.dataUrl && setForm({ ...form, heroImageUrl: r.dataUrl })} />
                  </div>
                </div>
                <div><label className="font-semibold text-slate-700 block mb-1">Hero Supporting Paragraph</label><textarea rows={2} value={form.heroSubtitle} onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><label className="font-semibold text-slate-700 block mb-1">Institutional Vision</label><textarea rows={2} value={form.visionText} onChange={(e) => setForm({ ...form, visionText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                  <div><label className="font-semibold text-slate-700 block mb-1">Principal / Chairman Welcome Note</label><textarea rows={2} value={form.principalMessage} onChange={(e) => setForm({ ...form, principalMessage: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                </div>
              </div>
            )}

            {mode === 'footer' && (
              <div className="space-y-4">
                <div><label className="font-semibold text-slate-700 block mb-1">Statutory Accreditation Strip Text</label><input value={form.accreditationText} onChange={(e) => setForm({ ...form, accreditationText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
                <div><label className="font-semibold text-slate-700 block mb-1">Copyright / Footer Legal Text</label><input value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
              </div>
            )}

            {mode === 'theme' && (
              <div className="space-y-5">
                <div className="font-bold text-sm text-slate-900 flex items-center gap-2"><Palette className="w-4 h-4 text-blue-600" /> Live Institutional Theme Palette & Layout</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Primary Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={form.primaryColor || '#183B56'} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="h-9 w-12 rounded border border-slate-200" />
                      <input value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Secondary Sidebar Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={form.secondaryColor || '#0F1E33'} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="h-9 w-12 rounded border border-slate-200" />
                      <input value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Accent Action Color</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={form.accentColor || '#2563EB'} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="h-9 w-12 rounded border border-slate-200" />
                      <input value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-200 font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Typography Family</label>
                    <select value={form.fontFamily} onChange={(e) => setForm({ ...form, fontFamily: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                      <option value="Inter">Inter (Modern Sans)</option>
                      <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                      <option value="DM Sans">DM Sans</option>
                      <option value="Georgia">Classic Serif (Academic)</option>
                    </select>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={form.showToppersOnHomepage} onChange={(e) => setForm({ ...form, showToppersOnHomepage: e.target.checked })} />
                  <span>Display Rank Holders & Toppers Showcase on Public Homepage</span>
                </label>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg text-white flex items-center justify-center font-bold" style={{ backgroundColor: form.accentColor }}>Aa</div>
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> Live Brand Swatch Preview</div>
                      <div className="text-[11px] text-slate-500">Font: {form.fontFamily} • Primary: {form.primaryColor} • Accent: {form.accentColor}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button disabled={saving} type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold">
                <Save className="w-4 h-4" />
                <span>{saving ? 'Publishing Changes...' : 'Save & Publish Live Settings'}</span>
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
};

export const ChairmanWebsiteControlPage = ({ mode = 'homepage', ...rest }) =>
  mode === 'homepage' ? <HomepageCmsStudio /> : <ChairmanWebsiteControlInner mode={mode} {...rest} />;

export default ChairmanWebsiteControlPage;
