import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Menu,
  X,
  Phone,
  LogIn,
  ChevronDown,
  GraduationCap,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/Button/IconButton';
import { useSettings } from '../../context/SettingsContext';
import { usePublicCms } from '../../context/PublicCmsContext';
import { trackAnalyticsEvent } from '../../services/analytics/publicTracker';

const FALLBACK_NAV = [
  { id: 'home', label: 'Home', url: '/', children: [] },
  {
    id: 'about',
    label: 'About',
    url: '/about',
    children: [
      { id: 'ab-1', label: 'Overview & Heritage', url: '/about', description: 'Institutional profile & mission' },
      { id: 'ab-2', label: 'Vision & Mission', url: '/about/vision-mission', description: 'Core academic principles' },
      { id: 'ab-3', label: 'Leadership Desk', url: '/about/leadership', description: 'Chairman & Principal messages' },
      { id: 'ab-4', label: 'Campus Facilities', url: '/about/facilities', description: 'Labs, library & classrooms' },
    ],
  },
  {
    id: 'academics',
    label: 'Academics',
    url: '/academics',
    children: [
      { id: 'ac-1', label: 'Academic Overview', url: '/academics', description: '1st & 2nd Year Intermediate structure' },
      { id: 'ac-2', label: 'Academic Branches', url: '/academics/branches', description: 'MPC, BiPC, MA & electives' },
      { id: 'ac-3', label: 'Student Life', url: '/student-life', description: 'Clubs, sports & mentorship' },
      { id: 'ac-4', label: 'Downloads & Syllabus', url: '/downloads', description: 'Prospectus & academic calendars' },
    ],
  },
  { id: 'faculty', label: 'Faculty', url: '/faculty', children: [] },
  {
    id: 'admissions',
    label: 'Admissions',
    url: '/admissions',
    children: [
      { id: 'ad-1', label: 'Admissions Portal', url: '/admissions', description: 'Eligibility, fees & dates' },
      { id: 'ad-2', label: 'Apply Online Now', url: '/admissions/apply', description: 'Start new student application' },
      { id: 'ad-3', label: 'Track Application', url: '/admissions/track', description: 'Check live approval status' },
    ],
  },
  { id: 'events', label: 'Events & News', url: '/events', children: [] },
  { id: 'gallery', label: 'Gallery', url: '/gallery', children: [] },
  { id: 'contact', label: 'Contact', url: '/contact', children: [] },
];

export const PublicHeader = () => {
  const { settings: ctxSettings } = useSettings();
  const { bootstrap, prefetchPublicRoute } = usePublicCms();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const closeTimeoutRef = useRef(null);

  const liveSettings = bootstrap?.settings || {};
  const collegeShortName =
    liveSettings.shortName ||
    ctxSettings?.short_name ||
    liveSettings.collegeName?.split(' ').slice(0, 3).join(' ') ||
    ctxSettings?.college_name?.split(' ').slice(0, 3).join(' ') ||
    'Apex Junior College';
  const collegeTagline =
    liveSettings.tagline || ctxSettings?.tagline || 'Excellence in Intermediate Education (1st & 2nd Year)';
  const estdYear = liveSettings.estdYear || ctxSettings?.estd_year || '1998';
  const admissionPhone = liveSettings.admissionPhone || liveSettings.phone || '+91 (040) 2345-6789';
  const logoUrl = liveSettings.logoUrl || ctxSettings?.logo_url;

  const navItems = bootstrap?.navigation?.header?.length ? bootstrap.navigation.header : FALLBACK_NAV;
  const activeAnnouncement = bootstrap?.announcementBars?.[0];

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdownId(null);
    setSearchModalOpen(false);
  }, [location.pathname, location.hash]);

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
      navigate(`/events?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      {announcementVisible && (
        <aside aria-label="College announcement" className="bg-[#F7F8FA] text-[#171717] text-xs border-b border-[#E8EAED] relative z-[1150]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-center sm:text-left flex-wrap mx-auto sm:mx-0">
              <span className="inline-flex items-center gap-1 bg-[#2563EB] text-white font-medium px-2 py-0.5 rounded text-[11px]">
                {activeAnnouncement?.badge_text || 'Admissions 2026–2027'}
              </span>
              <span className="text-[#626A73] text-xs">
                {activeAnnouncement?.subtitle || activeAnnouncement?.title || 'Applications open for 1st & 2nd Year Intermediate cohorts.'}
              </span>
              <Link
                to={activeAnnouncement?.cta_url || '/admissions/apply'}
                className="text-[#2563EB] hover:underline font-medium inline-flex items-center gap-0.5 ml-1"
              >
                {activeAnnouncement?.cta_text || 'Apply Online'} <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="hidden sm:flex items-center gap-4 text-xs text-[#626A73]">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3 h-3 text-[#2563EB]" />
                <a href={`tel:${String(admissionPhone).replace(/[^+\d]/g, '')}`} className="hover:text-[#171717] transition-colors">
                  {admissionPhone}
                </a>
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

      <header
        onClickCapture={(e) => {
          const link = e.target?.closest?.('a');
          if (!link) return;
          trackAnalyticsEvent({
            event_type: 'nav_click',
            route_path: link.getAttribute('href') || '/',
            telemetry_data: { label: String(link.innerText || 'nav').slice(0, 60) },
          });
        }}
        className={`sticky top-0 z-[1100] bg-white transition-all duration-200 border-b ${scrolled ? 'border-[#E8EAED] shadow-xs' : 'border-[#E8EAED]'}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 xl:gap-6 h-[72px]">
            <Link to="/" className="flex items-center gap-2.5 sm:gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg min-w-0 lg:shrink-0">
              {logoUrl ? (
                <img src={logoUrl} alt={collegeShortName} className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg object-cover border border-[#E8EAED] shrink-0" />
              ) : (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] border border-[#2563EB]/20 group-hover:bg-[#2563EB] group-hover:text-white transition-colors shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-[#171717] text-sm sm:text-base tracking-tight leading-tight truncate lg:whitespace-nowrap">
                    {collegeShortName}
                  </span>
                  <span className="hidden 2xl:inline-block text-[10px] font-medium bg-[#F7F8FA] text-[#626A73] border border-[#E8EAED] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                    ESTD. {estdYear}
                  </span>
                </div>
                <span className="hidden 2xl:block text-[11px] text-[#626A73] mt-0.5 truncate max-w-[230px]">
                  {collegeTagline}
                </span>
              </div>
            </Link>

            <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5 text-[13px] xl:text-sm font-medium text-[#171717]">
              {navItems.map((item) => {
                const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                const isActive = location.pathname === item.url || (item.url !== '/' && location.pathname.startsWith(item.url));

                if (!hasChildren) {
                  return (
                    <Link
                      key={item.id || item.label}
                      to={item.url}
                      onMouseEnter={() => prefetchPublicRoute?.(item.url)}
                      onFocus={() => prefetchPublicRoute?.(item.url)}
                      className={`px-2.5 py-2 rounded-md transition-colors whitespace-nowrap ${
                        isActive ? 'text-[#2563EB] bg-[#F7F8FA] font-semibold' : 'hover:text-[#2563EB] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                }

                const isOpen = openDropdownId === (item.id || item.label);
                return (
                  <div
                    key={item.id || item.label}
                    className="relative"
                    onMouseEnter={() => {
                      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
                      setOpenDropdownId(item.id || item.label);
                    }}
                    onMouseLeave={() => {
                      closeTimeoutRef.current = setTimeout(() => setOpenDropdownId(null), 120);
                    }}
                  >
                    <Link
                      to={item.url}
                      className={`flex items-center gap-1 px-3 py-2 rounded-md transition-colors whitespace-nowrap ${
                        isActive ? 'text-[#2563EB] bg-[#F7F8FA] font-semibold' : 'hover:text-[#2563EB] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-[#626A73] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </Link>
                    {isOpen && (
                      <div className="absolute top-full left-0 w-64 bg-white rounded-xl shadow-lg border border-[#E8EAED] p-2 z-50">
                        {item.children.map((child) => (
                          <Link
                            key={child.id || child.url}
                            to={child.url}
                            onMouseEnter={() => prefetchPublicRoute?.(child.url)}
                            onClick={() => setOpenDropdownId(null)}
                            className="block p-2.5 rounded-lg hover:bg-[#F7F8FA] transition-colors"
                          >
                            <div className="text-xs font-semibold text-[#171717]">{child.label}</div>
                            {child.description && <div className="text-[11px] text-[#626A73] mt-0.5">{child.description}</div>}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                aria-label="Search college website"
                className="p-2 rounded-lg text-[#626A73] hover:text-[#171717] hover:bg-[#F7F8FA] transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>

              <Link to="/login" className="shrink-0">
                <Button size="sm" variant="ghost" leftIcon={LogIn} className="hidden md:inline-flex items-center whitespace-nowrap text-xs font-medium text-[#171717] hover:bg-[#F7F8FA] border border-[#E8EAED]">
                  Portal Login
                </Button>
              </Link>

              <Link to="/admissions/apply" className="shrink-0">
                <Button size="sm" rightIcon={ArrowRight} className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs px-3 sm:px-3.5 py-2 rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0">
                  Apply Online
                </Button>
              </Link>

              <div className="lg:hidden">
                <IconButton icon={Menu} variant="ghost" size="md" ariaLabel="Open navigation menu" onClick={() => setMobileMenuOpen(true)} />
              </div>
            </div>
          </div>
        </div>
      </header>

      {searchModalOpen && (
        <div className="fixed inset-0 z-[1500] flex items-start justify-center pt-20 px-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={() => setSearchModalOpen(false)} aria-hidden="true" />
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-[#E8EAED] p-6 z-10">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8EAED]">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#2563EB]" />
                <h3 className="font-semibold text-base text-[#171717]">Search Campus News, Events & Notices</h3>
              </div>
              <IconButton icon={X} size="sm" variant="ghost" ariaLabel="Close" onClick={() => setSearchModalOpen(false)} />
            </div>
            <form onSubmit={handleSearchSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Search admissions, examination notices, scholarships, events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-sm text-[#171717]"
              />
              <div className="flex items-center justify-between pt-1">
                <div className="flex gap-2 text-[11px] text-[#626A73]">
                  <Link to="/academics/branches" onClick={() => setSearchModalOpen(false)} className="hover:text-[#2563EB]">Branches</Link>
                  <span>•</span>
                  <Link to="/faculty" onClick={() => setSearchModalOpen(false)} className="hover:text-[#2563EB]">Faculty</Link>
                  <span>•</span>
                  <Link to="/downloads" onClick={() => setSearchModalOpen(false)} className="hover:text-[#2563EB]">Downloads</Link>
                </div>
                <Button type="submit" size="sm" className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white text-xs font-medium px-4 rounded-lg">
                  Search
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[1400] lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <div className="fixed inset-y-0 right-0 max-w-xs w-full bg-white shadow-xl flex flex-col z-10">
            <div className="flex items-center justify-between p-4 border-b border-[#E8EAED]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB]">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-sm block leading-tight text-[#171717]">{collegeShortName}</span>
                  <span className="text-[10px] text-[#626A73] block">Official Public Portal</span>
                </div>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-[#626A73] hover:text-[#171717] p-1 rounded-md" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <div key={item.id || item.label} className="space-y-0.5">
                  <Link
                    to={item.url}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold text-[#171717] hover:bg-[#F7F8FA]"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-[#626A73]" />
                  </Link>
                  {Array.isArray(item.children) && item.children.length > 0 && (
                    <div className="pl-4 space-y-0.5">
                      {item.children.map((child) => (
                        <Link
                          key={child.id || child.url}
                          to={child.url}
                          onClick={() => setMobileMenuOpen(false)}
                          className="block px-3 py-1.5 rounded-lg text-xs text-[#626A73] hover:text-[#2563EB] hover:bg-[#F7F8FA]"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>

            <div className="p-4 border-t border-[#E8EAED] space-y-2 bg-[#F7F8FA]">
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block w-full">
                <Button variant="secondary" size="md" fullWidth leftIcon={LogIn} className="text-xs font-medium border-[#E8EAED] bg-white">
                  Student / Parent / Faculty Login
                </Button>
              </Link>
              <Link to="/admissions/apply" onClick={() => setMobileMenuOpen(false)} className="block w-full">
                <Button size="md" fullWidth className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs">
                  Apply Online 2026–27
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
