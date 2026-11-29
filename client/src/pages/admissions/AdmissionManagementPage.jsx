/**
 * Complete Online Admission, Application, Enrollment & Student Onboarding Portal
 * Module 06: Campaigns, Multi-Step Applications, Verification, Offers & Idempotent Enrollment
 */

import React, { useState, useMemo } from 'react';
import {
  GraduationCap,
  FileText,
  UserCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building,
  Plus,
  Search,
  Upload,
  Eye,
  Check,
  X,
  Award,
  Send,
  Printer,
  Download,
  Users,
  ShieldCheck,
  BookOpen,
  Calendar,
  Sparkles,
  ArrowRight,
  ChevronRight,
  FileCheck2,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Tabs,
} from '../../components/ui';
import { PageHeader } from '../../components/common';

export default function AdmissionManagementPage() {
  const [activeTab, setActiveTab] = useState('campaigns');
  const [rolePerspective, setRolePerspective] = useState('admin'); // 'admin', 'officer', 'applicant', 'public'
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState(null);

  // Wizard state
  const [wizardStep, setWizardStep] = useState(1);
  const [formData, setFormData] = useState({
    applicant_name: 'Tarun Kumar',
    applicant_email: 'tarun.kumar@example.com',
    applicant_phone: '9848077112',
    date_of_birth: '2010-06-14',
    gender: 'Male',
    nationality: 'Indian',
    state: 'Telangana',
    district: 'Hyderabad',
    pincode: '500038',
    current_address: 'Flat 101, Srinivasa Nilayam, SR Nagar, Hyderabad',
    permanent_address: 'Flat 101, Srinivasa Nilayam, SR Nagar, Hyderabad',
    father_name: 'Venkat Kumar',
    father_phone: '9848033221',
    mother_name: 'Lakshmi Kumar',
    parent_email: 'venkat.kumar@example.com',
    parent_occupation: 'Senior Accountant',
    tenth_school_name: 'Bhashyam Public School',
    tenth_board: 'SSC State Board',
    tenth_hall_ticket_no: 'SSC-2026-881920',
    tenth_gpa_or_marks: '9.6 GPA',
    previous_passing_year: 2026,
    previous_percentage: '96',
    target_branch_id: 1,
    first_preference_branch_id: 1,
    second_preference_branch_id: 2,
    third_preference_branch_id: 3,
    hostel_required: false,
    transport_required: true,
  });

  // Modals
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [isEnrollCardModalOpen, setIsEnrollCardModalOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState(null);
  const [enrolledStudentInfo, setEnrolledStudentInfo] = useState(null);

  // Local reactive dataset simulating backend services
  const [campaigns, setCampaigns] = useState([
    {
      id: 1,
      title: 'Intermediate 1st Year General Admissions 2026–2027',
      code: 'ADM-CAMP-2026-GEN',
      start_date: '2026-05-01',
      end_date: '2026-07-31',
      status: 'open',
      application_fee: 500,
      admission_fee: 5000,
      total_seats: 280,
      filled_seats: 105,
      branches: ['MPC (120)', 'BiPC (100)', 'MA (60)'],
    },
    {
      id: 2,
      title: 'Intermediate Sports & Cultural Quota Admissions 2026–2027',
      code: 'ADM-CAMP-2026-SPT',
      start_date: '2026-05-15',
      end_date: '2026-07-15',
      status: 'open',
      application_fee: 250,
      admission_fee: 5000,
      total_seats: 30,
      filled_seats: 12,
      branches: ['All Streams'],
    },
  ]);

  const [applications, setApplications] = useState([
    {
      id: 'app-001',
      application_number: 'APP-20260515-88A1',
      applicant_name: 'Siddharth Rao',
      applicant_email: 'siddharth.rao@example.com',
      applicant_phone: '9848011223',
      branch_preference: 'MPC (1st Preference)',
      tenth_board: 'SSC State Board',
      tenth_percentage: 94.0,
      status: 'under_review',
      eligibility_status: 'eligible',
      documents_count: 2,
      documents_verified: 2,
      created_at: '2026-05-15',
    },
    {
      id: 'app-002',
      application_number: 'APP-20260518-99B2',
      applicant_name: 'Ananya Reddy',
      applicant_email: 'ananya.reddy@example.com',
      applicant_phone: '9848055443',
      branch_preference: 'BiPC (1st Preference)',
      tenth_board: 'CBSE',
      tenth_percentage: 98.0,
      status: 'offer_accepted',
      eligibility_status: 'eligible',
      documents_count: 2,
      documents_verified: 2,
      offer_number: 'OFFER-20260601-992A',
      created_at: '2026-05-18',
    },
    {
      id: 'app-003',
      application_number: 'APP-20260520-11C3',
      applicant_name: 'Pooja Varma',
      applicant_email: 'pooja.varma@example.com',
      applicant_phone: '9848099112',
      branch_preference: 'MA (1st Preference)',
      tenth_board: 'ICSE',
      tenth_percentage: 82.5,
      status: 'submitted',
      eligibility_status: 'pending',
      documents_count: 1,
      documents_verified: 0,
      created_at: '2026-05-20',
    },
  ]);

  const [documents, setDocuments] = useState([
    {
      id: 'doc-001',
      application_id: 'app-001',
      student_name: 'Siddharth Rao',
      document_type: 'Student Photograph',
      filename: 'siddharth_photo.jpg',
      size: '245 KB',
      status: 'verified',
    },
    {
      id: 'doc-002',
      application_id: 'app-001',
      student_name: 'Siddharth Rao',
      document_type: '10th Marks Memo',
      filename: 'ssc_marks_memo_2026.pdf',
      size: '1.04 MB',
      status: 'verified',
    },
    {
      id: 'doc-003',
      application_id: 'app-003',
      student_name: 'Pooja Varma',
      document_type: '10th Marks Memo',
      filename: 'icse_memo_pooja.pdf',
      size: '890 KB',
      status: 'pending',
    },
  ]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const total = applications.length;
    const submitted = applications.filter((a) => a.status === 'submitted').length;
    const underReview = applications.filter((a) => a.status === 'under_review').length;
    const eligible = applications.filter((a) => a.eligibility_status === 'eligible').length;
    const offerAccepted = applications.filter((a) => a.status === 'offer_accepted').length;
    const enrolled = applications.filter((a) => a.status === 'enrolled').length;

    return {
      total,
      submitted,
      underReview,
      eligible,
      offerAccepted,
      enrolled,
      totalSeats: 310,
      filledSeats: 117 + enrolled,
    };
  }, [applications]);

  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // 1. Submit Application Wizard
  const handleWizardSubmit = () => {
    const newAppNumber = `APP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newApp = {
      id: `app-${Date.now()}`,
      application_number: newAppNumber,
      applicant_name: formData.applicant_name,
      applicant_email: formData.applicant_email,
      applicant_phone: formData.applicant_phone,
      branch_preference: formData.target_branch_id === 1 ? 'MPC' : (formData.target_branch_id === 2 ? 'BiPC' : 'MA'),
      tenth_board: formData.tenth_board,
      tenth_percentage: Number(formData.previous_percentage),
      status: 'submitted',
      eligibility_status: Number(formData.previous_percentage) >= 60 ? 'eligible' : 'ineligible',
      documents_count: 2,
      documents_verified: 0,
      created_at: new Date().toISOString().slice(0, 10),
    };

    setApplications((prev) => [newApp, ...prev]);

    // Create placeholder documents
    setDocuments((prev) => [
      {
        id: `doc-${Date.now()}-1`,
        application_id: newApp.id,
        student_name: newApp.applicant_name,
        document_type: 'Student Photograph',
        filename: `${newApp.applicant_name.toLowerCase().replace(' ', '_')}_photo.jpg`,
        size: '320 KB',
        status: 'pending',
      },
      {
        id: `doc-${Date.now()}-2`,
        application_id: newApp.id,
        student_name: newApp.applicant_name,
        document_type: '10th Marks Memo',
        filename: 'ssc_marks_memo.pdf',
        size: '1.12 MB',
        status: 'pending',
      },
      ...prev,
    ]);

    setWizardStep(1);
    setActiveTab('applications');
    showToast(`Application ${newAppNumber} submitted successfully! Candidate reference recorded.`, 'success');
  };

  // 2. Document Verification Action
  const handleVerifyDocument = (docId) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status: 'verified' } : d))
    );
    showToast('Document verified successfully.', 'success');
  };

  const handleRejectDocument = (docId) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status: 'rejected' } : d))
    );
    showToast('Document marked as rejected. Replacement requested.', 'info');
  };

  // 3. Issue Admission Offer
  const handleIssueOffer = () => {
    if (!selectedApp) return;
    const offerNum = `OFFER-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id ? { ...a, status: 'offer_issued', offer_number: offerNum } : a
      )
    );

    setIsOfferModalOpen(false);
    showToast(`Official Admission Offer ${offerNum} issued to ${selectedApp.applicant_name}!`, 'success');
  };

  // 4. Accept Offer Simulator
  const handleAcceptOffer = (appId) => {
    setApplications((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, status: 'offer_accepted' } : a))
    );
    showToast('Admission offer accepted by candidate.', 'success');
  };

  // 5. Final Idempotent Enrollment Action
  const handleEnrollStudent = () => {
    if (!selectedApp) return;

    // Idempotency check: if already enrolled, don't re-create
    if (selectedApp.status === 'enrolled') {
      showToast('Candidate is already officially enrolled.', 'info');
      setIsEnrollModalOpen(false);
      return;
    }

    const admNum = `ADM-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const studentId = `stu-2026-${Math.floor(100 + Math.random() * 900)}`;

    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id
          ? {
              ...a,
              status: 'enrolled',
              admission_number: admNum,
              student_id: studentId,
              enrolled_at: new Date().toISOString().slice(0, 10),
            }
          : a
      )
    );

    const confirmationInfo = {
      applicant_name: selectedApp.applicant_name,
      application_number: selectedApp.application_number,
      admission_number: admNum,
      student_id: studentId,
      branch: selectedApp.branch_preference,
      year: '1st Year',
      enrollment_date: new Date().toISOString().slice(0, 10),
      fee_account_status: 'Linked & Configured (₹62,000)',
      parent_account_status: 'Linked & Verified',
    };

    setEnrolledStudentInfo(confirmationInfo);
    setIsEnrollModalOpen(false);
    setIsEnrollCardModalOpen(true);
    showToast(`Student officially enrolled! Admission No: ${admNum}`, 'success');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl transition-all duration-300 ${
            notification.type === 'danger'
              ? 'bg-rose-600 text-white'
              : notification.type === 'info'
              ? 'bg-amber-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-sm font-semibold tracking-wide">{notification.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <PageHeader
        title="Online Admission, Application & Enrollment Management"
        subtitle="Public campaign discovery, multi-step application wizard, document verification, merit list generation, admission offers & idempotent student matriculation."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Perspective:</span>
            <select
              value={rolePerspective}
              onChange={(e) => setRolePerspective(e.target.value)}
              className="text-xs font-semibold bg-white border border-neutral-300 rounded-lg px-3 py-1.5 shadow-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="admin">Principal / Admin</option>
              <option value="officer">Admission Officer</option>
              <option value="applicant">Applicant Portal</option>
              <option value="public">Public Website Portal</option>
            </select>
          </div>
        }
      />

      {/* Executive Metrics Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="p-4 border-l-4 border-l-primary-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Total Applications</span>
            <FileText className="w-4 h-4 text-primary-500" />
          </div>
          <p className="text-xl font-bold text-neutral-900">{metrics.total}</p>
          <span className="text-[11px] text-neutral-500">Registered Candidates</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Under Review</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-xl font-bold text-blue-700">{metrics.underReview}</p>
          <span className="text-[11px] text-neutral-500">Document Scrutiny</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Eligible</span>
            <UserCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-emerald-700">{metrics.eligible}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">Cutoff Fulfilled</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Offers Accepted</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl font-bold text-amber-700">{metrics.offerAccepted}</p>
          <span className="text-[11px] text-amber-600">Awaiting Enrollment</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Enrolled</span>
            <GraduationCap className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-xl font-bold text-purple-800">{metrics.enrolled}</p>
          <span className="text-[11px] text-purple-600 font-semibold">Active Matriculated</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-cyan-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Seat Capacity</span>
            <Users className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-xl font-bold text-cyan-900">{metrics.filledSeats} / {metrics.totalSeats}</p>
          <span className="text-[11px] text-neutral-500">{((metrics.filledSeats / metrics.totalSeats) * 100).toFixed(1)}% Capacity</span>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'campaigns', label: 'Admission Campaigns', icon: Building },
          { id: 'apply', label: 'Online Application Wizard', icon: Plus },
          { id: 'applications', label: 'Application Registry', icon: FileText },
          { id: 'verification', label: 'Document Verification', icon: FileCheck2 },
          { id: 'selection', label: 'Merit Lists & Offers', icon: Award },
          { id: 'enrollment', label: 'Enrollment & Matriculation', icon: GraduationCap },
        ]}
      />

      {/* ================================================================= */}
      {/* TAB 1: ADMISSION CAMPAIGNS & SEAT MATRIX                         */}
      {/* ================================================================= */}
      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Active Admission Campaigns</h2>
              <p className="text-sm text-neutral-600">Published enrollment campaigns available for public student intake.</p>
            </div>
            <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
              Create New Campaign
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {campaigns.map((camp) => (
              <Card key={camp.id} className="p-6 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Badge variant="success" size="sm">STATUS: {camp.status.toUpperCase()}</Badge>
                      <h3 className="text-base font-bold text-neutral-900 mt-1">{camp.title}</h3>
                      <p className="text-xs text-neutral-500 font-mono">{camp.code}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 my-2 border-y border-neutral-100 text-xs">
                    <div>
                      <span className="text-neutral-500">Timeline:</span>
                      <p className="font-semibold text-neutral-800">{camp.start_date} to {camp.end_date}</p>
                    </div>
                    <div>
                      <span className="text-neutral-500">Fees:</span>
                      <p className="font-semibold text-neutral-800">App: ₹{camp.application_fee} | Adm: ₹{camp.admission_fee}</p>
                    </div>
                    <div>
                      <span className="text-neutral-500">Total Seat Capacity:</span>
                      <p className="font-semibold text-neutral-800">{camp.filled_seats} / {camp.total_seats} Filled</p>
                    </div>
                    <div>
                      <span className="text-neutral-500">Available Branches:</span>
                      <p className="font-semibold text-neutral-800">{camp.branches.join(', ')}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setActiveTab('apply');
                      setWizardStep(1);
                    }}
                    icon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Start Online Application
                  </Button>
                  <Button variant="outline" size="sm">
                    Campaign Settings
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MULTI-STEP APPLICATION WIZARD                              */}
      {/* ================================================================= */}
      {activeTab === 'apply' && (
        <Card className="p-6 max-w-4xl mx-auto border-t-4 border-t-primary-600">
          <div className="mb-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Online Admission Application Form</h2>
                <p className="text-xs text-neutral-500">Step {wizardStep} of 4 — Accurate entries ensure fast admission processing.</p>
              </div>
              <Badge variant="primary">Academic Year 2026–2027</Badge>
            </div>

            {/* Stepper Indicator */}
            <div className="flex items-center justify-between mt-4 max-w-2xl mx-auto text-xs font-semibold">
              <div className={`flex items-center gap-1.5 ${wizardStep >= 1 ? 'text-primary-600' : 'text-neutral-400'}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${wizardStep >= 1 ? 'bg-primary-600 text-white' : 'bg-neutral-200'}`}>1</span>
                <span>Personal</span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-300" />

              <div className={`flex items-center gap-1.5 ${wizardStep >= 2 ? 'text-primary-600' : 'text-neutral-400'}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${wizardStep >= 2 ? 'bg-primary-600 text-white' : 'bg-neutral-200'}`}>2</span>
                <span>Parent/Guardian</span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-300" />

              <div className={`flex items-center gap-1.5 ${wizardStep >= 3 ? 'text-primary-600' : 'text-neutral-400'}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${wizardStep >= 3 ? 'bg-primary-600 text-white' : 'bg-neutral-200'}`}>3</span>
                <span>Previous Education</span>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-300" />

              <div className={`flex items-center gap-1.5 ${wizardStep >= 4 ? 'text-primary-600' : 'text-neutral-400'}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${wizardStep >= 4 ? 'bg-primary-600 text-white' : 'bg-neutral-200'}`}>4</span>
                <span>Review & Submit</span>
              </div>
            </div>
          </div>

          {/* STEP 1: PERSONAL INFORMATION */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Applicant Full Name *</label>
                  <Input
                    value={formData.applicant_name}
                    onChange={(e) => setFormData({ ...formData, applicant_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Date of Birth *</label>
                  <Input
                    type="date"
                    value={formData.date_of_birth}
                    onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Email Address *</label>
                  <Input
                    type="email"
                    value={formData.applicant_email}
                    onChange={(e) => setFormData({ ...formData, applicant_email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Mobile Phone Number *</label>
                  <Input
                    value={formData.applicant_phone}
                    onChange={(e) => setFormData({ ...formData, applicant_phone: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">Permanent Residential Address *</label>
                <textarea
                  rows={2}
                  className="w-full text-xs border border-neutral-300 rounded-lg p-2.5 text-neutral-800"
                  value={formData.permanent_address}
                  onChange={(e) => setFormData({ ...formData, permanent_address: e.target.value })}
                />
              </div>

              <div className="flex justify-end pt-4">
                <Button variant="primary" onClick={() => setWizardStep(2)} icon={<ArrowRight className="w-4 h-4" />}>
                  Continue to Parent Details
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: PARENT / GUARDIAN DETAILS */}
          {wizardStep === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Father's Full Name *</label>
                  <Input
                    value={formData.father_name}
                    onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Father's Contact Phone *</label>
                  <Input
                    value={formData.father_phone}
                    onChange={(e) => setFormData({ ...formData, father_phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Mother's Full Name *</label>
                  <Input
                    value={formData.mother_name}
                    onChange={(e) => setFormData({ ...formData, mother_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Parent Occupation</label>
                  <Input
                    value={formData.parent_occupation}
                    onChange={(e) => setFormData({ ...formData, parent_occupation: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setWizardStep(1)}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setWizardStep(3)} icon={<ArrowRight className="w-4 h-4" />}>
                  Continue to Previous Education
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: PREVIOUS EDUCATION & PREFERENCES */}
          {wizardStep === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">10th School / Institution *</label>
                  <Input
                    value={formData.tenth_school_name}
                    onChange={(e) => setFormData({ ...formData, tenth_school_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Board of Examination *</label>
                  <Input
                    value={formData.tenth_board}
                    onChange={(e) => setFormData({ ...formData, tenth_board: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">10th Hall Ticket / Roll Number</label>
                  <Input
                    value={formData.tenth_hall_ticket_no}
                    onChange={(e) => setFormData({ ...formData, tenth_hall_ticket_no: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Percentage / GPA Obtained (%) *</label>
                  <Input
                    type="number"
                    value={formData.previous_percentage}
                    onChange={(e) => setFormData({ ...formData, previous_percentage: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">Select 1st Preference Branch *</label>
                <select
                  value={formData.target_branch_id}
                  onChange={(e) => setFormData({ ...formData, target_branch_id: Number(e.target.value) })}
                  className="w-full text-xs border border-neutral-300 rounded-lg p-2.5 text-neutral-800"
                >
                  <option value={1}>MPC (Mathematics, Physics, Chemistry) — Cutoff: 60%</option>
                  <option value={2}>BiPC (Biology, Physics, Chemistry) — Cutoff: 60%</option>
                  <option value={3}>MA (Mathematics & Arts) — Cutoff: 50%</option>
                </select>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setWizardStep(2)}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setWizardStep(4)} icon={<ArrowRight className="w-4 h-4" />}>
                  Review & Final Submission
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & SUBMIT */}
          {wizardStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-2">
                <h4 className="font-bold text-sm text-neutral-900 border-b pb-1">Application Summary</h4>
                <div className="grid grid-cols-2 gap-2">
                  <p><span className="text-neutral-500">Applicant:</span> <strong>{formData.applicant_name}</strong></p>
                  <p><span className="text-neutral-500">DOB:</span> <strong>{formData.date_of_birth}</strong></p>
                  <p><span className="text-neutral-500">Email:</span> <strong>{formData.applicant_email}</strong></p>
                  <p><span className="text-neutral-500">Mobile:</span> <strong>{formData.applicant_phone}</strong></p>
                  <p><span className="text-neutral-500">Father's Name:</span> <strong>{formData.father_name}</strong></p>
                  <p><span className="text-neutral-500">10th School:</span> <strong>{formData.tenth_school_name}</strong></p>
                  <p><span className="text-neutral-500">10th Board & %:</span> <strong>{formData.tenth_board} ({formData.previous_percentage}%)</strong></p>
                  <p><span className="text-neutral-500">Preferred Stream:</span> <strong>{formData.target_branch_id === 1 ? 'MPC' : (formData.target_branch_id === 2 ? 'BiPC' : 'MA')}</strong></p>
                </div>
              </div>

              <div className="p-3 bg-primary-50 rounded-lg text-primary-900 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary-600" />
                <span>By submitting, I solemnly declare that all personal and academic statements are true and accurate.</span>
              </div>

              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setWizardStep(3)}>
                  Back
                </Button>
                <Button variant="accent" onClick={handleWizardSubmit} icon={<Send className="w-4 h-4" />}>
                  Submit Application (Pay ₹500 Fee)
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ================================================================= */}
      {/* TAB 3: APPLICATION REGISTRY                                      */}
      {/* ================================================================= */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Registered Application Submissions</h2>
              <p className="text-sm text-neutral-600">Candidate records under verification and selection workflow.</p>
            </div>
            <Input
              placeholder="Search by candidate name or application #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-72"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {applications.map((app) => (
              <Card key={app.id} className="p-5 border-t-2 border-t-primary-500 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-[11px] font-mono text-primary-700 bg-primary-50 px-2 py-0.5 rounded font-bold">
                      {app.application_number}
                    </span>
                    <h3 className="text-base font-bold text-neutral-900 mt-1">{app.applicant_name}</h3>
                    <p className="text-xs text-neutral-500">{app.applicant_email}</p>
                  </div>
                  <Badge
                    variant={
                      app.status === 'enrolled'
                        ? 'purple'
                        : app.status === 'offer_accepted'
                        ? 'success'
                        : app.status === 'under_review'
                        ? 'primary'
                        : 'warning'
                    }
                    size="xs"
                  >
                    {app.status.toUpperCase()}
                  </Badge>
                </div>

                <div className="py-2.5 my-2 border-y border-neutral-100 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Preferred Stream:</span>
                    <span className="font-semibold text-neutral-800">{app.branch_preference}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">10th Percentage:</span>
                    <span className="font-bold text-neutral-900">{app.tenth_percentage}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Eligibility:</span>
                    <Badge variant={app.eligibility_status === 'eligible' ? 'success' : 'danger'} size="xs">
                      {app.eligibility_status.toUpperCase()}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  {app.status === 'under_review' && (
                    <Button
                      size="sm"
                      variant="primary"
                      className="w-full justify-center"
                      onClick={() => {
                        setSelectedApp(app);
                        setIsOfferModalOpen(true);
                      }}
                    >
                      Issue Offer
                    </Button>
                  )}

                  {app.status === 'offer_accepted' && (
                    <Button
                      size="sm"
                      variant="accent"
                      className="w-full justify-center"
                      onClick={() => {
                        setSelectedApp(app);
                        setIsEnrollModalOpen(true);
                      }}
                      icon={<GraduationCap className="w-3.5 h-3.5" />}
                    >
                      Final Enrollment
                    </Button>
                  )}

                  {app.status === 'enrolled' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full justify-center text-purple-700 border-purple-300 hover:bg-purple-50"
                      onClick={() => {
                        setEnrolledStudentInfo({
                          applicant_name: app.applicant_name,
                          application_number: app.application_number,
                          admission_number: app.admission_number || 'ADM-2026-8819',
                          student_id: app.student_id || 'stu-2026-991',
                          branch: app.branch_preference,
                          year: '1st Year',
                          enrollment_date: app.enrolled_at || '2026-06-10',
                          fee_account_status: 'Active (₹62,000)',
                          parent_account_status: 'Linked & Verified',
                        });
                        setIsEnrollCardModalOpen(true);
                      }}
                    >
                      View Matriculation Card
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: DOCUMENT VERIFICATION WORKSPACE                            */}
      {/* ================================================================= */}
      {activeTab === 'verification' && (
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-neutral-900">Document Verification Queue</h3>
              <p className="text-xs text-neutral-500">Scrutinize uploaded certificates, identity cards, and 10th memos.</p>
            </div>
            <Badge variant="warning">{documents.filter((d) => d.status === 'pending').length} Pending</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-neutral-100 text-neutral-700 font-semibold border-b border-neutral-200">
                  <th className="py-2.5 px-3">Candidate</th>
                  <th className="py-2.5 px-3">Document Category</th>
                  <th className="py-2.5 px-3">Filename</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-3 font-semibold text-neutral-900">{doc.student_name}</td>
                    <td className="py-2.5 px-3 font-medium text-neutral-700">{doc.document_type}</td>
                    <td className="py-2.5 px-3 font-mono text-neutral-600">{doc.filename}</td>
                    <td className="py-2.5 px-3 text-neutral-500">{doc.size}</td>
                    <td className="py-2.5 px-3 text-center">
                      <Badge
                        variant={
                          doc.status === 'verified'
                            ? 'success'
                            : doc.status === 'rejected'
                            ? 'danger'
                            : 'warning'
                        }
                        size="xs"
                      >
                        {doc.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {doc.status === 'pending' ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            size="xs"
                            variant="success"
                            onClick={() => handleVerifyDocument(doc.id)}
                            icon={<Check className="w-3 h-3" />}
                          >
                            Verify
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => handleRejectDocument(doc.id)}
                            icon={<X className="w-3 h-3" />}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-semibold">Cleared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ================================================================= */}
      {/* TAB 5: MERIT LISTS & OFFERS                                       */}
      {/* ================================================================= */}
      {activeTab === 'selection' && (
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-neutral-900">Merit Rankings & Admission Selection</h3>
              <p className="text-xs text-neutral-500">Automated rank generation based on 10th matriculation score.</p>
            </div>
            <Button variant="outline" size="sm" icon={<Printer className="w-3.5 h-3.5" />}>
              Export Merit List
            </Button>
          </div>

          <div className="space-y-3">
            {applications.map((app, idx) => (
              <div key={app.id} className="p-4 rounded-xl border border-neutral-200 bg-white flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-800 font-extrabold flex items-center justify-center text-xs">
                    #{idx + 1}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-neutral-900">{app.applicant_name}</h4>
                    <p className="text-xs text-neutral-500">
                      Score: <strong className="text-primary-700">{app.tenth_percentage}%</strong> | Preference: {app.branch_preference}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {app.offer_number ? (
                    <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                      {app.offer_number} (Accepted)
                    </span>
                  ) : (
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => {
                        setSelectedApp(app);
                        setIsOfferModalOpen(true);
                      }}
                    >
                      Issue Formal Offer
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ================================================================= */}
      {/* TAB 6: ENROLLMENT & MATRICULATION                                 */}
      {/* ================================================================= */}
      {activeTab === 'enrollment' && (
        <div className="space-y-6">
          <Card className="p-6 border-l-4 border-l-purple-600">
            <h3 className="text-base font-bold text-neutral-900 mb-2">Final Enrollment & Student Activation Engine</h3>
            <p className="text-xs text-neutral-600 mb-4">
              Upon offer acceptance and fee verification, candidate is officially matriculated: generating unique Admission No, creating student profile, linking parent portal account, and configuring fee ledger.
            </p>

            <div className="space-y-3">
              {applications
                .filter((a) => a.status === 'offer_accepted' || a.status === 'enrolled')
                .map((app) => (
                  <div key={app.id} className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-neutral-900">{app.applicant_name}</span>
                        <Badge variant={app.status === 'enrolled' ? 'purple' : 'success'} size="xs">
                          {app.status.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-500 font-mono">
                        {app.application_number} | Allocated: {app.branch_preference}
                      </p>
                    </div>

                    <div>
                      {app.status === 'offer_accepted' ? (
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => {
                            setSelectedApp(app);
                            setIsEnrollModalOpen(true);
                          }}
                          icon={<GraduationCap className="w-3.5 h-3.5" />}
                        >
                          Enroll Candidate Now
                        </Button>
                      ) : (
                        <div className="text-right">
                          <span className="text-xs font-mono font-bold text-purple-800 bg-purple-100 px-2.5 py-1 rounded">
                            {app.admission_number}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: ISSUE ADMISSION OFFER                                      */}
      {/* ================================================================= */}
      {selectedApp && (
        <Modal
          isOpen={isOfferModalOpen}
          onClose={() => setIsOfferModalOpen(false)}
          title="Issue Official Collegiate Admission Offer"
        >
          <div className="space-y-4 text-xs">
            <p>Candidate: <strong className="text-neutral-900">{selectedApp.applicant_name}</strong></p>
            <p>Application #: <strong className="font-mono">{selectedApp.application_number}</strong></p>
            <p>10th Matriculation Score: <strong>{selectedApp.tenth_percentage}%</strong></p>

            <div>
              <label className="font-semibold text-neutral-700 block mb-1">Allocated Stream</label>
              <Input value={selectedApp.branch_preference} disabled />
            </div>

            <div>
              <label className="font-semibold text-neutral-700 block mb-1">Admission Fee (₹)</label>
              <Input value="5000" disabled />
            </div>

            <div>
              <label className="font-semibold text-neutral-700 block mb-1">Offer Expiry Deadline</label>
              <Input type="date" defaultValue="2026-06-30" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsOfferModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleIssueOffer}>
                Confirm & Dispatch Offer Letter
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ================================================================= */}
      {/* MODAL: ENROLL CONFIRMATION                                        */}
      {/* ================================================================= */}
      {selectedApp && (
        <Modal
          isOpen={isEnrollModalOpen}
          onClose={() => setIsEnrollModalOpen(false)}
          title="Final Student Matriculation Confirmation"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-purple-50 rounded-lg text-purple-900">
              <p className="font-bold">Automated Enrollment Pipeline:</p>
              <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                <li>Generates official collegiate Admission Number</li>
                <li>Creates verified student profile in database</li>
                <li>Assigns Section A and 1st Year academic curriculum</li>
                <li>Links parent account for progress notifications</li>
                <li>Integrates student fee account with standard ₹62,000 package</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsEnrollModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="accent" size="sm" onClick={handleEnrollStudent} icon={<GraduationCap className="w-3.5 h-3.5" />}>
                Execute Final Enrollment
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ================================================================= */}
      {/* MODAL: OFFICIAL MATRICULATION / ENROLLMENT CARD                   */}
      {/* ================================================================= */}
      {enrolledStudentInfo && (
        <Modal
          isOpen={isEnrollCardModalOpen}
          onClose={() => setIsEnrollCardModalOpen(false)}
          title="Official Collegiate Enrollment Confirmation Voucher"
          size="lg"
        >
          <div className="p-6 border-4 border-double border-purple-300 rounded-xl bg-white space-y-4">
            <div className="text-center pb-3 border-b-2 border-purple-200">
              <h2 className="text-lg font-black tracking-wide text-primary-950 uppercase">
                INTERMEDIATE COMPREHENSIVE DEGREE COLLEGE
              </h2>
              <p className="text-xs text-neutral-600 font-medium">Affiliated to State Board of Intermediate Education</p>
              <div className="inline-block bg-purple-100 text-purple-900 text-xs font-bold px-4 py-1 rounded-full mt-2">
                OFFICIAL MATRICULATION & STUDENT ADMISSION CERTIFICATE
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p><span className="text-neutral-500">Student Name:</span> <strong>{enrolledStudentInfo.applicant_name}</strong></p>
                <p><span className="text-neutral-500">Admission Number:</span> <strong className="font-mono text-purple-800 text-sm">{enrolledStudentInfo.admission_number}</strong></p>
                <p><span className="text-neutral-500">Student System ID:</span> <strong className="font-mono">{enrolledStudentInfo.student_id}</strong></p>
                <p><span className="text-neutral-500">Application Reference:</span> <strong className="font-mono">{enrolledStudentInfo.application_number}</strong></p>
              </div>
              <div className="text-right">
                <p><span className="text-neutral-500">Academic Year:</span> <strong>2026–2027</strong></p>
                <p><span className="text-neutral-500">Class & Branch:</span> <strong>{enrolledStudentInfo.year} ({enrolledStudentInfo.branch})</strong></p>
                <p><span className="text-neutral-500">Section Assigned:</span> <strong>Section A</strong></p>
                <p><span className="text-neutral-500">Enrollment Date:</span> <strong>{enrolledStudentInfo.enrollment_date}</strong></p>
              </div>
            </div>

            <div className="p-3 bg-neutral-50 rounded-lg text-xs space-y-1 border border-neutral-200">
              <p className="font-bold text-neutral-800">Cross-Module Integration Status:</p>
              <p><span className="text-neutral-500">Fee Ledger Account:</span> <strong className="text-emerald-700">✓ {enrolledStudentInfo.fee_account_status}</strong></p>
              <p><span className="text-neutral-500">Parent Access Portal:</span> <strong className="text-emerald-700">✓ {enrolledStudentInfo.parent_account_status}</strong></p>
              <p><span className="text-neutral-500">Student Portal Access:</span> <strong className="text-emerald-700">✓ Active Credentials Issued</strong></p>
            </div>

            <div className="flex items-center justify-between text-xs pt-4 border-t border-neutral-200">
              <span className="text-[11px] text-neutral-400 font-mono">Digitally signed & verified by Principal Office</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
                  Print Certificate
                </Button>
                <Button variant="primary" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={() => setIsEnrollCardModalOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
