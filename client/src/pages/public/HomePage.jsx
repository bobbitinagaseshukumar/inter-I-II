/**
 * Apex Intermediate & Degree College — Official Institutional Homepage
 * Estd. 1998 • Affiliated with Board of Intermediate Education (Code: 24018)
 *
 * PURE WHITE BACKGROUND, PREMIUM MINIMALISM, MODERN UNIVERSITY WEBSITE
 * Primary Background: #FFFFFF | Accent: #2563EB | Secondary Text: #626A73
 */

import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  ArrowRight,
  BookOpen,
  Users,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Search,
  ExternalLink,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
  FileText,
  FlaskConical,
  Stethoscope,
  Building2,
  HeartHandshake,
  Lightbulb,
  Target,
  Trophy,
  Laptop,
  Check,
  Calendar,
  Bell,
  Megaphone,
  Pin,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button/Button';
import apiClient from '../../api/client';
import { useSettings } from '../../context/SettingsContext';

export const HomePage = () => {
  const { settings } = useSettings();
  const [facilitiesFilter, setFacilitiesFilter] = useState('all');
  const [visitSubmitted, setVisitSubmitted] = useState(null);
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitError, setVisitError] = useState('');
  const [activeMediaTab, setActiveMediaTab] = useState('news'); // 'news', 'timetables', 'exams', 'holidays'
  const [selectedPublication, setSelectedPublication] = useState(null);

  // Live Publications, Toppers, Branches & Media Gallery from Database
  const [liveBundle, setLiveBundle] = useState({
    notices: [],
    news: [],
    timetables: [],
    exams: [],
    holidays: [],
    events: [],
    achievements: [],
    calendar: [],
    toppers: [],
    gallery: [],
    branches: [],
  });
  const location = useLocation();

  // Scroll smoothly to target section when route (/about, /branches, /facilities, /contact) or hash changes
  useEffect(() => {
    const pathToSection = {
      '/about': 'about',
      '/branches': 'programs',
      '/facilities': 'facilities',
      '/contact': 'contact',
    };
    const hashId = location.hash ? location.hash.replace('#', '') : '';
    const targetId = hashId || pathToSection[location.pathname];
    if (targetId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const fetchLiveContent = async () => {
      try {
        const res = await apiClient.get('/public/homepage-bundle');
        if (res.success && res.data) {
          setLiveBundle(res.data);
        }
      } catch {
        // Fall back gracefully
      }
    };
    fetchLiveContent();
  }, []);

  const [visitForm, setVisitForm] = useState({
    name: '',
    phone: '',
    email: '',
    stream: 'MPC (Mathematics, Physics, Chemistry)',
    visitDate: '',
  });

  const handleVisitSubmit = async (e) => {
    e.preventDefault();
    if (!visitForm.name || !visitForm.phone) return;
    setVisitSubmitting(true);
    setVisitError('');
    try {
      const res = await apiClient.post('/public/contact', {
        full_name: visitForm.name,
        email: visitForm.email || 'visitor@collegeportal.edu',
        phone: visitForm.phone,
        enquiry_type: 'admission',
        branch_interested: visitForm.stream,
        subject: `Campus Visit Request — ${visitForm.stream}`,
        message: `Requested campus tour on ${visitForm.visitDate || 'earliest convenient date'} for ${visitForm.stream}.`,
      });
      setVisitSubmitted(res?.data?.reference_number || 'CONFIRMED');
      setVisitForm({
        name: '',
        phone: '',
        email: '',
        stream: 'MPC (Mathematics, Physics, Chemistry)',
        visitDate: '',
      });
    } catch (err) {
      setVisitError(err?.response?.data?.message || err?.message || 'Unable to submit tour request right now.');
    } finally {
      setVisitSubmitting(false);
    }
  };

  // Academic Streams Data
  const academicPrograms = [
    {
      id: 'mpc',
      code: 'MPC',
      name: 'Mathematics, Physics & Chemistry',
      badge: 'IIT-JEE Track',
      badgeColor: 'bg-blue-50 text-[#2563EB] border-blue-200',
      description:
        'A comprehensive foundation in vector calculus, analytical geometry, classical mechanics, thermodynamics, and organic chemistry. Coupled with daily problem-solving workshops and precision laboratory experiments.',
      subjects: [
        'Advanced Mathematics (Algebra & Calculus)',
        'Physics Theory & Practical Laboratory',
        'Physical, Organic & Inorganic Chemistry',
        'In-House Daily IIT-JEE & BITSAT Coaching',
      ],
      careers: 'IIT-JEE Main/Adv, BITSAT, Engineering, Data Science',
      seats: '120 Seats',
      image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'bipc',
      code: 'BiPC',
      name: 'Biology, Physics & Chemistry',
      badge: 'NEET-UG Track',
      badgeColor: 'bg-emerald-50 text-[#0F766E] border-emerald-200',
      description:
        'Designed for aspiring medical, dental, and life-science scholars. Features extensive microscope histology, plant morphology, human physiology dissection simulations, and bio-organic laboratory sessions.',
      subjects: [
        'Botany (Plant Anatomy & Taxonomy)',
        'Zoology (Human Physiology & Genetics)',
        'Physics (Wave Optics & Medical Physics)',
        'Integrated NEET-UG High-Yield MCQ Drills',
      ],
      careers: 'NEET-UG (MBBS/BDS), Pharmacy, Biotechnology, Genetics',
      seats: '120 Seats',
      image: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'ma',
      code: 'MA / CEC',
      name: 'Commerce, Economics & Arts',
      badge: 'CA & UPSC Track',
      badgeColor: 'bg-amber-50 text-[#B45309] border-amber-200',
      description:
        'Tailored for tomorrow’s chartered accountants, corporate attorneys, and civil administrators. Emphasizes micro & macroeconomics, corporate financial accountancy, political systems, and constitutional law.',
      subjects: [
        'Advanced Financial Accounting & Recordkeeping',
        'Micro & Macroeconomics and Public Finance',
        'Civics, Constitutional Law & Governance',
        'CA Foundation & CLAT Legal Aptitude Clinics',
      ],
      careers: 'CA Foundation, CLAT (Corporate Law), Civil Services, Finance',
      seats: '60 Seats',
      image: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80',
    },
  ];

  // Facilities Data
  const facilitiesData = [
    {
      id: 'library',
      category: 'library',
      title: 'Dr. Sarvepalli Radhakrishnan Central Library',
      description:
        'Housing 45,000+ textbook titles, IEEE and JSTOR subscriptions, 250-seat quiet study carrels, and digital catalog terminals.',
      specs: '45,000+ Titles • 250 Seating Capacity',
      image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'chemistry',
      category: 'labs',
      title: 'Advanced Analytical Chemistry Laboratory',
      description:
        'Equipped with exhaust fume hoods, digital balances, colorimeters, and individual student reagent workstations.',
      specs: '40 Individual Workbenches • Fume Hoods',
      image: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'physics',
      category: 'labs',
      title: 'Optics & Mechanics Physics Laboratory',
      description:
        'Optical alignment benches, spectrometers, laser diffraction sensors, and digital cathode-ray oscilloscopes.',
      specs: 'Precision Lasers • Spectrometer Benches',
      image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'computer',
      category: 'tech',
      title: 'Computer Science & AI Development Center',
      description:
        '120 high-performance workstations connected via 1 Gbps fiber line for algorithmic problem solving and digital examinations.',
      specs: '120 Workstations • 1 Gbps Fiber Internet',
      image: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'auditorium',
      category: 'campus',
      title: '500-Seat Air-Conditioned Memorial Auditorium',
      description:
        'Acoustically treated auditorium with 4K laser projection for annual convocation, science symposiums, and cultural fests.',
      specs: '500 Reclining Seats • 4K Projection',
      image: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&auto=format&fit=crop&q=80',
    },
    {
      id: 'sports',
      category: 'campus',
      title: 'Multi-Sport Athletics Complex',
      description:
        'All-weather running track, FIBA regulation basketball court, volleyball ground, and indoor badminton courts.',
      specs: 'Running Track • 4 Indoor Badminton Courts',
      image: 'https://images.unsplash.com/photo-1526676037777-05a232554f77?w=800&auto=format&fit=crop&q=80',
    },
  ];

  const filteredFacilities =
    facilitiesFilter === 'all'
      ? facilitiesData
      : facilitiesData.filter((item) => item.category === facilitiesFilter);

  return (
    <div className="bg-white text-[#171717] min-h-screen">
      {/* =========================================================================
          SECTION 01: HERO SECTION — PURE WHITE SPLIT LAYOUT
          ========================================================================= */}
      <section className="bg-white pt-12 pb-16 lg:pt-16 lg:pb-24 border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Typography & CTAs */}
            <div className="lg:col-span-7 space-y-6">
              {/* Institutional Badge */}
              <div className="inline-flex items-center gap-2 bg-[#F7F8FA] border border-[#E8EAED] px-3.5 py-1.5 rounded-full text-xs font-medium text-[#626A73]">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                <span>{(settings?.tagline || 'EXCELLENCE IN EDUCATION').toUpperCase()} • ESTD. {settings?.estd_year || '1998'}</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#171717] leading-[1.12]">
                {settings?.hero_title || 'Building Knowledge. Shaping Futures.'}
              </h1>

              {/* Supporting Paragraph */}
              <p className="text-base sm:text-lg text-[#626A73] max-w-xl leading-relaxed">
                {settings?.hero_subtitle ||
                  'A modern learning environment where intermediate students grow, excel in board examinations, and prepare for premier university entrance across engineering, medicine, and commerce.'}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to="/admissions">
                  <Button
                    size="lg"
                    className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-sm px-6 py-3 rounded-lg shadow-xs transition-all flex items-center gap-2"
                  >
                    <span>Explore Admissions 2026–27</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    document.getElementById('about')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  <Button
                    size="lg"
                    variant="secondary"
                    className="bg-white hover:bg-[#F7F8FA] text-[#171717] border border-[#E8EAED] font-medium text-sm px-5 py-3 rounded-lg"
                  >
                    <span>Discover Our Campus</span>
                  </Button>
                </button>
              </div>

              {/* Key Value Points */}
              <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-[#626A73]">
                <span className="flex items-center gap-1.5 font-medium text-[#171717]">
                  <Check className="w-4 h-4 text-[#2563EB]" />
                  99.4% Board Pass Rate
                </span>
                <span className="flex items-center gap-1.5 font-medium text-[#171717]">
                  <Check className="w-4 h-4 text-[#2563EB]" />
                  100% Practical Labs
                </span>
                <span className="flex items-center gap-1.5 font-medium text-[#171717]">
                  <Check className="w-4 h-4 text-[#2563EB]" />
                  1:20 Faculty Mentorship
                </span>
              </div>
            </div>

            {/* Right Column: Campus Photograph */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-2xl overflow-hidden border border-[#E8EAED] shadow-sm bg-[#F7F8FA]">
                <img
                  src={settings?.hero_image_url || 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&auto=format&fit=crop&q=80'}
                  alt={`${settings?.college_name || 'Apex College'} Campus Building and Lawns`}
                  className="w-full h-[420px] sm:h-[460px] object-cover"
                />
              </div>

              {/* Floating Minimal Info Card */}
              <div className="absolute -bottom-5 -left-5 bg-white p-4 rounded-xl border border-[#E8EAED] shadow-md hidden sm:block max-w-[240px]">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#171717]">BIE Recognized</div>
                    <div className="text-[11px] text-[#626A73]">Board Code: 24018</div>
                  </div>
                </div>
                <div className="mt-2 text-[11px] text-[#626A73] border-t border-[#E8EAED] pt-2">
                  Admissions Open for MPC, BiPC, and MA streams.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02: HERO STATISTICS — MINIMAL CLEAN DESIGN
          ========================================================================= */}
      <section className="bg-white py-10 border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="md:border-r border-[#E8EAED] md:pr-4">
              <div className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight">99.4%</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">Board Public Exam Pass Rate</div>
            </div>
            <div className="md:border-r border-[#E8EAED] md:pr-4">
              <div className="text-3xl sm:text-4xl font-bold text-[#2563EB] tracking-tight">28+</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">Years of Academic Legacy</div>
            </div>
            <div className="md:border-r border-[#E8EAED] md:pr-4">
              <div className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight">45,000+</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">Central Library Resources</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-bold text-[#2563EB] tracking-tight">1 : 20</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">Faculty to Student Ratio</div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02B: LIVE OFFICIAL NOTICES & CIRCULARS (DATABASE BACKED)
          ========================================================================= */}
      <section className="bg-white py-8 border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-[#FAFAFA] p-5 sm:p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-slate-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-600" />
                </span>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  Official Circulars & Board Notifications
                </h3>
                <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
                  Live Dispatch
                </span>
              </div>
              <span className="text-2xs text-slate-500 font-mono">
                Academic Session 2026–2027
              </span>
            </div>

            {/* Notices List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(liveBundle.notices?.length > 0 ? liveBundle.notices : [
                {
                  id: 'seed-not-1',
                  title: 'Submission of Examination Application Forms for Annual Board Exams 2027',
                  notice_number: 'NOT/EXAM/2026/042',
                  summary: 'All Intermediate 1st and 2nd year students are directed to submit their board examination fee receipts and verified nominal rolls by May 30, 2026.',
                  notice_is_urgent: true,
                  notice_category: 'Examination',
                  created_at: new Date().toISOString(),
                },
                {
                  id: 'seed-not-2',
                  title: 'Merit Scholarship Schemes for MPC & BiPC High Achievers 2026–27',
                  notice_number: 'NOT/ADM/2026/015',
                  summary: 'Institutional 100% and 50% tuition fee waiver scholarships announced for students scoring above 98% in SSC / 10th standard examinations.',
                  notice_is_urgent: false,
                  notice_category: 'Academic',
                  created_at: new Date().toISOString(),
                }
              ]).map((notice) => (
                <div
                  key={notice.id}
                  onClick={() => setSelectedPublication(notice)}
                  className="cursor-pointer p-4 rounded-xl border border-slate-200/90 bg-white hover:border-blue-500/50 hover:shadow-xs transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-3xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {notice.notice_number || 'CIRCULAR'}
                      </span>
                      {notice.notice_is_urgent && (
                        <span className="text-3xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Urgent
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-xs text-slate-900 leading-snug hover:text-blue-600 transition-colors">
                      {notice.title}
                    </h4>
                    <p className="text-2xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                      {notice.summary}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-3xs text-slate-400">
                    <span className="font-medium text-blue-600">Click to read full circular →</span>
                    <span>{new Date(notice.publish_at || notice.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: ABOUT OUR INSTITUTION — EDITORIAL WHITE UI
          ========================================================================= */}
      <section id="about" className="scroll-mt-20 py-20 lg:py-24 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Image */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#E8EAED] bg-[#F7F8FA]">
                <img
                  src="https://images.unsplash.com/photo-1562774053-701939374585?w=900&auto=format&fit=crop&q=80"
                  alt="Collegiate Architecture"
                  className="w-full h-[400px] sm:h-[450px] object-cover"
                />
              </div>
            </div>

            {/* Right Editorial Text */}
            <div className="lg:col-span-7 space-y-6">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                About Our Institution
              </span>

              <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight leading-tight">
                Education That Builds Confidence, Knowledge and Character.
              </h2>

              <p className="text-sm sm:text-base text-[#626A73] leading-relaxed">
                Founded in 1998, Apex Intermediate & Degree College is dedicated to providing two transformative collegiate years.
                We believe genuine academic mastery is nurtured through conceptual clarity, disciplined inquiry, and constant
                encouragement.
              </p>

              <p className="text-sm sm:text-base text-[#626A73] leading-relaxed">
                Our 12-acre campus houses dedicated laboratories, a central research library, and technologically enabled classrooms.
                With small batch sizes and dedicated faculty mentorship, we guide students to board excellence and entry into premier
                institutions including IITs, medical colleges, and national law schools.
              </p>

              {/* 3 Value Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                  <h4 className="text-xs font-bold text-[#171717] uppercase tracking-wide">Academic Rigor</h4>
                  <p className="text-[11px] text-[#626A73] mt-1">
                    Structured syllabus mastery with weekly diagnostic tests.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                  <h4 className="text-xs font-bold text-[#171717] uppercase tracking-wide">1:20 Mentorship</h4>
                  <p className="text-[11px] text-[#626A73] mt-1">
                    Personal advisor tracking weekly progress and wellbeing.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                  <h4 className="text-xs font-bold text-[#171717] uppercase tracking-wide">Proven Results</h4>
                  <p className="text-[11px] text-[#626A73] mt-1">
                    Consistent top state rankers and national exam qualifiers.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/admissions"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <span>Learn More About Our Admissions & Legacy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 04: ACADEMIC PROGRAMS — WHITE CARD DESIGN
          ========================================================================= */}
      <section id="programs" className="scroll-mt-20 py-20 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Our Academic Programs
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight mt-2">
              Find the Path That Fits Your Future.
            </h2>
            <p className="text-sm text-[#626A73] mt-2">
              2-Year Board-accredited Intermediate streams with integrated practical laboratory work and entrance preparation.
            </p>
          </div>

          {/* Dynamic + Default Academic Stream Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(liveBundle.branches?.length > 0
              ? liveBundle.branches.map((br) => {
                  const preset = academicPrograms.find(
                    (p) => p.code.toLowerCase().includes(String(br.code || '').toLowerCase()) || String(br.code || '').toLowerCase() === p.id
                  );
                  return {
                    id: br.id,
                    code: br.code,
                    name: br.name,
                    badge: preset?.badge || 'Recognized Stream',
                    badgeColor: preset?.badgeColor || 'bg-blue-50 text-[#2563EB] border-blue-200',
                    description: br.description || preset?.description || 'Board-accredited academic stream with structured laboratory and coaching integration.',
                    subjects: preset?.subjects || ['Core Stream Theory Modules', 'Practical Laboratory Sessions', 'Weekly Evaluation Tests', 'Personal Faculty Mentorship'],
                    seats: br.seat_capacity ? `${br.seat_capacity} Seats` : preset?.seats || '120 Seats',
                    image: preset?.image || 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800&auto=format&fit=crop&q=80',
                  };
                })
              : academicPrograms
            ).map((program) => (
              <div
                key={program.id}
                className="group rounded-2xl bg-white border border-[#E8EAED] overflow-hidden shadow-xs hover:border-[#2563EB]/40 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 overflow-hidden bg-neutral-100">
                    <img
                      src={program.image}
                      alt={program.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3">
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${program.badgeColor} bg-white/95 backdrop-blur-xs`}>
                        {program.badge}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div>
                      <span className="text-xs font-mono font-bold text-[#2563EB] block">{program.code} Stream</span>
                      <h3 className="text-lg font-bold text-[#171717] mt-1">{program.name}</h3>
                      <p className="text-xs text-[#626A73] mt-2 leading-relaxed">{program.description}</p>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[#E8EAED]">
                      <span className="text-[11px] font-semibold text-[#171717] uppercase tracking-wider block">
                        Core Subjects:
                      </span>
                      {program.subjects.map((sub, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs text-[#626A73]">
                          <Check className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                          <span>{sub}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-6 pt-0 border-t border-[#E8EAED] mt-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#626A73]">{program.seats}</span>
                  <Link
                    to="/admissions"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] group-hover:underline"
                  >
                    <span>Apply for {program.code}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 05: WHY CHOOSE US — LIGHT GRAY SECTION (#F7F8FA)
          ========================================================================= */}
      <section id="why-choose" className="scroll-mt-20 py-20 lg:py-24 bg-[#F7F8FA] border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Pillar */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-28">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Why Choose Us
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight leading-tight">
                Designed for Students Who Value Genuine Understanding.
              </h2>
              <p className="text-sm text-[#626A73] leading-relaxed">
                We provide the disciplined academic environment, laboratory infrastructure, and personalized mentorship
                needed to succeed in board examinations and competitive entrance tests.
              </p>
              <div className="pt-2">
                <Link to="/admissions">
                  <Button
                    size="md"
                    className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white text-xs font-medium px-5 py-2.5 rounded-lg"
                  >
                    Schedule an Admissions Interview
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right 4 Clean Feature Blocks */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-3">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#171717]">Experienced Faculty</h3>
                <p className="text-xs text-[#626A73] mt-1.5 leading-relaxed">
                  Average 14+ years of dedicated teaching experience. Lecturers who serve as board evaluation consultants.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-3">
                  <FlaskConical className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#171717]">Practical Laboratories</h3>
                <p className="text-xs text-[#626A73] mt-1.5 leading-relaxed">
                  Dedicated Physics, Chemistry, and Biology research laboratories where every student performs individual experiments.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-3">
                  <Target className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#171717]">Integrated Exam Prep</h3>
                <p className="text-xs text-[#626A73] mt-1.5 leading-relaxed">
                  In-house coaching for IIT-JEE, NEET-UG, and CA Foundation integrated into regular college hours.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center mb-3">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#171717]">Personal Mentorship</h3>
                <p className="text-xs text-[#626A73] mt-1.5 leading-relaxed">
                  1:20 teacher-to-student ratio with continuous progress reviews and regular parent communication.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: CAMPUS FACILITIES — EDITORIAL IMAGE GRID
          ========================================================================= */}
      <section id="facilities" className="scroll-mt-20 py-20 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Campus Facilities
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight mt-2">
                Modern Spaces Designed for Discovery & Focus.
              </h2>
              <p className="text-sm text-[#626A73] mt-1.5 max-w-xl">
                12-acre integrated educational campus equipped with modern laboratories, central research library, and athletics arenas.
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2 text-xs">
              {['all', 'labs', 'library', 'tech', 'campus'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFacilitiesFilter(tab)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize transition-all ${
                    facilitiesFilter === tab
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F7F8FA] text-[#626A73] hover:text-[#171717] border border-[#E8EAED]'
                  }`}
                >
                  {tab === 'all' ? 'All Spaces' : tab === 'labs' ? 'Laboratories' : tab}
                </button>
              ))}
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFacilities.map((facility) => (
              <div
                key={facility.id}
                className="group rounded-xl border border-[#E8EAED] bg-white overflow-hidden shadow-xs hover:border-[#2563EB]/40 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 overflow-hidden bg-neutral-100">
                    <img
                      src={facility.image}
                      alt={facility.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <h3 className="text-sm font-bold text-[#171717] group-hover:text-[#2563EB] transition-colors">
                      {facility.title}
                    </h3>
                    <p className="text-xs text-[#626A73] leading-relaxed">
                      {facility.description}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0 border-t border-[#E8EAED] mt-3 text-[11px] font-medium text-[#2563EB]">
                  {facility.specs}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 07: STUDENT LIFE — CLEAN PHOTO-BASED SECTION
          ========================================================================= */}
      <section className="py-20 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Student Life & Community
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight mt-2">
              A Vibrant Campus Beyond the Classroom.
            </h2>
            <p className="text-sm text-[#626A73] mt-2">
              Developing character, leadership, collaboration, and sportsmanship through student-led clubs, cultural fests, and competitions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            {/* Featured Photo Card */}
            <div className="md:col-span-7 rounded-2xl overflow-hidden border border-[#E8EAED] bg-white shadow-xs flex flex-col justify-between">
              <div className="relative h-64 sm:h-72 overflow-hidden bg-neutral-100">
                <img
                  src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=80"
                  alt="Apex College Students Community"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2.5 py-0.5 rounded-full inline-block">
                  Campus Life & Culture
                </span>
                <h4 className="text-lg font-bold text-[#171717]">Tarang Annual Cultural Fest & Science Expo</h4>
                <p className="text-xs text-[#626A73] leading-relaxed">
                  Over 1,200 scholars participate in innovative robotics demonstrations, science seminars, debates, and musical performances.
                </p>
              </div>
            </div>

            {/* Right Feature Blocks */}
            <div className="md:col-span-5 flex flex-col justify-between gap-4">
              <div className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                <h4 className="text-xs font-bold text-[#171717]">Inter-Collegiate Athletics League</h4>
                <p className="text-xs text-[#626A73] mt-1">
                  Active participation in track events, basketball, volleyball, and state-level chess championships.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                <h4 className="text-xs font-bold text-[#171717]">Ramanujan Science Club</h4>
                <p className="text-xs text-[#626A73] mt-1">
                  Weekly problem-solving seminars, Olympiad workshops, and monthly science exhibitions.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#F7F8FA] border border-[#E8EAED]">
                <h4 className="text-xs font-bold text-[#171717]">Community Outreach & NSS</h4>
                <p className="text-xs text-[#626A73] mt-1">
                  Student volunteer drives, tree plantations, blood donation camps, and rural literacy initiatives.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 07B: PUBLISHED CAMPUS MEDIA GALLERY (DYNAMIC MEDIA LIBRARY)
          ========================================================================= */}
      {liveBundle.gallery?.length > 0 && (
        <section className="py-16 bg-[#F7F8FA] border-b border-[#E8EAED]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Campus Visual Gallery
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#171717] tracking-tight mt-1">
                  Life at {settings?.short_name || 'Apex College'}
                </h2>
              </div>
              <span className="text-xs text-[#626A73]">{liveBundle.gallery.length} Published Media Assets</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {liveBundle.gallery.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl overflow-hidden border border-[#E8EAED] bg-white shadow-xs group"
                >
                  <div className="h-44 overflow-hidden bg-slate-100">
                    {item.media_type === 'video' ? (
                      <video src={item.media_url} controls className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={item.media_url}
                        alt={item.alt_text || item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                  </div>
                  <div className="p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      {item.category || 'Campus'}
                    </span>
                    <h4 className="text-xs font-bold text-[#171717] mt-0.5 truncate">{item.title}</h4>
                    {item.caption && <p className="text-[11px] text-[#626A73] mt-0.5 line-clamp-1">{item.caption}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          SECTION 08: LIVE COLLEGE PUBLICATIONS & DISPATCHES (DYNAMIC DATABASE BACKED)
          ========================================================================= */}
      <section id="news" className="scroll-mt-20 py-20 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Campus Dispatch & Media Desk
              </span>
              <h2 className="text-3xl font-bold text-[#171717] tracking-tight mt-1.5">
                Official News, Timetables & Examinations
              </h2>
              <p className="text-xs text-[#626A73] mt-1">
                Real-time collegiate updates published directly by the Principal & Chairman Administration.
              </p>
            </div>

            {/* Media Tabs */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-[#F7F8FA] border border-[#E8EAED] rounded-xl text-xs font-semibold">
              {[
                { id: 'news', label: 'Campus News', count: liveBundle.news?.length || 2 },
                { id: 'timetables', label: 'Class Timetables', count: liveBundle.timetables?.length || 1 },
                { id: 'exams', label: 'Examinations', count: liveBundle.exams?.length || 1 },
                { id: 'holidays', label: 'Holiday Recesses', count: liveBundle.holidays?.length || 1 },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveMediaTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    activeMediaTab === tab.id
                      ? 'bg-white text-[#2563EB] shadow-2xs font-bold border border-slate-200/80'
                      : 'text-[#626A73] hover:text-[#171717]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-3xs px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500">{tab.count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* TAB CONTENT: CAMPUS NEWS */}
          {activeMediaTab === 'news' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Featured News Article */}
              <div
                onClick={() => setSelectedPublication(liveBundle.news?.[0] || {
                  title: 'State-of-the-Art AI & Data Analytics Science Wing Inaugurated',
                  summary: 'Apex College unveils 150-workstation advanced robotics and physics simulation lab to empower junior collegiate researchers in modern computing.',
                  featured_image_url: 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
                  publish_at: new Date().toISOString(),
                  read_time: '4 min read',
                  news_category: 'Infrastructure',
                })}
                className="cursor-pointer lg:col-span-7 rounded-2xl border border-[#E8EAED] bg-white overflow-hidden shadow-xs hover:border-[#2563EB]/40 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="relative h-60 sm:h-72 overflow-hidden bg-neutral-100">
                    <img
                      src={liveBundle.news?.[0]?.featured_image_url || 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80'}
                      alt="Featured News"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 flex gap-2">
                      <span className="text-2xs font-bold px-2.5 py-1 rounded-full bg-[#2563EB] text-white">
                        {liveBundle.news?.[0]?.news_category || 'Featured Story'}
                      </span>
                      <span className="text-2xs font-semibold px-2 py-1 rounded-full bg-white/90 text-slate-700 backdrop-blur-xs">
                        {liveBundle.news?.[0]?.read_time || '4 min read'}
                      </span>
                    </div>
                  </div>
                  <div className="p-6 space-y-2">
                    <h3 className="text-lg font-bold text-[#171717] group-hover:text-[#2563EB] transition-colors leading-snug">
                      {liveBundle.news?.[0]?.title || 'State-of-the-Art AI & Data Analytics Science Wing Inaugurated'}
                    </h3>
                    <p className="text-xs text-[#626A73] leading-relaxed">
                      {liveBundle.news?.[0]?.summary || 'Apex College unveils 150-workstation advanced robotics and physics simulation lab to empower junior collegiate researchers.'}
                    </p>
                  </div>
                </div>
                <div className="p-6 pt-0 border-t border-slate-100 flex items-center justify-between text-2xs text-slate-400">
                  <span className="font-semibold text-blue-600">Read Complete Article →</span>
                  <span>{new Date(liveBundle.news?.[0]?.publish_at || new Date()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>

              {/* Smaller News Items List */}
              <div className="lg:col-span-5 space-y-3.5 flex flex-col justify-between">
                {(liveBundle.news?.slice(1, 4) || []).length > 0 ? (
                  liveBundle.news.slice(1, 4).map((art) => (
                    <div
                      key={art.id}
                      onClick={() => setSelectedPublication(art)}
                      className="cursor-pointer p-4 rounded-xl border border-[#E8EAED] bg-white hover:border-blue-400/60 shadow-2xs hover:shadow-xs transition-all"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-3xs font-bold uppercase text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                          {art.news_category || 'Academics'}
                        </span>
                        <span className="text-3xs text-slate-400">{art.read_time || '3 min read'}</span>
                      </div>
                      <h4 className="text-xs font-bold text-[#171717] leading-snug hover:text-blue-600 transition-colors">
                        {art.title}
                      </h4>
                      <p className="text-2xs text-[#626A73] mt-1 line-clamp-2">{art.summary}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <div
                      onClick={() => setSelectedPublication({
                        title: 'Apex College Students Sweep Top 10 Ranks in Regional Mathematics Olympiad',
                        summary: 'Our senior intermediate mathematicians secured first, second, and fourth positions at the Inter-State Mathematics Invitational.',
                        publish_at: new Date().toISOString(),
                        news_category: 'Academics',
                      })}
                      className="cursor-pointer p-4 rounded-xl border border-[#E8EAED] bg-white hover:border-blue-400/60 shadow-2xs transition-all"
                    >
                      <span className="text-3xs font-bold uppercase text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">Academics</span>
                      <h4 className="text-xs font-bold text-[#171717] mt-1.5 leading-snug">
                        Apex College Students Sweep Top 10 Ranks in Regional Mathematics Olympiad
                      </h4>
                      <p className="text-2xs text-[#626A73] mt-1 line-clamp-2">
                        Senior intermediate mathematicians secured top honors with near-perfect composite scores.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-[#E8EAED] bg-white shadow-2xs">
                      <span className="text-3xs font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Admissions</span>
                      <h4 className="text-xs font-bold text-[#171717] mt-1.5 leading-snug">
                        Merit Scholarship Entrance Test (MSQE 2026) Registration Window Live
                      </h4>
                      <p className="text-2xs text-[#626A73] mt-1 line-clamp-2">
                        Class 10 students can register online for up to 100% tuition concession across MPC and BiPC.
                      </p>
                    </div>
                  </>
                )}

                <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-[#E8EAED] flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Official Editorial Board</span>
                  <Link to="/announcements" className="text-blue-600 font-semibold hover:underline">
                    Archive & Gazettes →
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: TIMETABLES */}
          {activeMediaTab === 'timetables' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(liveBundle.timetables?.length > 0 ? liveBundle.timetables : [
                {
                  id: 'tt-1',
                  title: 'Master Timetable Revision: Term 1 Academic Year 2026–27',
                  summary: 'Updated daily timetable schedule for 1st & 2nd Year MPC, BiPC, and MA streams including laboratory session rotations.',
                  priority: 6,
                }
              ]).map((tt) => (
                <div key={tt.id} className="p-5 rounded-xl border border-[#E8EAED] bg-white shadow-2xs flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-3xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 uppercase">
                      Class Schedule
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{tt.title}</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{tt.summary}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-2xs text-slate-400">Streams: MPC • BiPC • MA</span>
                    <Link to="/timetables" className="text-xs font-semibold text-blue-600 hover:underline">
                      View Schedule →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB CONTENT: EXAMS */}
          {activeMediaTab === 'exams' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(liveBundle.exams?.length > 0 ? liveBundle.exams : [
                {
                  id: 'exam-1',
                  title: 'Pre-Final Theory & Practical Examination Time-Table Release',
                  summary: 'Detailed schedule of pre-final assessments commencing July 15, 2026. Hall tickets available for download through student login.',
                }
              ]).map((ex) => (
                <div key={ex.id} className="p-5 rounded-xl border border-[#E8EAED] bg-white shadow-2xs flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-3xs font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 uppercase">
                      Board Evaluation
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{ex.title}</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ex.summary}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-2xs text-emerald-600 font-semibold">Hall Tickets Active</span>
                    <Link to="/portal/student" className="text-xs font-semibold text-blue-600 hover:underline">
                      Student Login →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB CONTENT: HOLIDAYS */}
          {activeMediaTab === 'holidays' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(liveBundle.holidays?.length > 0 ? liveBundle.holidays : [
                {
                  id: 'hol-1',
                  holiday_name: 'Independence Day & National Celebration',
                  start_date: '2026-08-15',
                  end_date: '2026-08-15',
                  total_days: 1,
                  holiday_type: 'National Holiday',
                  summary: 'College will observe holiday on August 15, 2026. Flag hoisting ceremony commences at 8:00 AM on the main campus.',
                }
              ]).map((h) => (
                <div key={h.id} className="p-5 rounded-xl border border-[#E8EAED] bg-white shadow-2xs flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-3xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 uppercase">
                      {h.holiday_type || 'Institutional Holiday'}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{h.holiday_name || h.title}</h4>
                    <p className="text-xs text-slate-500 mt-1">{h.summary || h.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-2xs text-slate-500 font-semibold">
                    <span>{h.start_date || 'August 15, 2026'}</span>
                    <span className="text-emerald-700">{h.total_days || 1} Day Recess</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 09: ACHIEVEMENTS & STUDENT HALL OF FAME (DATABASE BACKED)
          ========================================================================= */}
      <section className="py-20 bg-[#F7F8FA] border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Proven Track Record & Excellence
            </span>
            <h2 className="text-3xl font-bold text-[#171717] tracking-tight mt-1.5">
              Milestones of Collegiate Distinction
            </h2>
            <p className="text-xs text-[#626A73] mt-1.5">
              Celebrating our high achievers across IIT-JEE, NEET-UG, and Board Examination Toppers.
            </p>
          </div>

          {/* Student Hall of Fame & Toppers Cards */}
          {settings?.show_toppers_on_homepage !== false && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
              {(liveBundle.toppers?.length > 0
                ? liveBundle.toppers.map((t) => ({
                    id: `top-${t.id}`,
                    recipient_name: t.student_name,
                    achievement_title: `${t.exam_name || 'Board Exam'} • ${t.branch_name || 'Merit'}`,
                    rank_or_score: t.rank_title || `${t.marks_obtained || ''}${t.percentage ? ` (${t.percentage}%)` : ''}`,
                    achieve_category: t.academic_year_label || 'Official Topper',
                    photo_url: t.photo_url,
                  }))
                : liveBundle.achievements?.length > 0
                ? liveBundle.achievements
                : [
                    {
                      id: 'ach-1',
                      recipient_name: 'K. Harshitha',
                      achievement_title: 'All India Rank 14 in JEE Advanced',
                      rank_or_score: 'AIR 14 (342/360 Marks)',
                      achieve_category: 'IIT-JEE Excellence',
                      photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
                    },
                    {
                      id: 'ach-2',
                      recipient_name: 'R. Varun Kumar',
                      achievement_title: 'State 1st Rank in NEET-UG',
                      rank_or_score: '715 / 720 Score',
                      achieve_category: 'NEET-UG Excellence',
                      photo_url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80',
                    },
                    {
                      id: 'ach-3',
                      recipient_name: 'P. Sai Teja',
                      achievement_title: 'State 3rd Rank in BIE Board Exams',
                      rank_or_score: '992 / 1000 Marks',
                      achieve_category: 'MPC Stream Topper',
                      photo_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
                    },
                    {
                      id: 'ach-4',
                      recipient_name: 'M. Divya Sree',
                      achievement_title: 'AIR 42 in CA Foundation',
                      rank_or_score: '356 / 400 Marks',
                      achieve_category: 'Commerce Stream',
                      photo_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&auto=format&fit=crop&q=80',
                    },
                  ]
              ).map((ach) => (
              <div key={ach.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:shadow-xs transition-shadow text-center">
                <div className="w-20 h-20 mx-auto rounded-full overflow-hidden border-2 border-blue-500 mb-3 bg-slate-100">
                  <img
                    src={ach.photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80'}
                    alt={ach.recipient_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-3xs font-bold text-blue-600 uppercase tracking-wider bg-blue-50 px-2 py-0.5 rounded-full inline-block">
                  {ach.achieve_category || 'State Topper'}
                </span>
                <h4 className="font-bold text-sm text-slate-900 mt-2">{ach.recipient_name}</h4>
                <p className="text-2xs text-slate-500 font-medium">{ach.achievement_title}</p>
                <div className="mt-3 p-1.5 rounded-lg bg-slate-50 text-xs font-bold text-emerald-600">
                  {ach.rank_or_score || 'Outstanding Rank'}
                </div>
              </div>
            ))}
            </div>
          )}

          {/* Statistical Highlights Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
              <div className="text-3xl font-bold text-[#171717]">99.4%</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">Board Pass Rate</div>
              <div className="text-[11px] text-[#626A73]">8 consecutive years</div>
            </div>

            <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
              <div className="text-3xl font-bold text-[#2563EB]">180+</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">IIT-JEE Selections</div>
              <div className="text-[11px] text-[#626A73]">Direct entry into IITs & NITs</div>
            </div>

            <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
              <div className="text-3xl font-bold text-[#171717]">145+</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">NEET MBBS Placements</div>
              <div className="text-[11px] text-[#626A73]">Government medical seats</div>
            </div>

            <div className="p-6 rounded-xl bg-white border border-[#E8EAED] shadow-xs">
              <div className="text-3xl font-bold text-[#0F766E]">ISO</div>
              <div className="text-xs text-[#626A73] font-medium mt-1">9001:2015 Certified</div>
              <div className="text-[11px] text-[#626A73]">Academic quality standards</div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: ADMISSIONS CALL TO ACTION — PURE WHITE DESIGN
          ========================================================================= */}
      <section id="admissions-cta" className="scroll-mt-20 py-20 bg-white border-b border-[#E8EAED]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-12 rounded-2xl border border-[#E8EAED] bg-[#F7F8FA]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Admissions 2026–2027
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight">
                  Your Future Starts With the Right Choice.
                </h2>
                <p className="text-sm text-[#626A73] max-w-xl leading-relaxed">
                  Admissions are open for 1st Year Intermediate across MPC, BiPC, and MA / CEC streams. Merit-based
                  scholarships available for eligible Class 10 graduates.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link to="/admissions">
                    <Button
                      size="lg"
                      className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs px-6 py-3 rounded-lg shadow-xs"
                    >
                      Apply for Admission 2026–27
                    </Button>
                  </Link>

                  <a
                    href="#contact"
                    className="px-5 py-3 rounded-lg border border-[#E8EAED] bg-white hover:bg-[#F7F8FA] text-[#171717] text-xs font-medium transition-colors"
                  >
                    Schedule Campus Visit
                  </a>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white p-6 rounded-xl border border-[#E8EAED] space-y-3">
                <div className="text-xs font-bold text-[#171717]">Admissions Helpline</div>
                <div className="text-sm font-bold text-[#2563EB]">+91 (040) 2345-6789</div>
                <div className="text-xs text-[#626A73]">admissions@apexcollege.edu.in</div>
                <div className="text-[11px] text-[#626A73] border-t border-[#E8EAED] pt-2">
                  Office Hours: Mon – Sat, 8:30 AM – 5:30 PM IST
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 11: CONTACT & CAMPUS VISIT — WHITE & LIGHT GRAY
          ========================================================================= */}
      <section id="contact" className="scroll-mt-20 py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Connect With Us
            </span>
            <h2 className="text-3xl font-bold text-[#171717] tracking-tight mt-1.5">
              Visit Our Campus
            </h2>
            <p className="text-sm text-[#626A73] mt-1.5">
              Experience our laboratories, browse the central library, and meet our academic counselors.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Contact Details */}
            <div className="lg:col-span-5 p-6 rounded-xl border border-[#E8EAED] bg-[#F7F8FA] space-y-5">
              <h3 className="text-base font-bold text-[#171717]">Campus Office</h3>

              <div className="space-y-3 text-xs text-[#626A73]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>
                    {settings?.college_name || 'Apex Intermediate & Degree College'}, {settings?.address || 'Educational Enclave, Road No. 12, Banjara Hills, Hyderabad, Telangana — 500034'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>{settings?.phone || '+91 (040) 2345-6789 / 6790'}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>{settings?.email || 'admissions@apexcollege.edu.in'}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>Monday – Saturday: 8:30 AM – 5:30 PM IST</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E8EAED]">
                <a
                  href="https://maps.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  <span>Open in Google Maps for Driving Directions</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Visit Booking Form */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-[#E8EAED] bg-white shadow-xs">
              <h3 className="text-base font-bold text-[#171717]">Schedule a Campus Tour</h3>
              <p className="text-xs text-[#626A73] mt-1 mb-6">
                Our admissions coordinator will contact you to confirm your visit time slot.
              </p>

              {visitSubmitted ? (
                <div className="p-5 rounded-lg bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h4 className="text-sm font-bold text-emerald-900">Tour Request Received</h4>
                  <p className="text-xs text-emerald-700">
                    Reference Code: <span className="font-mono font-bold">{visitSubmitted}</span>. Our admissions coordinator will contact you shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleVisitSubmit} className="space-y-4">
                  {visitError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{visitError}</div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-[#171717] block mb-1">
                        Student / Parent Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Your full name"
                        value={visitForm.name}
                        onChange={(e) => setVisitForm({ ...visitForm, name: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] text-xs text-[#171717]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-[#171717] block mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={visitForm.phone}
                        onChange={(e) => setVisitForm({ ...visitForm, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] text-xs text-[#171717]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-[#171717] block mb-1">
                        Interested Stream
                      </label>
                      <select
                        value={visitForm.stream}
                        onChange={(e) => setVisitForm({ ...visitForm, stream: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] text-xs text-[#171717] bg-white"
                      >
                        <option>MPC (Mathematics, Physics, Chemistry)</option>
                        <option>BiPC (Biology, Physics, Chemistry)</option>
                        <option>MA / CEC (Commerce & Economics)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-[#171717] block mb-1">
                        Preferred Date
                      </label>
                      <input
                        type="date"
                        value={visitForm.visitDate}
                        onChange={(e) => setVisitForm({ ...visitForm, visitDate: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8EAED] focus:ring-2 focus:ring-[#2563EB] text-xs text-[#171717] bg-white"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      type="submit"
                      size="md"
                      className="bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-xs px-6 py-2.5 rounded-lg"
                    >
                      Confirm Tour Request
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          LIVE PUBLICATION & CIRCULAR READER MODAL
          ========================================================================= */}
      {selectedPublication && (
        <div className="fixed inset-0 z-[1600] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 uppercase">
                  {selectedPublication.content_type || 'Circular'}
                </span>
                <span className="text-2xs text-slate-400">
                  Published: {new Date(selectedPublication.publish_at || selectedPublication.created_at || new Date()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <button
                onClick={() => setSelectedPublication(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900 leading-snug">
                {selectedPublication.title}
              </h2>

              {selectedPublication.featured_image_url && (
                <div className="rounded-xl overflow-hidden border border-slate-200 max-h-72">
                  <img
                    src={selectedPublication.featured_image_url}
                    alt={selectedPublication.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700 leading-relaxed font-medium">
                {selectedPublication.summary}
              </div>

              {selectedPublication.content_body && (
                <div className="text-xs text-slate-600 leading-relaxed space-y-2 whitespace-pre-line pt-2">
                  {selectedPublication.content_body}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-2xs text-slate-400">
                <span>Issued by: {selectedPublication.author_name || 'Office of Principal & Chairman'}</span>
                <button
                  onClick={() => setSelectedPublication(null)}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  Close Document
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
