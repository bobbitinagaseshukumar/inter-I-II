import React from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  MapPin,
  Phone,
  Mail,
  Clock,
  ShieldCheck,
  ArrowUp,
  Award,
  BookOpen,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

/**
 * PURE WHITE FOOTER — MINIMALIST UNIVERSITY DESIGN
 * Pure white background (#FFFFFF), thin border (#E8EAED), dark text (#171717),
 * gray secondary (#626A73), and blue links (#2563EB).
 */
export const PublicFooter = () => {
  const { settings } = useSettings();
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-white text-[#171717] border-t border-[#E8EAED]">
      {/* Statutory / Trust Strip */}
      <div className="bg-[#F7F8FA] border-b border-[#E8EAED] py-3 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between text-xs text-[#626A73] gap-2">
          <div className="flex items-center gap-2 text-center sm:text-left flex-wrap justify-center">
            <span className="flex items-center gap-1.5 text-[#171717] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              {settings?.accreditation_text || 'Affiliated with Board of Intermediate Education (BIE)'}
            </span>
            <span className="text-[#E8EAED] hidden sm:inline">•</span>
            <span>College Code: <strong className="text-[#171717] font-mono">{settings?.college_code || '24018'}</strong></span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span>Anti-Ragging Helpline (24/7):</span>
            <a href="tel:18001805522" className="text-[#2563EB] font-mono font-semibold hover:underline">
              1800-180-5522 (Toll Free)
            </a>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Col 1: Institutional Overview */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] border border-[#2563EB]/20">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base tracking-tight text-[#171717]">
                  {settings?.short_name || settings?.college_name || 'Apex College'}
                </h3>
                <p className="text-[11px] text-[#626A73]">
                  {settings?.college_name || 'Intermediate & Degree College'} • Estd. {settings?.estd_year || '1998'}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#626A73] leading-relaxed max-w-sm">
              A premier educational institution dedicated to academic distinction, scientific inquiry, and ethical leadership across MPC, BiPC, and MA streams.
            </p>

            <div className="space-y-1 pt-1 text-xs text-[#626A73]">
              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>99.4% Board Public Examination Pass Record</span>
              </div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>Dr. Sarvepalli Radhakrishnan Central Library (45,000+ Titles)</span>
              </div>
            </div>

            {/* Social Links */}
            <div className="pt-2 flex items-center gap-2.5 text-xs text-[#626A73]">
              <span className="text-[11px] font-medium text-[#171717]">Connect:</span>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="w-7 h-7 rounded-md bg-[#F7F8FA] hover:bg-[#2563EB] hover:text-white flex items-center justify-center border border-[#E8EAED] transition-colors"
                aria-label="LinkedIn"
              >
                in
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                className="w-7 h-7 rounded-md bg-[#F7F8FA] hover:bg-[#2563EB] hover:text-white flex items-center justify-center border border-[#E8EAED] transition-colors"
                aria-label="YouTube"
              >
                yt
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                className="w-7 h-7 rounded-md bg-[#F7F8FA] hover:bg-[#2563EB] hover:text-white flex items-center justify-center border border-[#E8EAED] transition-colors"
                aria-label="Facebook"
              >
                fb
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="w-7 h-7 rounded-md bg-[#F7F8FA] hover:bg-[#2563EB] hover:text-white flex items-center justify-center border border-[#E8EAED] transition-colors"
                aria-label="Instagram"
              >
                ig
              </a>
            </div>
          </div>

          {/* Col 2: Academic Streams */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171717] mb-3 pb-1 border-b border-[#E8EAED]">
              Academic Streams
            </h4>
            <ul className="space-y-2 text-xs text-[#626A73]">
              <li>
                <Link to="/#programs" className="hover:text-[#2563EB] transition-colors">
                  MPC (Mathematics, Physics, Chemistry)
                </Link>
              </li>
              <li>
                <Link to="/#programs" className="hover:text-[#2563EB] transition-colors">
                  BiPC (Biology, Physics, Chemistry)
                </Link>
              </li>
              <li>
                <Link to="/#programs" className="hover:text-[#2563EB] transition-colors">
                  MA / CEC (Commerce & Economics)
                </Link>
              </li>
              <li>
                <Link to="/#facilities" className="hover:text-[#2563EB] transition-colors">
                  Practical Science Laboratories
                </Link>
              </li>
              <li>
                <Link to="/library" className="hover:text-[#2563EB] transition-colors">
                  Central Library & Research Hub
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Student & Portals */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171717] mb-3 pb-1 border-b border-[#E8EAED]">
              Portals & Services
            </h4>
            <ul className="space-y-2 text-xs text-[#626A73]">
              <li>
                <Link to="/login" className="hover:text-[#2563EB] transition-colors">
                  Student Portal Login
                </Link>
              </li>
              <li>
                <Link to="/login?role=parent" className="hover:text-[#2563EB] transition-colors">
                  Parent Progress Portal
                </Link>
              </li>
              <li>
                <Link to="/login?role=faculty" className="hover:text-[#2563EB] transition-colors">
                  Faculty Directory & Intranet
                </Link>
              </li>
              <li>
                <Link to="/admissions" className="hover:text-[#2563EB] transition-colors">
                  Online Admissions 2026–27
                </Link>
              </li>
              <li>
                <Link to="/login?redirect=/fees" className="hover:text-[#2563EB] transition-colors">
                  Fee Payment Gateway
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Campus Office */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171717] mb-3 pb-1 border-b border-[#E8EAED]">
              Campus Office
            </h4>
            <div className="space-y-2 text-xs text-[#626A73]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                <span className="leading-snug">
                  {settings?.address || 'Educational Enclave, Road No. 12, Banjara Hills, Hyderabad, Telangana — 500034'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                <a href={`tel:${(settings?.phone || '+914023456789').replace(/[^+\d]/g, '')}`} className="hover:text-[#171717] transition-colors">
                  {settings?.phone || '+91 (040) 2345-6789'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                <a href={`mailto:${settings?.email || 'admissions@apexcollege.edu.in'}`} className="hover:text-[#171717] transition-colors">
                  {settings?.email || 'admissions@apexcollege.edu.in'}
                </a>
              </div>
              <div className="flex items-center gap-2 pt-1 text-[11px] text-[#626A73]">
                <Clock className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>Mon – Sat: 8:30 AM – 5:30 PM IST</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Footer: Copyright & Legal */}
      <div className="border-t border-[#E8EAED] py-4 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#626A73] gap-3">
          <p>
            © {new Date().getFullYear()} {settings?.college_name || 'Apex Intermediate & Degree College'}. {settings?.footer_text || 'All institutional rights reserved.'}
          </p>

          <div className="flex items-center space-x-4 text-xs">
            <Link to="/#about" className="hover:text-[#171717] transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link to="/#about" className="hover:text-[#171717] transition-colors">
              Terms of Admission
            </Link>
            <span>•</span>
            <Link to="/#about" className="hover:text-[#171717] transition-colors">
              Anti-Ragging Undertaking
            </Link>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-xs text-[#2563EB] hover:text-[#1d4ed8] transition-colors focus:outline-none"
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
