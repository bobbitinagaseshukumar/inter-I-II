import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Menu,
  X,
  LogIn,
  ArrowRight,
  Phone,
  ChevronDown,
  Search,
  Sparkles,
  FlaskConical,
  Stethoscope,
  Building2,
  Layers,
} from 'lucide-react';
import { Button } from '../ui/Button/Button';
import { IconButton } from '../ui/Button/IconButton';
import { useSettings } from '../../context/SettingsContext';

/**
 * PURE WHITE NAVIGATION HEADER — MINIMALIST UNIVERSITY DESIGN
 * White background (#FFFFFF), subtle borders (#E8EAED), blue accent (#2563EB).
 */
export const PublicHeader = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [academicsOpen, setAcademicsOpen] = useState(false);
  const [admissionsOpen, setAdmissionsOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const academicsRef = useRef(null);
  const admissionsRef = useRef(null);
  const collegeShortName = settings?.short_name || settings?.college_name || 'Apex College';
  const collegeTagline = settings?.tagline || 'Intermediate & Degree College';

  const isHomeRoute = ['/', '/home', '/about', '/branches', '/facilities', '/contact'].includes(location.pathname);

  const scrollToSection = (sectionId) => {
    setAcademicsOpen(false);
    setAdmissionsOpen(false);
    setMobileMenuOpen(false);
    setSearchModalOpen(false);

    if (isHomeRoute) {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (window.location.hash !== `#${sectionId}`) {
          window.history.replaceState(null, '', `/#${sectionId}`);
        }
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  // Close desktop dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (academicsRef.current && !academicsRef.current.contains(e.target)) {
        setAcademicsOpen(false);
      }
      if (admissionsRef.current && !admissionsRef.current.contains(e.target)) {
        setAdmissionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sticky border & shadow on scroll
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setAcademicsOpen(false);
    setAdmissionsOpen(false);
    setSearchModalOpen(false);
  }, [location.pathname, location.hash]);

  // Lock body scroll when mobile menu or search modal is open
  useEffect(() => {
    if (mobileMenuOpen || searchModalOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          setMobileMenuOpen(false);
          setSearchModalOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [mobileMenuOpen, searchModalOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchModalOpen(false);
      navigate(`/library?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      {/* =========================================================================
          TOP SLIM ANNOUNCEMENT BAR — LIGHT / WHITE MINIMAL
          ========================================================================= */}
      {announcementVisible && (
        <aside
          aria-label="College announcement"
          className="bg-[#F7F8FA] text-[#171717] text-xs border-b border-[#E8EAED] relative z-[1150]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-center sm:text-left flex-wrap mx-auto sm:mx-0">
              <span className="inline-flex items-center gap-1 bg-[#2563EB] text-white font-medium px-2 py-0.5 rounded text-[11px]">
                Admissions 2026–2027
              </span>
              <span className="text-[#626A73] text-xs">
                Applications open for 1st Year Intermediate (MPC, BiPC, MA) • Board Code: 24018
              </span>
              <Link
                to="/admissions"
                className="text-[#2563EB] hover:underline font-medium inline-flex items-center gap-0.5 ml-1"
              >
                Apply Online <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="hidden sm:flex items-center gap-4 text-xs text-[#626A73]">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3 h-3 text-[#2563EB]" />
                <a href="tel:+914023456789" className="hover:text-[#171717] transition-colors">+91 (040) 2345-6789</a>
              </span>
              <button
                type="button"
                onClick={() => setAnnouncementVisible(false)}
                aria-label="Dismiss announcement"
                className="text-[#626A73] hover:text-[#171717] p-0.5 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* =========================================================================
          MAIN NAVIGATION HEADER — PURE WHITE
          ========================================================================= */}
      <header
        className={`sticky top-0 z-[1100] bg-white transition-all duration-200 border-b ${
          scrolled ? 'border-[#E8EAED] shadow-xs' : 'border-[#E8EAED]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[72px] sm:h-18">
            {/* Left: College Logo & Name */}
            <Link
              to="/"
              className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
            >
              <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] border border-[#2563EB]/20 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#171717] text-lg tracking-tight leading-none">
                    {collegeShortName}
                  </span>
                  <span className="text-[10px] font-medium bg-[#F7F8FA] text-[#626A73] border border-[#E8EAED] px-1.5 py-0.5 rounded">
                    ESTD. 1998
                  </span>
                </div>
                <span className="text-[11px] text-[#626A73] mt-0.5">
                  {collegeTagline}
                </span>
              </div>
            </Link>

            {/* Center: Desktop Navigation */}
            <nav
              aria-label="Main navigation"
              className="hidden lg:flex items-center space-x-1 text-sm font-medium text-[#171717]"
            >
              <Link
                to="/"
                onClick={() => {
                  setAcademicsOpen(false);
                  setAdmissionsOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors"
              >
                Home
              </Link>

              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors"
              >
                About
              </button>

              {/* Academics Dropdown */}
              <div
                ref={academicsRef}
                className="relative"
                onMouseEnter={() => setAcademicsOpen(true)}
                onMouseLeave={() => setAcademicsOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAdmissionsOpen(false);
                    setAcademicsOpen((prev) => !prev);
                  }}
                  className="flex items-center gap-1 px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors focus:outline-none"
                  aria-expanded={academicsOpen}
                >
                  <span>Academics</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-[#626A73] transition-transform ${academicsOpen ? 'rotate-180' : ''}`} />
                </button>

                {academicsOpen && (
                  <div className="absolute top-full left-0 w-64 bg-white rounded-xl shadow-lg border border-[#E8EAED] p-2 z-50">
                    <button
                      type="button"
                      onClick={() => scrollToSection('programs')}
                      className="w-full flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      <div className="p-1.5 rounded-md bg-[#2563EB]/10 text-[#2563EB] mt-0.5">
                        <FlaskConical className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#171717]">MPC Stream</div>
                        <div className="text-[11px] text-[#626A73]">Maths, Physics, Chem • IIT-JEE Track</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('programs')}
                      className="w-full flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      <div className="p-1.5 rounded-md bg-[#0F766E]/10 text-[#0F766E] mt-0.5">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#171717]">BiPC Stream</div>
                        <div className="text-[11px] text-[#626A73]">Biology, Physics, Chem • NEET Track</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('programs')}
                      className="w-full flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      <div className="p-1.5 rounded-md bg-[#2563EB]/10 text-[#2563EB] mt-0.5">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#171717]">MA / CEC Stream</div>
                        <div className="text-[11px] text-[#626A73]">Commerce & Arts • CA & UPSC Track</div>
                      </div>
                    </button>
                    <div className="border-t border-[#E8EAED] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => scrollToSection('facilities')}
                        className="w-full flex items-center gap-2 p-2 rounded-lg text-xs font-medium text-[#2563EB] hover:bg-[#F7F8FA] transition-colors text-left"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        Science Laboratories & Practical Training
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Admissions Dropdown */}
              <div
                ref={admissionsRef}
                className="relative"
                onMouseEnter={() => setAdmissionsOpen(true)}
                onMouseLeave={() => setAdmissionsOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAcademicsOpen(false);
                    setAdmissionsOpen((prev) => !prev);
                  }}
                  className="flex items-center gap-1 px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors focus:outline-none"
                  aria-expanded={admissionsOpen}
                >
                  <span>Admissions</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-[#626A73] transition-transform ${admissionsOpen ? 'rotate-180' : ''}`} />
                </button>

                {admissionsOpen && (
                  <div className="absolute top-full left-0 w-60 bg-white rounded-xl shadow-lg border border-[#E8EAED] p-2 z-50">
                    <Link
                      to="/admissions"
                      onClick={() => setAdmissionsOpen(false)}
                      className="block p-2.5 rounded-lg text-xs font-semibold text-[#171717] hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      Admissions 2026–27 Overview
                    </Link>
                    <button
                      type="button"
                      onClick={() => scrollToSection('admissions-cta')}
                      className="w-full block p-2 rounded-lg text-xs text-[#626A73] hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      Eligibility & Application Steps
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('why-choose')}
                      className="w-full block p-2 rounded-lg text-xs text-[#626A73] hover:bg-[#F7F8FA] transition-colors text-left"
                    >
                      Merit Scholarships (up to 100%)
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => scrollToSection('facilities')}
                className="px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors"
              >
                Campus
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('news')}
                className="px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors"
              >
                News
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="px-3.5 py-2 rounded-md hover:text-[#2563EB] hover:bg-[#F7F8FA] transition-colors"
              >
                Contact
              </button>
            </nav>

            {/* Right: Actions */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                aria-label="Search college resources"
                className="p-2 rounded-lg text-[#626A73] hover:text-[#171717] hover:bg-[#F7F8FA] transition-colors focus:outline-none"
              >
                <Search className="w-4 h-4" />
              </button>

              <Link to="/login">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={LogIn}
                  className="hidden md:inline-flex text-xs font-medium text-[#171717] hover:bg-[#F7F8FA] border border-[#E8EAED]"
                >
                  Portal Login
                </Button>
              </Link>

              <Link to="/admissions">
                <Button
                  size="sm"
                  className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs px-4 py-2 rounded-lg shadow-xs transition-all flex items-center gap-1.5"
                >
                  <span>Apply Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>

              {/* Mobile Menu Trigger */}
              <div className="lg:hidden">
                <IconButton
                  icon={Menu}
                  variant="ghost"
                  size="md"
                  ariaLabel="Open menu"
                  onClick={() => setMobileMenuOpen(true)}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* =========================================================================
          SEARCH MODAL — CLEAN WHITE
          ========================================================================= */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-[1500] flex items-start justify-center pt-20 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs transition-opacity"
            onClick={() => setSearchModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-[#E8EAED] p-6 z-10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8EAED]">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#2563EB]" />
                <h3 className="font-semibold text-base text-[#171717]">Search College Resources</h3>
              </div>
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                ariaLabel="Close"
                onClick={() => setSearchModalOpen(false)}
              />
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Search library catalogue by ISBN, title, or author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-sm text-[#171717] placeholder-[#626A73]"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[#626A73]">
                  Try: <em>Organic Chemistry</em>, <em>Calculus</em>, <em>Physics</em>
                </span>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white text-xs font-medium px-4 rounded-lg"
                >
                  Search
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MOBILE NAVIGATION DRAWER — PURE WHITE
          ========================================================================= */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[1400] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div className="fixed inset-y-0 right-0 max-w-xs w-full bg-white shadow-xl flex flex-col z-10 animate-in slide-from-right duration-200">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[#E8EAED] bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB]">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-sm block leading-tight text-[#171717]">Apex College</span>
                  <span className="text-[10px] text-[#626A73] block">Intermediate College</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#626A73] hover:text-[#171717] p-1 rounded-md"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Links */}
            <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
              <Link
                to="/"
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                Home
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('programs')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                Academics (MPC, BiPC, MA)
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('why-choose')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                Why Choose Us
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('facilities')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                Campus Facilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('news')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                News & Events
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="w-full text-left flex items-center px-3 py-2 rounded-lg text-sm font-medium text-[#171717] hover:bg-[#F7F8FA]"
              >
                Contact
              </button>
            </nav>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-[#E8EAED] space-y-2 bg-[#F7F8FA]">
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block w-full">
                <Button variant="secondary" size="md" fullWidth leftIcon={LogIn} className="text-xs font-medium border-[#E8EAED] bg-white">
                  Portal Login (5 Portals)
                </Button>
              </Link>
              <Link to="/admissions" onClick={() => setMobileMenuOpen(false)} className="block w-full">
                <Button
                  size="md"
                  fullWidth
                  className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs"
                >
                  Apply Online 2026
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PublicHeader;
