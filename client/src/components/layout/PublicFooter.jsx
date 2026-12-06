import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Mail, MapPin, Phone, ArrowUp, Clock, ShieldCheck, Award } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { usePublicCms } from '../../context/PublicCmsContext';
import ResponsiveCmsImage from '../media/ResponsiveCmsImage';

const DEFAULT_FOOTER_COLUMNS = [
  {
    title: 'Academics & Campus',
    links: [
      { label: 'Academic Branches', url: '/academics/branches' },
      { label: 'Faculty Directory', url: '/faculty' },
      { label: 'Student Life', url: '/student-life' },
      { label: 'Campus Gallery', url: '/gallery' },
      { label: 'Downloads & Prospectus', url: '/downloads' },
    ],
  },
  {
    title: 'Portals & Admissions',
    links: [
      { label: 'Student Portal Login', url: '/login' },
      { label: 'Parent Progress Portal', url: '/login?role=parent' },
      { label: 'Apply Online 2026–27', url: '/admissions/apply' },
      { label: 'Track Application', url: '/admissions/track' },
      { label: 'Official Notices', url: '/announcements' },
    ],
  },
];

export const PublicFooter = () => {
  const { settings: ctxSettings } = useSettings();
  const { bootstrap } = usePublicCms();
  const s = bootstrap?.settings || {};

  const collegeName = s.collegeName || ctxSettings?.college_name || 'Apex Intermediate & Junior College';
  const accreditation = s.accreditationText || ctxSettings?.accreditation_text || 'Affiliated with Board of Intermediate Education (Code: 24018) • ISO 9001:2015';
  const address = s.address || ctxSettings?.address || 'Educational Enclave, College Road, Vidya Nagar';
  const phone = s.phone || ctxSettings?.phone || '+91 (040) 2345-6789';
  const email = s.email || ctxSettings?.email || 'admissions@apexcollege.edu.in';
  const officeHours = s.officeHours || ctxSettings?.office_hours || 'Mon – Sat: 8:30 AM – 5:30 PM IST';
  const footerText = s.footerText || ctxSettings?.footer_text || 'All institutional rights reserved.';
  const socialLinks = s.socialLinks || ctxSettings?.social_links || {};
  const footCfg = s.footerConfig || {};
  const columns = (Array.isArray(s.footerColumns) && s.footerColumns.length ? s.footerColumns : DEFAULT_FOOTER_COLUMNS)
    .filter((_, idx) => (idx === 0 ? footCfg.showColumn1 !== false : idx === 1 ? footCfg.showColumn2 !== false : true))
    .slice(0, 3);
  const footerBg = footCfg.footerBg || '#FFFFFF';
  const footerTextColor = footCfg.footerTextColor || '#171717';
  const footerLogoUrl = footCfg.footerLogoUrl || s.logoUrl || ctxSettings?.logo_url || '';

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="border-t border-[#E8EAED]" style={{ backgroundColor: footerBg, color: footerTextColor }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {footCfg.showBrandColumn !== false && (
          <div className="space-y-4">
            <div className="flex items-center space-x-2.5">
              {footerLogoUrl ? (
                <ResponsiveCmsImage
                  src={footerLogoUrl}
                  media={footCfg.footerLogoMedia}
                  alt={collegeName}
                  className="w-9 h-9 rounded-lg object-cover border border-[#E8EAED]"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] border border-[#2563EB]/20">
                  <GraduationCap className="w-5 h-5" />
                </div>
              )}
              <div>
                <h3 className="font-bold text-base tracking-tight leading-tight">{collegeName}</h3>
                <span className="text-[11px] font-medium opacity-75 block">Intermediate Institution</span>
              </div>
            </div>

            <p className="text-xs opacity-80 leading-relaxed">{footCfg.footerDescription || accreditation}</p>

            <div className="space-y-2 text-xs text-[#626A73]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span>Verified Attendance, Fee & Academic Transparency</span>
              </div>
              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>Dedicated 1st & 2nd Year Mentorship</span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2 text-xs text-[#626A73]">
              {[
                { key: 'linkedin', label: 'LinkedIn', path: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z M4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' },
                { key: 'youtube', label: 'YouTube', path: 'M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z M9.75 15.02V8.48l5.75 3.27-5.75 3.27z' },
                { key: 'facebook', label: 'Facebook', path: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z' },
                { key: 'instagram', label: 'Instagram', path: 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z M17.5 6.5h.01 M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z' },
              ].map((net) => (
                <a
                  key={net.key}
                  href={socialLinks[net.key] || `https://${net.key}.com`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={net.label}
                  title={net.label}
                  className="w-8 h-8 rounded-lg bg-[#F7F8FA] hover:bg-[#2563EB] hover:text-white flex items-center justify-center border border-[#E8EAED] transition-colors"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={net.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
          )}

          {columns.map((col, idx) => (
            <div key={col.title || idx}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171717] mb-3 pb-1 border-b border-[#E8EAED]">
                {col.title}
              </h4>
              <ul className="space-y-2 text-xs text-[#626A73]">
                {(col.links || []).map((link) => (
                  <li key={link.url + link.label}>
                    <Link to={link.url} className="hover:text-[#2563EB] transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {footCfg.showContactColumn !== false && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171717] mb-3 pb-1 border-b border-[#E8EAED]">
              Campus Office
            </h4>
            <div className="space-y-2 text-xs text-[#626A73]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span className="leading-snug">{address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#2563EB] shrink-0" />
                <a href={`tel:${String(phone).replace(/[^+\d]/g, '')}`} className="hover:text-[#171717]">
                  {phone}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#2563EB] shrink-0" />
                <a href={`mailto:${email}`} className="hover:text-[#171717]">
                  {email}
                </a>
              </div>
              <div className="flex items-center gap-2 pt-1 text-[11px] text-[#626A73]">
                <Clock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>{officeHours}</span>
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#E8EAED] py-4 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#626A73] gap-3">
          <p>
            © {new Date().getFullYear()} {collegeName}. {footerText}
          </p>

          <div className="flex items-center space-x-4 text-xs">
            <Link to="/privacy-policy" className="hover:text-[#171717] transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link to="/terms-and-conditions" className="hover:text-[#171717] transition-colors">
              Terms & Conditions
            </Link>
            <span>•</span>
            <Link to="/contact" className="hover:text-[#171717] transition-colors">
              Contact Desk
            </Link>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-xs text-[#2563EB] hover:text-[#1d4ed8] transition-colors"
            aria-label="Scroll to top"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
