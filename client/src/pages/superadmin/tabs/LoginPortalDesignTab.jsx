import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Save,
  RotateCcw,
  Image,
  Palette,
  Type,
  Phone,
  Mail,
  Share2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Eye,
  Building,
  GraduationCap,
  Shield,
  BookOpen,
  Lock,
} from 'lucide-react';
import apiClient from '../../../api/client';

// Architectural preset images for campus backgrounds
const BACKGROUND_PRESETS = [
  {
    name: 'Cinematic Dusk Campus',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=2000&auto=format&fit=crop&q=90',
  },
  {
    name: 'Evening University Quad',
    url: 'https://images.unsplash.com/photo-1562774053-701939374585?w=2000&auto=format&fit=crop&q=90',
  },
  {
    name: 'Grand Academic Hall',
    url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=2000&auto=format&fit=crop&q=90',
  },
  {
    name: 'Illuminated Tech Tower',
    url: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=2000&auto=format&fit=crop&q=90',
  },
];

// Architectural preset images for the Welcome card lower half
const CARD_IMAGE_PRESETS = [
  {
    name: 'Lit Modern Facade & Plaza',
    url: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1000&auto=format&fit=crop&q=85',
  },
  {
    name: 'Classical Columns & Lawn',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&auto=format&fit=crop&q=85',
  },
  {
    name: 'Central Clock Tower',
    url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=85',
  },
  {
    name: 'Glass Library Atrium',
    url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1000&auto=format&fit=crop&q=85',
  },
];

export const LoginPortalDesignTab = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState({ show: false, message: '', type: 'success' });

  // Form State
  const [formData, setFormData] = useState({
    college_name: 'Apex Intermediate & Degree College',
    tagline: 'Learn • Grow • Excel',
    code: '24018',
    logo_url: '',
    emblem_url: '',
    welcome_heading: 'Welcome to Our',
    welcome_subheading: 'Digital Campus',
    welcome_description: 'Building a brighter future through quality education',
    campus_background_url: BACKGROUND_PRESETS[0].url,
    welcome_card_image_url: CARD_IMAGE_PRESETS[0].url,
    primary_color: '#020617',
    secondary_color: '#0A1A3F',
    accent_color: '#F59E0B',
    edge_glow_color: '#3B82F6',
    glow_intensity: 'high',
    footer_text: 'Empowering Minds, Shaping Futures',
    support_phone: '+91 98765-43210',
    support_email: 'support@collegeportal.edu',
    social_links: {
      facebook: 'https://facebook.com',
      youtube: 'https://youtube.com',
      instagram: 'https://instagram.com',
      linkedin: 'https://linkedin.com',
      x: 'https://x.com',
    },
  });

  const showNotification = (message, type = 'success') => {
    setFeedback({ show: true, message, type });
    setTimeout(() => setFeedback({ show: false, message: '', type: 'success' }), 5000);
  };

  // Fetch current settings from backend
  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/settings/portal-design');
      if (res.success && res.data) {
        setFormData((prev) => ({
          ...prev,
          ...res.data,
          social_links: {
            ...prev.social_links,
            ...(res.data.social_links || {}),
          },
        }));
      }
    } catch (err) {
      showNotification(err.message || 'Failed to load portal design settings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSocialChange = (network, value) => {
    setFormData((prev) => ({
      ...prev,
      social_links: {
        ...prev.social_links,
        [network]: value,
      },
    }));
  };

  // Save changes
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.put('/settings/portal-design', formData);
      if (res.success) {
        showNotification('Login portal design & branding successfully published to live site!');
      } else {
        showNotification(res.message || 'Failed to save changes.', 'error');
      }
    } catch (err) {
      showNotification(err.message || 'Error updating portal design.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Reset to factory defaults
  const handleReset = async () => {
    if (!window.confirm('Are you sure you want to restore the login portal design to default settings?')) {
      return;
    }
    setResetting(true);
    try {
      const res = await apiClient.post('/settings/portal-design/reset');
      if (res.success && res.data) {
        setFormData(res.data);
        showNotification('Portal design restored to default settings.');
      }
    } catch (err) {
      showNotification(err.message || 'Failed to reset portal design.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {feedback.show && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center justify-between border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span className="font-semibold">{feedback.message}</span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg border border-blue-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-2xs font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Cinematic 3D Rotating Portal Experience</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Login Experience & Portal Design</h2>
          <p className="text-xs text-blue-200/90 mt-1 max-w-2xl leading-relaxed">
            Chairman and Principal governance over the public 3D rotating login portal. Customize
            institutional branding, welcome headlines, high-resolution campus photography, color
            lighting accents, and live social links.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting || loading}
            className="px-4 py-2.5 rounded-xl border border-blue-400/30 hover:border-blue-400 text-blue-200 hover:text-white text-xs font-semibold flex items-center gap-2 bg-blue-950/40 transition-all disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <a
            href="/login"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(245,158,11,0.5)]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Live Login Page</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* =========================================================================
            LEFT COLUMN: CONTROLS & CONFIGURATION FORMS (7 Cols)
            ========================================================================= */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleSave} className="space-y-6">
            {/* 1. Institutional Identity & Headings */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <Type className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  1. Institutional Identity & Headings
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College Name (Public Headline)
                  </label>
                  <input
                    type="text"
                    value={formData.college_name}
                    onChange={(e) => handleChange('college_name', e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                    placeholder="e.g. Vignan Lara Degree College"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Institutional Tagline
                  </label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => handleChange('tagline', e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                    placeholder="e.g. Learn • Grow • Excel"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Welcome Lead Heading
                  </label>
                  <input
                    type="text"
                    value={formData.welcome_heading}
                    onChange={(e) => handleChange('welcome_heading', e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                    placeholder="e.g. Welcome to Our"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Golden Highlight Subheading
                  </label>
                  <input
                    type="text"
                    value={formData.welcome_subheading}
                    onChange={(e) => handleChange('welcome_subheading', e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none font-bold text-amber-600"
                    placeholder="e.g. Digital Campus"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Welcome Card Mission Description
                </label>
                <textarea
                  rows={2}
                  value={formData.welcome_description}
                  onChange={(e) => handleChange('welcome_description', e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="e.g. Building a brighter future through quality education"
                />
              </div>
            </div>

            {/* 2. Visual Photography & Campus Architecture */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <Image className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  2. Visual Photography & Campus Architecture
                </h3>
              </div>

              {/* Full Background Image */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full-Screen Campus Background Image URL
                </label>
                <input
                  type="url"
                  value={formData.campus_background_url}
                  onChange={(e) => handleChange('campus_background_url', e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none font-mono"
                  placeholder="https://..."
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {BACKGROUND_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.name}
                      onClick={() => handleChange('campus_background_url', preset.url)}
                      className={`text-2xs px-2.5 py-1 rounded-lg border transition-all ${
                        formData.campus_background_url === preset.url
                          ? 'bg-blue-50 border-blue-400 text-blue-700 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Welcome Card Building Image */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Welcome Card Lower Facade Image URL
                </label>
                <input
                  type="url"
                  value={formData.welcome_card_image_url}
                  onChange={(e) => handleChange('welcome_card_image_url', e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none font-mono"
                  placeholder="https://..."
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {CARD_IMAGE_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.name}
                      onClick={() => handleChange('welcome_card_image_url', preset.url)}
                      className={`text-2xs px-2.5 py-1 rounded-lg border transition-all ${
                        formData.welcome_card_image_url === preset.url
                          ? 'bg-blue-50 border-blue-400 text-blue-700 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Color Lighting & Glowing Accents */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <Palette className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  3. Color Lighting & Glowing Accents
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Primary Dark
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.primary_color}
                      onChange={(e) => handleChange('primary_color', e.target.value)}
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                    />
                    <span className="text-2xs font-mono text-slate-600">
                      {formData.primary_color}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Secondary Blue
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.secondary_color}
                      onChange={(e) => handleChange('secondary_color', e.target.value)}
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                    />
                    <span className="text-2xs font-mono text-slate-600">
                      {formData.secondary_color}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Accent Gold
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.accent_color}
                      onChange={(e) => handleChange('accent_color', e.target.value)}
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                    />
                    <span className="text-2xs font-mono text-slate-600">
                      {formData.accent_color}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Neon Edge Glow
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.edge_glow_color}
                      onChange={(e) => handleChange('edge_glow_color', e.target.value)}
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                    />
                    <span className="text-2xs font-mono text-slate-600">
                      {formData.edge_glow_color}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Footer & Social Media Channels */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <Share2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  4. Footer & Social Channels
                </h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Banner Motto / Tagline
                </label>
                <input
                  type="text"
                  value={formData.footer_text}
                  onChange={(e) => handleChange('footer_text', e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                  placeholder="e.g. Empowering Minds, Shaping Futures"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['facebook', 'youtube', 'instagram', 'linkedin', 'x'].map((network) => (
                  <div key={network}>
                    <label className="block text-2xs font-semibold text-slate-600 capitalize mb-1">
                      {network === 'x' ? 'X (Twitter)' : network} URL
                    </label>
                    <input
                      type="url"
                      value={formData.social_links[network] || ''}
                      onChange={(e) => handleSocialChange(network, e.target.value)}
                      className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:border-blue-500 outline-none font-mono"
                      placeholder={`https://${network}.com/...`}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Save Button */}
            <div className="sticky bottom-4 z-20">
              <button
                type="submit"
                disabled={saving || loading}
                className="w-full py-3.5 px-6 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Publishing Changes...' : 'Save & Publish Changes to Portal'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* =========================================================================
            RIGHT COLUMN: LIVE INTERACTIVE MINI-PREVIEW (5 Cols)
            ========================================================================= */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 space-y-4">
            <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-semibold text-white">Live Design Preview</span>
                </div>
                <span className="text-2xs text-amber-400 uppercase tracking-wider font-mono">
                  Real-time
                </span>
              </div>

              {/* Scaled Mini 3D Portal Canvas */}
              <div className="relative mt-4 h-[580px] w-full rounded-2xl overflow-hidden bg-[#020617] border border-blue-900/50 flex flex-col justify-between p-3 select-none">
                {/* Background image preview */}
                <div className="absolute inset-0 z-0">
                  <img
                    src={formData.campus_background_url}
                    alt="Preview Campus"
                    className="w-full h-full object-cover filter brightness-[0.35]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-[#020617]/70 to-transparent" />
                </div>

                {/* Top bar preview */}
                <div className="relative z-10 flex items-center justify-between text-2xs px-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-5 h-5 rounded-full bg-amber-400/20 border border-amber-400 flex items-center justify-center text-amber-300 font-serif font-bold text-3xs">
                      ★
                    </div>
                    <span className="font-serif font-bold uppercase text-white tracking-widest text-3xs truncate max-w-[120px]">
                      {formData.college_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-400 text-3xs">
                    <Lock className="w-2.5 h-2.5 text-cyan-400" />
                    <span>Secure Portal</span>
                  </div>
                </div>

                {/* Center Twin Cards Preview */}
                <div className="relative z-10 grid grid-cols-2 gap-2 my-auto px-1">
                  {/* Left Welcome Card Preview */}
                  <div className="relative rounded-2xl overflow-hidden border border-blue-400/80 bg-gradient-to-b from-[#0e2554] to-[#040d24] shadow-[0_0_15px_rgba(59,130,246,0.5)] p-3 text-center flex flex-col justify-between h-[340px]">
                    <div>
                      <div className="w-8 h-8 mx-auto rounded-full bg-amber-400/20 border border-amber-400/60 flex items-center justify-center text-amber-300 font-serif text-xs mb-1">
                        🏛
                      </div>
                      <h4 className="font-serif text-3xs font-bold text-white uppercase tracking-wider line-clamp-1">
                        {formData.college_name}
                      </h4>
                      <p className="font-serif italic text-4xs text-amber-200 tracking-wider">
                        {formData.tagline}
                      </p>
                      <div className="mt-3">
                        <span className="text-3xs text-white block">
                          {formData.welcome_heading}
                        </span>
                        <span className="text-2xs font-serif font-bold text-amber-400 block">
                          {formData.welcome_subheading}
                        </span>
                      </div>
                      <p className="text-4xs text-slate-300 font-light mt-1 line-clamp-2">
                        {formData.welcome_description}
                      </p>
                    </div>

                    <div className="relative h-24 w-full rounded-lg overflow-hidden mt-2">
                      <img
                        src={formData.welcome_card_image_url}
                        alt="Preview Facade"
                        className="w-full h-full object-cover filter brightness-[0.75]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#040d24] to-transparent" />
                    </div>
                  </div>

                  {/* Right Login Card Preview */}
                  <div className="rounded-2xl border border-blue-400/80 bg-gradient-to-b from-[#0b1c40] to-[#030a1e] shadow-[0_0_15px_rgba(59,130,246,0.5)] p-3 flex flex-col justify-between h-[340px] text-center">
                    <div>
                      <div className="w-9 h-9 mx-auto rounded-full bg-blue-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 mb-1.5 shadow-[0_0_10px_rgba(56,189,248,0.5)]">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs font-bold text-white">Student Login</h4>
                      <p className="text-4xs text-slate-400">
                        Enter your <span className="text-cyan-400">details</span> to continue
                      </p>
                    </div>

                    <div className="space-y-2 my-auto">
                      <div className="rounded-full bg-slate-900/90 border border-slate-700 px-2.5 py-1.5 text-4xs text-slate-400 text-left">
                        Admission Number / Roll Number
                      </div>
                      <div className="rounded-full bg-slate-900/90 border border-slate-700 px-2.5 py-1.5 text-4xs text-slate-400 text-left">
                        Password
                      </div>
                      <div className="rounded-full py-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-bold text-3xs shadow-md">
                        ➔ Login
                      </div>
                    </div>

                    <div className="pt-1 border-t border-slate-800 text-4xs text-slate-400">
                      ← Back to Portal Selection
                    </div>
                  </div>
                </div>

                {/* Glowing Floor Ring in Mini-Preview */}
                <div className="relative z-10 mx-auto w-48 h-3 rounded-[100%] border border-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.8)] opacity-70" />

                {/* Footer preview */}
                <div className="relative z-10 flex items-center justify-between text-4xs text-slate-400 px-1 border-t border-slate-800/80 pt-1">
                  <span className="truncate max-w-[150px]">{formData.footer_text}</span>
                  <span className="text-amber-400 font-mono">5 Roles Active</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPortalDesignTab;
