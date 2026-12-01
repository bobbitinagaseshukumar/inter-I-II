/**
 * Complete Student, Parent & Guardian Information Management System
 * Module 07: Centralized Student Profiles, Lifecycle Status, Identifiers,
 *            Parent Verification, Transfers, Year Progression, Documents,
 *            ID Cards, Certificates, Bulk Import & Auditing
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  ShieldCheck,
  Award,
  CreditCard,
  FileText,
  FileCheck2,
  Upload,
  ArrowRightLeft,
  Calendar,
  Search,
  Plus,
  Eye,
  Check,
  X,
  AlertTriangle,
  Download,
  Building,
  GraduationCap,
  Sparkles,
  QrCode,
  Lock,
  Unlock,
  Printer,
  ChevronRight,
  BookOpen,
  Send,
  RefreshCw,
  Clock,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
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

export default function StudentManagementPage({ defaultTab = 'directory' }) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);
  const [rolePerspective, setRolePerspective] = useState('admin'); // 'admin', 'student_admin', 'student', 'parent'
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [notification, setNotification] = useState(null);

  // Detail Profile Modal
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [profileSection, setProfileSection] = useState('overview');

  // Action Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isProgressionModalOpen, setIsProgressionModalOpen] = useState(false);
  const [isIdCardModalOpen, setIsIdCardModalOpen] = useState(false);
  const [isCertificateModalOpen, setIsCertificateModalOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);
  const [isLinkParentModalOpen, setIsLinkParentModalOpen] = useState(false);
  const [isCorrectionModalOpen, setIsCorrectionModalOpen] = useState(false);
  const [activeQrModalData, setActiveQrModalData] = useState(null);

  // Mock Students Local State
  const [students, setStudents] = useState([
    {
      id: 'stu-uuid-001',
      admission_number: 'ADM-2026-0001',
      roll_number: '26-MPC-A-01',
      first_name: 'Rahul',
      last_name: 'Sharma',
      full_name: 'Rahul Sharma',
      gender: 'Male',
      date_of_birth: '2009-04-12',
      blood_group: 'O+',
      category: 'General',
      primary_phone: '+91 98480 12345',
      college_email: 'rahul.sharma@student.intercollege.edu',
      emergency_contact: '+91 98480 99991',
      present_address: 'Flat 402, Sai Residency, Ameerpet, Hyderabad',
      permanent_address: 'Flat 402, Sai Residency, Ameerpet, Hyderabad',
      state: 'Telangana',
      district: 'Hyderabad',
      pin_code: '500016',
      previous_school: 'St. Paul High School, Hyderabad',
      tenth_gpa_or_marks: '94.5%',
      status: 'Active',
      admission_date: '2026-06-15',
      admission_category: 'Convenor / Merit',
      profile_photo_url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6',
      branch_id: 1,
      branch_name: 'MPC (Mathematics, Physics, Chemistry)',
      branch_code: 'MPC',
      year_id: 1,
      year_name: '1st Year',
      section_id: 1,
      section_name: 'Section A',
      portal_status: 'active',
      attendance_percentage: '91.3%',
      fee_balance: 22500,
    },
    {
      id: 'stu-uuid-002',
      admission_number: 'ADM-2026-0002',
      roll_number: '26-BIPC-A-01',
      first_name: 'Ananya',
      last_name: 'Reddy',
      full_name: 'Ananya Reddy',
      gender: 'Female',
      date_of_birth: '2009-08-22',
      blood_group: 'B+',
      category: 'OBC',
      primary_phone: '+91 98480 23456',
      college_email: 'ananya.reddy@student.intercollege.edu',
      emergency_contact: '+91 98480 99992',
      present_address: 'Plot 88, Kakatiya Hills, Madhapur, Hyderabad',
      permanent_address: 'Plot 88, Kakatiya Hills, Madhapur, Hyderabad',
      state: 'Telangana',
      district: 'Hyderabad',
      pin_code: '500081',
      previous_school: 'Bhavans Sri Ramakrishna Vidyalaya',
      tenth_gpa_or_marks: '96.2%',
      status: 'Active',
      admission_date: '2026-06-16',
      admission_category: 'Convenor / Merit',
      profile_photo_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330',
      branch_id: 2,
      branch_name: 'BiPC (Biology, Physics, Chemistry)',
      branch_code: 'BiPC',
      year_id: 1,
      year_name: '1st Year',
      section_id: 3,
      section_name: 'Section A',
      portal_status: 'active',
      attendance_percentage: '94.8%',
      fee_balance: 0,
    },
    {
      id: 'stu-uuid-003',
      admission_number: 'ADM-2025-0088',
      roll_number: '25-MPC-A-15',
      first_name: 'Karthik',
      last_name: 'Verma',
      full_name: 'Karthik Verma',
      gender: 'Male',
      date_of_birth: '2008-11-05',
      blood_group: 'A+',
      category: 'General',
      primary_phone: '+91 98480 34567',
      college_email: 'karthik.verma@student.intercollege.edu',
      emergency_contact: '+91 98480 99993',
      present_address: 'H.No 12-4-55, Tarnaka, Secunderabad',
      permanent_address: 'H.No 12-4-55, Tarnaka, Secunderabad',
      state: 'Telangana',
      district: 'Hyderabad',
      pin_code: '500017',
      previous_school: 'Kendriya Vidyalaya, Picket',
      tenth_gpa_or_marks: '89.0%',
      status: 'Active',
      admission_date: '2025-06-10',
      admission_category: 'Convenor / Merit',
      profile_photo_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d',
      branch_id: 1,
      branch_name: 'MPC (Mathematics, Physics, Chemistry)',
      branch_code: 'MPC',
      year_id: 2,
      year_name: '2nd Year',
      section_id: 4,
      section_name: 'Section A',
      portal_status: 'active',
      attendance_percentage: '88.1%',
      fee_balance: 15000,
    },
  ]);

  // Parents State
  const [guardians, setGuardians] = useState([
    {
      id: 'grd-001',
      father_name: 'Vikram Sharma',
      father_phone: '+91 98480 88801',
      mother_name: 'Sunita Sharma',
      mother_phone: '+91 98480 88802',
      email: 'vikram.sharma@example.com',
      occupation: 'Senior Software Architect',
      preferred_comm_channel: 'WhatsApp',
      linked_students: [
        { student_id: 'stu-uuid-001', name: 'Rahul Sharma', relationship: 'Father', status: 'verified' },
      ],
    },
    {
      id: 'grd-002',
      father_name: 'Dr. Mohan Reddy',
      father_phone: '+91 98480 88803',
      mother_name: 'Dr. Padmaja Reddy',
      mother_phone: '+91 98480 88804',
      email: 'mohan.reddy@example.com',
      occupation: 'Chief Medical Officer',
      preferred_comm_channel: 'SMS',
      linked_students: [
        { student_id: 'stu-uuid-002', name: 'Ananya Reddy', relationship: 'Father', status: 'verified' },
      ],
    },
  ]);

  // Transfers State
  const [transferRequests, setTransferRequests] = useState([
    {
      id: 1,
      student_id: 'stu-uuid-001',
      student_name: 'Rahul Sharma',
      admission_number: 'ADM-2026-0001',
      transfer_type: 'section_transfer',
      from_placement: 'MPC 1st Year - Sec A',
      to_placement: 'MPC 1st Year - Sec B',
      reason: 'Commute timing adjustment with local bus pickup point.',
      status: 'pending',
      requested_at: '2026-11-20',
    },
  ]);

  // Correction Requests State
  const [correctionRequests, setCorrectionRequests] = useState([
    {
      id: 1,
      student_id: 'stu-uuid-002',
      student_name: 'Ananya Reddy',
      field_name: 'primary_phone',
      current_value: '+91 98480 23456',
      requested_value: '+91 98480 77777',
      reason: 'Lost prior SIM card, updated with parent-verified number.',
      status: 'pending_review',
    },
  ]);

  // ID Cards State
  const [idCards, setIdCards] = useState([
    {
      id: 1,
      student_id: 'stu-uuid-001',
      student_name: 'Rahul Sharma',
      card_number: 'IDC-2026-0001',
      issue_date: '2026-06-20',
      valid_until: '2028-05-31',
      qr_token: 'QR-SECURE-stu-uuid-001',
      status: 'active',
    },
  ]);

  // Certificates State
  const [certificates, setCertificates] = useState([
    {
      id: 1,
      certificate_number: 'CERT-2026-4401',
      student_id: 'stu-uuid-001',
      student_name: 'Rahul Sharma',
      certificate_type: 'BONAFIDE',
      issue_date: '2026-11-15',
      signatory: 'Dr. K. S. Ramanujam (Principal)',
      status: 'approved',
    },
  ]);

  // Form states for creation
  const [newStudentForm, setNewStudentForm] = useState({
    first_name: '',
    last_name: '',
    date_of_birth: '2009-01-01',
    gender: 'Male',
    blood_group: 'O+',
    primary_phone: '',
    college_email: '',
    present_address: '',
    permanent_address: '',
    branch_id: 1,
    year_id: 1,
    section_id: 1,
    admission_category: 'Convenor / Merit',
    previous_school: '',
    tenth_gpa_or_marks: '90%',
  });

  // Transfer Form State
  const [transferForm, setTransferForm] = useState({
    student_id: '',
    transfer_type: 'section_transfer',
    target_branch_id: 1,
    target_year_id: 1,
    target_section_id: 2,
    reason: '',
  });

  // Bulk Import Dry-run State
  const [bulkImportData, setBulkImportData] = useState({
    totalRows: 4,
    validRows: 3,
    invalidRows: 1,
    preview: [
      { row: 1, name: 'Siddharth Varma', dob: '2009-03-10', branch: 'MPC', phone: '9848011223', status: 'VALID' },
      { row: 2, name: 'Meghana Rao', dob: '2009-07-18', branch: 'BiPC', phone: '9848022334', status: 'VALID' },
      { row: 3, name: 'Rohan Joshi', dob: '2009-11-25', branch: 'MA', phone: '9848033445', status: 'VALID' },
      { row: 4, name: 'Pooja Iyer', dob: '', branch: 'INVALID_STREAM', phone: '', status: 'INVALID' },
    ],
    errors: [
      { row: 4, reason: 'Date of birth and primary phone are missing. Invalid branch code.' },
    ],
  });

  // Notification helper
  const notify = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  // Metrics calculation
  const metrics = useMemo(() => {
    const total = students.length;
    const active = students.filter((s) => s.status === 'Active').length;
    const onLeave = students.filter((s) => s.status === 'On Leave').length;
    const transferred = students.filter((s) => s.status === 'Transferred').length;
    const pendingTransfers = transferRequests.filter((t) => t.status === 'pending').length;
    const pendingCorrections = correctionRequests.filter((c) => c.status === 'pending_review').length;
    return {
      total,
      active,
      onLeave,
      transferred,
      pendingTransfers,
      pendingCorrections,
    };
  }, [students, transferRequests, correctionRequests]);

  // Filtered directory
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchSearch =
        s.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.admission_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.roll_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.primary_phone.includes(searchQuery);

      const matchBranch = branchFilter === 'ALL' || s.branch_code === branchFilter;
      const matchYear = yearFilter === 'ALL' || String(s.year_id) === yearFilter;
      const matchStatus = statusFilter === 'ALL' || s.status.toLowerCase() === statusFilter.toLowerCase();

      return matchSearch && matchBranch && matchYear && matchStatus;
    });
  }, [students, searchQuery, branchFilter, yearFilter, statusFilter]);

  // Handlers
  const handleCreateStudent = (e) => {
    e.preventDefault();
    if (!newStudentForm.first_name || !newStudentForm.last_name || !newStudentForm.primary_phone) {
      notify('error', 'Please fill in all mandatory fields.');
      return;
    }

    const newAdmission = `ADM-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const branchName = newStudentForm.branch_id === 1 ? 'MPC' : newStudentForm.branch_id === 2 ? 'BiPC' : 'MA';
    const newStudent = {
      id: `stu-uuid-${Date.now()}`,
      admission_number: newAdmission,
      roll_number: `26-${branchName}-A-${students.length + 1}`,
      first_name: newStudentForm.first_name,
      last_name: newStudentForm.last_name,
      full_name: `${newStudentForm.first_name} ${newStudentForm.last_name}`,
      gender: newStudentForm.gender,
      date_of_birth: newStudentForm.date_of_birth,
      blood_group: newStudentForm.blood_group,
      category: 'General',
      primary_phone: newStudentForm.primary_phone,
      college_email: `${newStudentForm.first_name.toLowerCase()}.${newStudentForm.last_name.toLowerCase()}@student.intercollege.edu`,
      emergency_contact: newStudentForm.primary_phone,
      present_address: newStudentForm.present_address || 'Hyderabad',
      permanent_address: newStudentForm.permanent_address || 'Hyderabad',
      state: 'Telangana',
      district: 'Hyderabad',
      pin_code: '500001',
      previous_school: newStudentForm.previous_school || 'State High School',
      tenth_gpa_or_marks: newStudentForm.tenth_gpa_or_marks,
      status: 'Active',
      admission_date: new Date().toISOString().split('T')[0],
      admission_category: newStudentForm.admission_category,
      profile_photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
      branch_id: Number(newStudentForm.branch_id),
      branch_name: branchName,
      branch_code: branchName,
      year_id: Number(newStudentForm.year_id),
      year_name: newStudentForm.year_id === 1 ? '1st Year' : '2nd Year',
      section_id: Number(newStudentForm.section_id),
      section_name: 'Section A',
      portal_status: 'active',
      attendance_percentage: '100.0%',
      fee_balance: 45000,
    };

    setStudents([newStudent, ...students]);
    setIsCreateModalOpen(false);
    notify('success', `Enrolled student successfully! Generated Admission No: ${newAdmission}`);
  };

  const handleUpdateStatus = (studentId, newStatus) => {
    setStudents(
      students.map((s) => (s.id === studentId ? { ...s, status: newStatus } : s))
    );
    notify('success', `Student status updated to '${newStatus}'.`);
  };

  const handleTogglePortalAccess = (studentId) => {
    setStudents(
      students.map((s) => {
        if (s.id === studentId) {
          const nextState = s.portal_status === 'active' ? 'suspended' : 'active';
          notify('success', `Portal access toggled to '${nextState}'.`);
          return { ...s, portal_status: nextState };
        }
        return s;
      })
    );
  };

  const handleReviewTransfer = (requestId, action) => {
    setTransferRequests(
      transferRequests.map((r) => {
        if (r.id === requestId) {
          if (action === 'approved') {
            notify('success', `Transfer request approved! Student academic placement updated.`);
          } else {
            notify('info', `Transfer request rejected.`);
          }
          return { ...r, status: action };
        }
        return r;
      })
    );
  };

  const handleReviewCorrection = (requestId, action) => {
    setCorrectionRequests(
      correctionRequests.map((c) => {
        if (c.id === requestId) {
          if (action === 'approved') {
            notify('success', `Profile correction approved and officially updated!`);
          } else {
            notify('info', `Correction request rejected.`);
          }
          return { ...c, status: action };
        }
        return c;
      })
    );
  };

  const handleIssueIdCard = (student) => {
    const cardNum = `IDC-2026-${student.admission_number.slice(-4)}`;
    const newCard = {
      id: idCards.length + 1,
      student_id: student.id,
      student_name: student.full_name,
      card_number: cardNum,
      issue_date: new Date().toISOString().split('T')[0],
      valid_until: '2028-05-31',
      qr_token: `QR-SECURE-${student.id}`,
      status: 'active',
    };
    setIdCards([newCard, ...idCards]);
    notify('success', `Official ID Card generated: ${cardNum}`);
  };

  const handleIssueCertificate = (student, certType) => {
    const certNum = `CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newCert = {
      id: certificates.length + 1,
      certificate_number: certNum,
      student_id: student.id,
      student_name: student.full_name,
      certificate_type: certType,
      issue_date: new Date().toISOString().split('T')[0],
      signatory: 'Dr. K. S. Ramanujam (Principal)',
      status: 'approved',
    };
    setCertificates([newCert, ...certificates]);
    notify('success', `Certificate issued: ${certNum} (${certType})`);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 lg:p-8 space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm animate-fade-in ${
            notification.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : notification.type === 'info'
              ? 'bg-sky-950/90 border-sky-500/50 text-sky-200'
              : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Page Header with Perspective Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <GraduationCap className="w-4 h-4" />
            <span>Module 07 — Collegiate Operations</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1">
            Student, Parent & Information System
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Centralized student master profiles, family relationship verification, transfers, year progression, ID cards & certificates.
          </p>
        </div>

        {/* Perspective Switcher */}
        <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700/60 self-start lg:self-auto">
          <span className="text-xs text-slate-400 px-2 font-medium">View as:</span>
          {[
            { id: 'admin', label: 'Principal / Admin' },
            { id: 'student_admin', label: 'Student Admin' },
            { id: 'student', label: 'Student Portal' },
            { id: 'parent', label: 'Parent Portal' },
          ].map((role) => (
            <button
              key={role.id}
              onClick={() => setRolePerspective(role.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                rolePerspective === role.id
                  ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              {role.label}
            </button>
          ))}
        </div>
      </div>

      {/* Executive Metrics Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Total Enrolled</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black text-white mt-2">{metrics.total}</p>
          <span className="text-[11px] text-sky-400/80 font-medium">All active batches</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Active Students</span>
            <UserCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2">{metrics.active}</p>
          <span className="text-[11px] text-emerald-400/80 font-medium">In regular attendance</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">On Leave / Suspended</span>
            <UserX className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-amber-400 mt-2">{metrics.onLeave}</p>
          <span className="text-[11px] text-amber-400/80 font-medium">Temporary lifecycle</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Transferred</span>
            <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-indigo-400 mt-2">{metrics.transferred}</p>
          <span className="text-[11px] text-indigo-400/80 font-medium">Historical preserved</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Pending Transfers</span>
            <Clock className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-black text-rose-400 mt-2">{metrics.pendingTransfers}</p>
          <span className="text-[11px] text-rose-400/80 font-medium">Awaiting review</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Corrections Queue</span>
            <FileCheck2 className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-black text-cyan-400 mt-2">{metrics.pendingCorrections}</p>
          <span className="text-[11px] text-cyan-400/80 font-medium">Self-service pending</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
        {[
          { id: 'directory', label: 'Student Directory & Search', icon: Users },
          { id: 'parents', label: 'Parents & Guardians', icon: ShieldCheck },
          { id: 'transfers', label: 'Transfers & Progression', icon: ArrowRightLeft },
          { id: 'id_cards', label: 'ID Cards & Certificates', icon: Award },
          { id: 'bulk', label: 'Bulk Import & Operations', icon: Upload },
          { id: 'corrections', label: 'Self-Service Corrections', icon: FileCheck2 },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-slate-800 text-amber-400 border border-amber-500/30 shadow-lg'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: STUDENT DIRECTORY & SEARCH
         ===================================================================== */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Controls & Filter Bar */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative min-w-[260px] flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search student by name, admission no, roll no, mobile..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Streams</option>
                <option value="MPC">MPC</option>
                <option value="BiPC">BiPC</option>
                <option value="MA">MA</option>
              </select>

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Study Years</option>
                <option value="1">1st Year</option>
                <option value="2">2nd Year</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Transferred">Transferred</option>
                <option value="Graduated">Graduated</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => setIsCreateModalOpen(true)}
              >
                Enroll New Student
              </Button>
            </div>
          </div>

          {/* Directory Datatable */}
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-800/90 border-b border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">Admission No</th>
                    <th className="py-3.5 px-4">Roll No</th>
                    <th className="py-3.5 px-4">Stream & Section</th>
                    <th className="py-3.5 px-4">Contact</th>
                    <th className="py-3.5 px-4">Attendance</th>
                    <th className="py-3.5 px-4">Fee Balance</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40 text-sm">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-700/20 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={s.profile_photo_url}
                            alt={s.full_name}
                            className="w-10 h-10 rounded-full object-cover border border-amber-500/40"
                          />
                          <div>
                            <p className="font-bold text-white hover:text-amber-400 transition-colors cursor-pointer" onClick={() => setSelectedStudent(s)}>
                              {s.full_name}
                            </p>
                            <p className="text-xs text-slate-400">{s.college_email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-amber-300 font-semibold">
                        {s.admission_number}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                        {s.roll_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-200">{s.branch_code}</span>
                        <span className="text-xs text-slate-400 block">{s.year_name} • {s.section_name}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{s.primary_phone}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-emerald-400">{s.attendance_percentage}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs">
                        {s.fee_balance > 0 ? (
                          <span className="text-rose-400 font-bold">₹{s.fee_balance.toLocaleString()}</span>
                        ) : (
                          <span className="text-emerald-400 font-bold">PAID</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            s.status === 'Active'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedStudent(s)}
                            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 hover:text-white transition-colors title='View 14-Section Profile'"
                            title="View Full Profile"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleIssueIdCard(s)}
                            className="p-1.5 rounded-lg bg-indigo-900/60 hover:bg-indigo-800 text-indigo-300 transition-colors"
                            title="Generate ID Card"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleIssueCertificate(s, 'BONAFIDE')}
                            className="p-1.5 rounded-lg bg-amber-900/60 hover:bg-amber-800 text-amber-300 transition-colors"
                            title="Issue Bonafide Certificate"
                          >
                            <Award className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: PARENTS & GUARDIANS MANAGEMENT
         ===================================================================== */}
      {activeTab === 'parents' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Family & Guardian Registry</h2>
              <p className="text-xs text-slate-400">
                Verified parent relationships, multiple linked siblings, contact channels and access authorization.
              </p>
            </div>
            <Button
              variant="outline"
              icon={Plus}
              onClick={() => setIsLinkParentModalOpen(true)}
            >
              Link Parent to Student
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {guardians.map((g) => (
              <div
                key={g.id}
                className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-white text-base">
                      {g.father_name || g.mother_name}
                    </h3>
                    <p className="text-xs text-amber-400 font-medium">{g.occupation}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Verified Guardian
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                  <div>
                    <span className="text-slate-500 block">Father Phone:</span>
                    <span className="font-mono">{g.father_phone || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Mother Phone:</span>
                    <span className="font-mono">{g.mother_phone || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Email:</span>
                    <span>{g.email}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Preferred Channel:</span>
                    <span className="text-emerald-400 font-medium">{g.preferred_comm_channel}</span>
                  </div>
                </div>

                {/* Linked Children */}
                <div className="pt-3 border-t border-slate-700/50">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    Linked Enrolled Students (Siblings)
                  </span>
                  <div className="space-y-1.5">
                    {g.linked_students.map((ls) => (
                      <div
                        key={ls.student_id}
                        className="flex items-center justify-between bg-slate-900/60 px-3 py-2 rounded-xl text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          <span className="font-bold text-white">{ls.name}</span>
                          <span className="text-slate-400">({ls.relationship})</span>
                        </div>
                        <span className="text-emerald-400 font-semibold text-[11px]">
                          Active & Verified
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: TRANSFERS & YEAR PROGRESSION
         ===================================================================== */}
      {activeTab === 'transfers' && (
        <div className="space-y-6">
          {/* Action Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Student Academic Transfers</h2>
              <p className="text-xs text-slate-400">
                Formal section transfers, stream changes, external institutional moves, and annual year progression.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                icon={ArrowRightLeft}
                onClick={() => setIsTransferModalOpen(true)}
              >
                New Transfer Request
              </Button>
              <Button
                variant="primary"
                icon={Calendar}
                onClick={() => setIsProgressionModalOpen(true)}
              >
                Execute Year Progression
              </Button>
            </div>
          </div>

          {/* Pending Requests Table */}
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-700/60">
              <h3 className="font-bold text-white text-sm">Transfer Review Queue</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Transfer Type</th>
                    <th className="py-3 px-4">From Placement</th>
                    <th className="py-3 px-4">Target Placement</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40 text-xs">
                  {transferRequests.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-3 px-4 font-bold text-white">{tr.student_name}</td>
                      <td className="py-3 px-4 font-semibold text-amber-400 uppercase">
                        {tr.transfer_type.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-slate-300">{tr.from_placement}</td>
                      <td className="py-3 px-4 text-emerald-400 font-medium">{tr.to_placement}</td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate">{tr.reason}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${
                          tr.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : tr.status === 'rejected'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {tr.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {tr.status === 'pending' && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleReviewTransfer(tr.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReviewTransfer(tr.id, 'rejected')}
                              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: ID CARDS & CERTIFICATES HUB
         ===================================================================== */}
      {activeTab === 'id_cards' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* ID Cards Section */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-base">Student ID Cards Registry</h3>
                  <p className="text-xs text-slate-400">QR code encrypted cards with verification reference</p>
                </div>
                <CreditCard className="w-5 h-5 text-indigo-400" />
              </div>

              <div className="space-y-3">
                {idCards.map((card) => (
                  <div
                    key={card.id}
                    className="bg-slate-900/80 border border-slate-700 rounded-xl p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-400 text-sm">{card.card_number}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400">
                          {card.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-white mt-1">{card.student_name}</p>
                      <p className="text-xs text-slate-400">Valid until: {card.valid_until}</p>
                    </div>

                    <button
                      onClick={() => setActiveQrModalData(card)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white text-xs font-semibold transition-all border border-indigo-500/30"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Inspect QR</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Certificates Section */}
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-base">Official Certificates Issued</h3>
                  <p className="text-xs text-slate-400">Bonafide, Study, Character & Transfer Certificates</p>
                </div>
                <Award className="w-5 h-5 text-amber-400" />
              </div>

              <div className="space-y-3">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="bg-slate-900/80 border border-slate-700 rounded-xl p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-400 text-sm">{cert.certificate_number}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400">
                          {cert.certificate_type}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-white mt-1">{cert.student_name}</p>
                      <p className="text-xs text-slate-400">Issued by: {cert.signatory}</p>
                    </div>

                    <button
                      onClick={() => notify('success', `Certificate PDF downloaded for ${cert.student_name}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 hover:text-white text-xs font-semibold transition-all"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: BULK IMPORT & OPERATIONS
         ===================================================================== */}
      {activeTab === 'bulk' && (
        <div className="space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Bulk Student Enrollment & Import Engine</h3>
                <p className="text-xs text-slate-400">
                  Upload collegiate Excel / CSV sheets. Features dry-run validation, duplicate detection and partial-success execution.
                </p>
              </div>
              <button
                onClick={() => notify('success', 'Standard Excel import template downloaded.')}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Download CSV Template</span>
              </button>
            </div>

            {/* Dry-run Summary Ribbon */}
            <div className="grid grid-cols-4 gap-3 bg-slate-900/60 p-4 rounded-xl border border-slate-700/50">
              <div>
                <span className="text-xs text-slate-400 block">Total Processed Rows</span>
                <span className="text-xl font-bold text-white">{bulkImportData.totalRows}</span>
              </div>
              <div>
                <span className="text-xs text-emerald-400 block">Valid Rows</span>
                <span className="text-xl font-bold text-emerald-400">{bulkImportData.validRows}</span>
              </div>
              <div>
                <span className="text-xs text-rose-400 block">Invalid Rows</span>
                <span className="text-xl font-bold text-rose-400">{bulkImportData.invalidRows}</span>
              </div>
              <div>
                <span className="text-xs text-amber-400 block">Status</span>
                <span className="text-sm font-bold text-amber-400">DRY-RUN READY</span>
              </div>
            </div>

            {/* Preview Datatable */}
            <div className="overflow-x-auto rounded-xl border border-slate-700/60">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Date of Birth</th>
                    <th className="py-2.5 px-3">Branch</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {bulkImportData.preview.map((p) => (
                    <tr key={p.row} className={p.status === 'INVALID' ? 'bg-rose-950/20' : ''}>
                      <td className="py-2 px-3 font-mono">{p.row}</td>
                      <td className="py-2 px-3 font-bold text-white">{p.name}</td>
                      <td className="py-2 px-3 text-slate-400">{p.dob || 'MISSING'}</td>
                      <td className="py-2 px-3 text-amber-300 font-mono">{p.branch}</td>
                      <td className="py-2 px-3 text-slate-300">{p.phone || 'MISSING'}</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded font-bold ${
                          p.status === 'VALID' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="primary"
                icon={Check}
                onClick={() => {
                  notify('success', `Imported ${bulkImportData.validRows} students cleanly! Rejected ${bulkImportData.invalidRows} row.`);
                }}
              >
                Execute Import ({bulkImportData.validRows} Valid Rows)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 6: SELF-SERVICE CORRECTIONS
         ===================================================================== */}
      {activeTab === 'corrections' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Student & Parent Correction Requests</h2>
              <p className="text-xs text-slate-400">
                Self-service updates for mobile numbers, address, and profile details with administrator approval.
              </p>
            </div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Field Name</th>
                    <th className="py-3 px-4">Current Value</th>
                    <th className="py-3 px-4">Requested Value</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {correctionRequests.map((cr) => (
                    <tr key={cr.id}>
                      <td className="py-3 px-4 font-bold text-white">{cr.student_name}</td>
                      <td className="py-3 px-4 font-mono text-amber-400">{cr.field_name}</td>
                      <td className="py-3 px-4 text-slate-400">{cr.current_value}</td>
                      <td className="py-3 px-4 text-emerald-400 font-bold">{cr.requested_value}</td>
                      <td className="py-3 px-4 text-slate-300 max-w-xs">{cr.reason}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${
                          cr.status === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {cr.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {cr.status === 'pending_review' && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleReviewCorrection(cr.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReviewCorrection(cr.id, 'rejected')}
                              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: 14-SECTION COMPREHENSIVE STUDENT PROFILE
         ===================================================================== */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-800/40">
              <div className="flex items-center gap-4">
                <img
                  src={selectedStudent.profile_photo_url}
                  alt={selectedStudent.full_name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-amber-500"
                />
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedStudent.full_name}</h2>
                  <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                    <span className="font-mono text-amber-300 font-semibold">{selectedStudent.admission_number}</span>
                    <span>•</span>
                    <span className="font-mono">{selectedStudent.roll_number}</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">{selectedStudent.branch_code}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Section Pills */}
            <div className="flex items-center gap-1.5 p-3 border-b border-slate-800 overflow-x-auto bg-slate-950/40 text-xs">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'personal', label: 'Personal & Contact' },
                { id: 'academic', label: 'Academic & Placement' },
                { id: 'guardians', label: 'Parents / Guardians' },
                { id: 'financial', label: 'Fees & Dues' },
                { id: 'attendance', label: 'Attendance Record' },
                { id: 'portal', label: 'Portal Access' },
              ].map((sec) => (
                <button
                  key={sec.id}
                  onClick={() => setProfileSection(sec.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold shrink-0 transition-colors ${
                    profileSection === sec.id
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>

            {/* Profile Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-sm flex-1">
              {profileSection === 'overview' && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                    <span className="text-xs text-slate-400 block">Admission Date</span>
                    <span className="font-bold text-white mt-1 block">{selectedStudent.admission_date}</span>
                  </div>
                  <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                    <span className="text-xs text-slate-400 block">Attendance Rate</span>
                    <span className="font-bold text-emerald-400 mt-1 block">{selectedStudent.attendance_percentage}</span>
                  </div>
                  <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                    <span className="text-xs text-slate-400 block">Fee Outstanding</span>
                    <span className="font-bold text-rose-400 mt-1 block">₹{selectedStudent.fee_balance.toLocaleString()}</span>
                  </div>
                  <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                    <span className="text-xs text-slate-400 block">Portal Login</span>
                    <span className="font-bold text-sky-400 mt-1 block uppercase">{selectedStudent.portal_status}</span>
                  </div>
                </div>
              )}

              {profileSection === 'personal' && (
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">Date of Birth:</span>
                    <span className="font-bold text-white">{selectedStudent.date_of_birth}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Blood Group:</span>
                    <span className="font-bold text-amber-400">{selectedStudent.blood_group}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Primary Contact Phone:</span>
                    <span className="font-bold text-white">{selectedStudent.primary_phone}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Emergency Phone:</span>
                    <span className="font-bold text-rose-300">{selectedStudent.emergency_contact}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Residential Address:</span>
                    <span className="text-slate-200">{selectedStudent.present_address}</span>
                  </div>
                </div>
              )}

              {profileSection === 'portal' && (
                <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white block">Student Portal Authentication</span>
                      <p className="text-xs text-slate-400">Controls student ability to log in to student dashboard</p>
                    </div>
                    <Button
                      size="sm"
                      variant={selectedStudent.portal_status === 'active' ? 'danger' : 'success'}
                      onClick={() => handleTogglePortalAccess(selectedStudent.id)}
                    >
                      {selectedStudent.portal_status === 'active' ? 'Suspend Access' : 'Reactivate Portal'}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-800 flex justify-end gap-3 bg-slate-950/40">
              <Button variant="outline" onClick={() => setSelectedStudent(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ENROLL NEW STUDENT
         ===================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Direct Student Enrollment</h2>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newStudentForm.first_name}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, first_name: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newStudentForm.last_name}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, last_name: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={newStudentForm.date_of_birth}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, date_of_birth: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">Gender</label>
                  <select
                    value={newStudentForm.gender}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, gender: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">Primary Contact Mobile *</label>
                  <input
                    type="tel"
                    required
                    value={newStudentForm.primary_phone}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, primary_phone: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 block mb-1 font-semibold">Stream / Branch</label>
                  <select
                    value={newStudentForm.branch_id}
                    onChange={(e) => setNewStudentForm({ ...newStudentForm, branch_id: Number(e.target.value) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value={1}>MPC (Mathematics, Physics, Chemistry)</option>
                    <option value={2}>BiPC (Biology, Physics, Chemistry)</option>
                    <option value={3}>MA (Mathematics, Arts)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <Button variant="outline" type="button" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  Enroll Student
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: QR CODE VERIFICATION INSPECTOR
         ===================================================================== */}
      {activeQrModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm p-6 text-center space-y-4 shadow-2xl">
            <h3 className="font-bold text-white text-base">ID Card QR Verification</h3>
            <div className="bg-white p-4 rounded-xl inline-block mx-auto">
              <QrCode className="w-36 h-36 text-slate-950" />
            </div>
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-bold text-white">{activeQrModalData.student_name}</p>
              <p className="font-mono text-amber-400">{activeQrModalData.card_number}</p>
              <p className="text-slate-400">Token: {activeQrModalData.qr_token}</p>
            </div>
            <Button variant="primary" className="w-full" onClick={() => setActiveQrModalData(null)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
