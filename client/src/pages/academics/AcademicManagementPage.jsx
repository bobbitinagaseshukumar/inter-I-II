/**
 * Complete Academic Structure, Branch, Class, Section, Subject & Faculty Allocation System
 * Module 08: Centralized Academic Organization, Hierarchical Explorer, Curriculum & Workloads
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  Calendar,
  Building,
  BookOpen,
  Users,
  UserCheck,
  ChevronRight,
  ChevronDown,
  Plus,
  Check,
  X,
  AlertTriangle,
  Download,
  Search,
  Award,
  Sparkles,
  ArrowRight,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FolderTree,
  SlidersHorizontal,
  GraduationCap,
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

export default function AcademicManagementPage({ defaultTab = 'explorer' }) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);
  const [rolePerspective, setRolePerspective] = useState('admin'); // 'admin', 'coordinator', 'branch_head', 'faculty'
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState(null);

  // Tree expansion state
  const [expandedNodes, setExpandedNodes] = useState({
    'course-1': true,
    'branch-1': true,
    'branch-2': false,
    'branch-3': false,
    'section-1': true,
  });

  // Action Modals State
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [isAllocationModalOpen, setIsAllocationModalOpen] = useState(false);
  const [isClassroomModalOpen, setIsClassroomModalOpen] = useState(false);

  // Academic Years
  const [academicYears, setAcademicYears] = useState([
    {
      id: 1,
      code: 'AY-2026-2027',
      name: '2026-2027',
      start_date: '2026-06-01',
      end_date: '2027-04-30',
      is_current: true,
      status: 'active',
    },
    {
      id: 2,
      code: 'AY-2027-2028',
      name: '2027-2028',
      start_date: '2027-06-01',
      end_date: '2028-04-30',
      is_current: false,
      status: 'scheduled',
    },
  ]);

  // Branches
  const [branches, setBranches] = useState([
    {
      id: 1,
      code: 'MPC',
      name: 'MPC (Mathematics, Physics, Chemistry)',
      description: 'Physical sciences, engineering and computational track.',
      seat_capacity: 120,
      duration_years: 2,
      coordinator_name: 'Dr. G. V. Rao',
      status: 'active',
      sections_count: 2,
      enrolled_count: 114,
    },
    {
      id: 2,
      code: 'BiPC',
      name: 'BiPC (Biology, Physics, Chemistry)',
      description: 'Medical and biological sciences track.',
      seat_capacity: 120,
      duration_years: 2,
      coordinator_name: 'Dr. S. K. Lakshmi',
      status: 'active',
      sections_count: 2,
      enrolled_count: 108,
    },
    {
      id: 3,
      code: 'MA',
      name: 'MA (Mathematics, Arts)',
      description: 'Humanities, economics and social computational analytics.',
      seat_capacity: 60,
      duration_years: 2,
      coordinator_name: 'Prof. K. Venkatesh',
      status: 'active',
      sections_count: 1,
      enrolled_count: 42,
    },
  ]);

  // Sections
  const [sections, setSections] = useState([
    {
      id: 1,
      branch_id: 1,
      branch_code: 'MPC',
      year_name: '1st Year',
      name: 'Section A',
      code: 'MPC-1-A',
      max_capacity: 60,
      enrolled: 58,
      classroom: 'Room 101',
      class_teacher: 'Dr. G. V. Rao',
      status: 'active',
    },
    {
      id: 2,
      branch_id: 1,
      branch_code: 'MPC',
      year_name: '1st Year',
      name: 'Section B',
      code: 'MPC-1-B',
      max_capacity: 60,
      enrolled: 56,
      classroom: 'Room 102',
      class_teacher: 'Prof. R. Narayana',
      status: 'active',
    },
    {
      id: 3,
      branch_id: 2,
      branch_code: 'BiPC',
      year_name: '1st Year',
      name: 'Section A',
      code: 'BIPC-1-A',
      max_capacity: 60,
      enrolled: 54,
      classroom: 'Room 201',
      class_teacher: 'Dr. S. K. Lakshmi',
      status: 'active',
    },
    {
      id: 4,
      branch_id: 1,
      branch_code: 'MPC',
      year_name: '2nd Year',
      name: 'Section A',
      code: 'MPC-2-A',
      max_capacity: 60,
      enrolled: 52,
      classroom: 'Room 101',
      class_teacher: 'Dr. M. Srinivasan',
      status: 'active',
    },
    {
      id: 5,
      branch_id: 3,
      branch_code: 'MA',
      year_name: '1st Year',
      name: 'Section A',
      code: 'MA-1-A',
      max_capacity: 60,
      enrolled: 42,
      classroom: 'Room 202',
      class_teacher: 'Prof. K. Venkatesh',
      status: 'active',
    },
  ]);

  // Subjects
  const [subjects, setSubjects] = useState([
    { id: 1, branch_code: 'MPC', year_id: 1, code: 'MATH-1A', name: 'Mathematics 1A', category: 'Core', weekly_hours: 6, credits: 4, is_practical: false },
    { id: 2, branch_code: 'MPC', year_id: 1, code: 'PHY-1', name: 'Physics Theory 1', category: 'Core', weekly_hours: 4, credits: 4, is_practical: false },
    { id: 3, branch_code: 'MPC', year_id: 1, code: 'PHY-1-LAB', name: 'Physics Practical Lab 1', category: 'Practical', weekly_hours: 3, credits: 2, is_practical: true },
    { id: 4, branch_code: 'MPC', year_id: 1, code: 'CHEM-1', name: 'Chemistry Theory 1', category: 'Core', weekly_hours: 4, credits: 4, is_practical: false },
    { id: 5, branch_code: 'MPC', year_id: 1, code: 'ENG-1', name: 'General English 1', category: 'Language', weekly_hours: 4, credits: 3, is_practical: false },
    { id: 6, branch_code: 'BiPC', year_id: 1, code: 'BOT-1', name: 'Botany 1', category: 'Core', weekly_hours: 4, credits: 4, is_practical: false },
    { id: 7, branch_code: 'BiPC', year_id: 1, code: 'ZOO-1', name: 'Zoology 1', category: 'Core', weekly_hours: 4, credits: 4, is_practical: false },
  ]);

  // Allocations
  const [allocations, setAllocations] = useState([
    { id: 1, section_code: 'MPC-1-A', subject_code: 'MATH-1A', subject_name: 'Mathematics 1A', faculty_name: 'Dr. G. V. Rao', weekly_periods: 6, type: 'Theory' },
    { id: 2, section_code: 'MPC-1-A', subject_code: 'PHY-1', subject_name: 'Physics Theory 1', faculty_name: 'Prof. R. Narayana', weekly_periods: 4, type: 'Theory' },
    { id: 3, section_code: 'MPC-1-A', subject_code: 'PHY-1-LAB', subject_name: 'Physics Practical Lab 1', faculty_name: 'Prof. R. Narayana', weekly_periods: 3, type: 'Practical' },
    { id: 4, section_code: 'MPC-1-A', subject_code: 'CHEM-1', subject_name: 'Chemistry Theory 1', faculty_name: 'Dr. K. Anupama', weekly_periods: 4, type: 'Theory' },
    { id: 5, section_code: 'MPC-1-A', subject_code: 'ENG-1', subject_name: 'General English 1', faculty_name: 'Mrs. Mary Thomas', weekly_periods: 4, type: 'Theory' },
  ]);

  // Classrooms
  const [classrooms, setClassrooms] = useState([
    { id: 1, room_number: 'Room 101', building: 'Main Academic Block', floor: '1st Floor', capacity: 60, room_type: 'Classroom', equipment: 'Smart Board, Projector' },
    { id: 2, room_number: 'Room 102', building: 'Main Academic Block', floor: '1st Floor', capacity: 60, room_type: 'Classroom', equipment: 'Audio System, Projector' },
    { id: 3, room_number: 'Room 201', building: 'Main Academic Block', floor: '2nd Floor', capacity: 60, room_type: 'Classroom', equipment: 'Standard Board' },
    { id: 4, room_number: 'Physics Lab A', building: 'Science Complex', floor: 'Ground Floor', capacity: 40, room_type: 'Physics Lab', equipment: 'Spectrometers, Galvanometers' },
    { id: 5, room_number: 'Chemistry Lab B', building: 'Science Complex', floor: '1st Floor', capacity: 40, room_type: 'Chemistry Lab', equipment: 'Fume Hood, Burette Stations' },
    { id: 6, room_number: 'Biology Lab C', building: 'Science Complex', floor: '2nd Floor', capacity: 40, room_type: 'Biology Lab', equipment: 'Compound Microscopes, Specimen Trays' },
  ]);

  // Form states
  const [newBranchForm, setNewBranchForm] = useState({ code: '', name: '', capacity: 60, duration: 2, coordinator: '' });
  const [newSectionForm, setNewSectionForm] = useState({ branch_id: 1, year_id: 1, name: '', capacity: 60, classroom_id: 1, class_teacher: '' });
  const [newSubjectForm, setNewSubjectForm] = useState({ branch_code: 'MPC', year_id: 1, code: '', name: '', category: 'Core', weekly_hours: 4, is_practical: false });
  const [newAllocationForm, setNewAllocationForm] = useState({ section_code: 'MPC-1-A', subject_code: 'MATH-1A', faculty_name: '', weekly_periods: 4, type: 'Theory' });
  const [newRoomForm, setNewRoomForm] = useState({ room_number: '', building: 'Main Academic Block', floor: '1st Floor', capacity: 60, room_type: 'Classroom' });

  const notify = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const toggleNode = (nodeKey) => {
    setExpandedNodes((prev) => ({ ...prev, [nodeKey]: !prev[nodeKey] }));
  };

  // Metrics
  const metrics = useMemo(() => {
    const activeYear = academicYears.find((y) => y.is_current)?.name || '2026-2027';
    const totalBranches = branches.length;
    const totalSections = sections.length;
    const totalSubjects = subjects.length;
    const totalCapacity = sections.reduce((acc, s) => acc + s.max_capacity, 0);
    const totalEnrolled = sections.reduce((acc, s) => acc + s.enrolled, 0);
    const utilization = totalCapacity > 0 ? `${Math.round((totalEnrolled / totalCapacity) * 100)}%` : '0%';
    const sectionsWithoutTeacher = sections.filter((s) => !s.class_teacher).length;

    return {
      activeYear,
      totalBranches,
      totalSections,
      totalSubjects,
      totalEnrolled,
      utilization,
      sectionsWithoutTeacher,
    };
  }, [academicYears, branches, sections, subjects]);

  // Creation Handlers
  const handleCreateBranch = (e) => {
    e.preventDefault();
    if (!newBranchForm.code || !newBranchForm.name) {
      notify('error', 'Branch code and name are required.');
      return;
    }
    const newB = {
      id: branches.length + 1,
      code: newBranchForm.code.toUpperCase(),
      name: newBranchForm.name,
      description: 'Configured academic branch.',
      seat_capacity: Number(newBranchForm.capacity || 60),
      duration_years: Number(newBranchForm.duration || 2),
      coordinator_name: newBranchForm.coordinator || 'Unassigned',
      status: 'active',
      sections_count: 0,
      enrolled_count: 0,
    };
    setBranches([...branches, newB]);
    setIsBranchModalOpen(false);
    notify('success', `Created branch ${newB.code} successfully!`);
  };

  const handleCreateSection = (e) => {
    e.preventDefault();
    if (!newSectionForm.name) {
      notify('error', 'Section name is required.');
      return;
    }
    const branch = branches.find((b) => b.id === Number(newSectionForm.branch_id)) || branches[0];
    const secCode = `${branch.code}-${newSectionForm.year_id}-${newSectionForm.name.toUpperCase()}`;
    const newSec = {
      id: sections.length + 1,
      branch_id: branch.id,
      branch_code: branch.code,
      year_name: newSectionForm.year_id === 1 ? '1st Year' : '2nd Year',
      name: `Section ${newSectionForm.name.toUpperCase()}`,
      code: secCode,
      max_capacity: Number(newSectionForm.capacity || 60),
      enrolled: 0,
      classroom: 'Room 101',
      class_teacher: newSectionForm.class_teacher || 'Unassigned',
      status: 'active',
    };
    setSections([...sections, newSec]);
    setIsSectionModalOpen(false);
    notify('success', `Created section ${secCode} successfully!`);
  };

  const handleCreateSubject = (e) => {
    e.preventDefault();
    if (!newSubjectForm.code || !newSubjectForm.name) {
      notify('error', 'Subject code and name are required.');
      return;
    }
    const newSub = {
      id: subjects.length + 1,
      branch_code: newSubjectForm.branch_code,
      year_id: Number(newSubjectForm.year_id),
      code: newSubjectForm.code.toUpperCase(),
      name: newSubjectForm.name,
      category: newSubjectForm.category,
      weekly_hours: Number(newSubjectForm.weekly_hours || 4),
      credits: 4,
      is_practical: newSubjectForm.is_practical,
    };
    setSubjects([...subjects, newSub]);
    setIsSubjectModalOpen(false);
    notify('success', `Added subject ${newSub.code} successfully!`);
  };

  const handleCreateAllocation = (e) => {
    e.preventDefault();
    if (!newAllocationForm.faculty_name) {
      notify('error', 'Faculty member name is required.');
      return;
    }
    const sub = subjects.find((s) => s.code === newAllocationForm.subject_code);
    const newAlloc = {
      id: allocations.length + 1,
      section_code: newAllocationForm.section_code,
      subject_code: newAllocationForm.subject_code,
      subject_name: sub?.name || 'Subject',
      faculty_name: newAllocationForm.faculty_name,
      weekly_periods: Number(newAllocationForm.weekly_periods || 4),
      type: newAllocationForm.type,
    };
    setAllocations([...allocations, newAlloc]);
    setIsAllocationModalOpen(false);
    notify('success', `Allocated ${newAlloc.faculty_name} to teach ${newAlloc.subject_code} in ${newAlloc.section_code}!`);
  };

  const handleActivateYear = (yearId) => {
    setAcademicYears(
      academicYears.map((y) => ({
        ...y,
        is_current: y.id === yearId,
        status: y.id === yearId ? 'active' : y.status === 'active' ? 'completed' : y.status,
      }))
    );
    notify('success', `Activated academic year cycle!`);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 lg:p-8 space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm animate-fade-in ${
            notification.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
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

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
            <Layers className="w-4 h-4" />
            <span>Module 08 — Central Academic Foundation</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-white mt-1">
            Academic Structure & Configuration Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            The authoritative institutional organizational tree connecting courses, branches, study years, sections, subjects, classrooms & faculty workloads.
          </p>
        </div>

        {/* Perspective Switcher */}
        <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700/60 self-start lg:self-auto">
          <span className="text-xs text-slate-400 px-2 font-medium">View as:</span>
          {[
            { id: 'admin', label: 'Principal / Dean' },
            { id: 'coordinator', label: 'Academic Coordinator' },
            { id: 'branch_head', label: 'Branch Head' },
            { id: 'faculty', label: 'Faculty View' },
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
            <span className="text-xs text-slate-400 font-medium">Academic Year</span>
            <Calendar className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-black text-amber-300 mt-2">{metrics.activeYear}</p>
          <span className="text-[11px] text-emerald-400 font-medium">ACTIVE CYCLE</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Branches</span>
            <Layers className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black text-white mt-2">{metrics.totalBranches}</p>
          <span className="text-[11px] text-sky-400 font-medium">MPC, BiPC, MA</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Class Sections</span>
            <Users className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-black text-white mt-2">{metrics.totalSections}</p>
          <span className="text-[11px] text-indigo-400 font-medium">Across all streams</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Subjects Master</span>
            <BookOpen className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2">{metrics.totalSubjects}</p>
          <span className="text-[11px] text-emerald-400 font-medium">Theory & Practicals</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Capacity Utilization</span>
            <Building className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-black text-cyan-400 mt-2">{metrics.utilization}</p>
          <span className="text-[11px] text-slate-400">{metrics.totalEnrolled} active seats</span>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Faculty Coverage</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2">100%</p>
          <span className="text-[11px] text-emerald-400 font-medium">Zero unassigned classes</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
        {[
          { id: 'explorer', label: 'Hierarchical Visual Tree', icon: FolderTree },
          { id: 'years', label: 'Academic Years', icon: Calendar },
          { id: 'branches', label: 'Courses & Branches', icon: Layers },
          { id: 'sections', label: 'Sections & Capacities', icon: Users },
          { id: 'subjects', label: 'Subjects & Curriculum', icon: BookOpen },
          { id: 'allocations', label: 'Class & Faculty Allocations', icon: UserCheck },
          { id: 'classrooms', label: 'Classrooms & Labs', icon: Building },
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
          TAB 1: HIERARCHICAL VISUAL TREE EXPLORER
         ===================================================================== */}
      {activeTab === 'explorer' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tree Pane */}
          <div className="lg:col-span-2 bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-700/50 pb-3">
              <div>
                <h3 className="font-bold text-white text-base">College Academic Tree</h3>
                <p className="text-xs text-slate-400">Expand and collapse structural nodes to inspect classes and subjects</p>
              </div>
              <span className="text-xs font-mono text-amber-400 font-bold px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30">
                AY-2026-2027
              </span>
            </div>

            {/* Tree root */}
            <div className="space-y-3 text-sm">
              {/* Course Node */}
              <div className="border border-slate-700/60 rounded-xl overflow-hidden bg-slate-900/60">
                <button
                  onClick={() => toggleNode('course-1')}
                  className="w-full flex items-center justify-between p-3.5 bg-slate-800/80 hover:bg-slate-800 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5">
                    {expandedNodes['course-1'] ? (
                      <ChevronDown className="w-4 h-4 text-amber-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                    <GraduationCap className="w-4 h-4 text-amber-400" />
                    <span className="font-bold text-white">Intermediate Collegiate Program (INTER-COLLEGE)</span>
                  </div>
                  <span className="text-xs text-slate-400">2-Year Duration • 3 Branches</span>
                </button>

                {expandedNodes['course-1'] && (
                  <div className="p-3.5 space-y-3 pl-8">
                    {branches.map((b) => (
                      <div key={b.id} className="border border-slate-700/50 rounded-xl overflow-hidden bg-slate-900/80">
                        <button
                          onClick={() => toggleNode(`branch-${b.id}`)}
                          className="w-full flex items-center justify-between p-3 bg-slate-800/50 hover:bg-slate-800 transition-colors text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            {expandedNodes[`branch-${b.id}`] ? (
                              <ChevronDown className="w-4 h-4 text-sky-400" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400" />
                            )}
                            <Layers className="w-4 h-4 text-sky-400" />
                            <span className="font-bold text-slate-200">{b.name}</span>
                          </div>
                          <span className="text-xs text-slate-400 font-mono">
                            Coordinator: {b.coordinator_name}
                          </span>
                        </button>

                        {expandedNodes[`branch-${b.id}`] && (
                          <div className="p-3 space-y-2 pl-6">
                            {sections
                              .filter((s) => s.branch_id === b.id)
                              .map((sec) => (
                                <div
                                  key={sec.id}
                                  className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl flex items-center justify-between text-xs"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-amber-300">{sec.code}</span>
                                      <span className="text-slate-300 font-semibold">{sec.name}</span>
                                      <span className="text-slate-400">({sec.year_name})</span>
                                    </div>
                                    <p className="text-slate-400 mt-0.5">
                                      Class Teacher: <span className="text-white font-medium">{sec.class_teacher}</span> • Room: {sec.classroom}
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <span className="font-bold text-emerald-400">
                                      {sec.enrolled} / {sec.max_capacity} Students
                                    </span>
                                    <div className="w-24 bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1 ml-auto">
                                      <div
                                        className="bg-emerald-500 h-full"
                                        style={{ width: `${Math.round((sec.enrolled / sec.max_capacity) * 100)}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Inspection Panel */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-5">
            <h3 className="font-bold text-white text-base border-b border-slate-700/50 pb-3">
              Institutional Master Rules
            </h3>
            <div className="space-y-4 text-xs text-slate-300">
              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/50 space-y-1">
                <span className="font-bold text-amber-400 block">Single Active Academic Year</span>
                <p className="text-slate-400">
                  Only one academic year cycle is marked active for active student registration and daily attendance. Future years can be prepared safely in 'Scheduled' state.
                </p>
              </div>

              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/50 space-y-1">
                <span className="font-bold text-sky-400 block">Primary Class Teacher Enforced</span>
                <p className="text-slate-400">
                  Every section maintains exactly one primary class teacher responsible for student attendance, parent communication, and disciplinary records.
                </p>
              </div>

              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/50 space-y-1">
                <span className="font-bold text-emerald-400 block">Section Capacity Protection</span>
                <p className="text-slate-400">
                  Student admissions and placements cannot exceed section capacities (default 60 seats) without formal administrative capacity expansion.
                </p>
              </div>

              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/50 space-y-1">
                <span className="font-bold text-indigo-400 block">Weekly Faculty Workload Limit</span>
                <p className="text-slate-400">
                  Faculty assignments are capped at 24 teaching periods per week across all allocated sections and laboratory sessions.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: ACADEMIC YEARS MANAGEMENT
         ===================================================================== */}
      {activeTab === 'years' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Academic Year Cycles</h2>
              <p className="text-xs text-slate-400">Manage academic years, schedule upcoming batches, and close completed terms.</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsYearModalOpen(true)}>
              Schedule Academic Year
            </Button>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Cycle Code</th>
                  <th className="py-3 px-4">Academic Year</th>
                  <th className="py-3 px-4">Start Date</th>
                  <th className="py-3 px-4">End Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/40">
                {academicYears.map((ay) => (
                  <tr key={ay.id}>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">{ay.code}</td>
                    <td className="py-3 px-4 font-bold text-white text-sm">{ay.name}</td>
                    <td className="py-3 px-4 text-slate-300">{ay.start_date}</td>
                    <td className="py-3 px-4 text-slate-300">{ay.end_date}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                        ay.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      }`}>
                        {ay.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {ay.status !== 'active' && (
                        <button
                          onClick={() => handleActivateYear(ay.id)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                        >
                          Activate Cycle
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: COURSES & BRANCHES CONFIGURATION
         ===================================================================== */}
      {activeTab === 'branches' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Branches & Streams Master</h2>
              <p className="text-xs text-slate-400">Configure collegiate streams, intake capacities, and assign branch coordinators.</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsBranchModalOpen(true)}>
              Add New Branch
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {branches.map((b) => (
              <div key={b.id} className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-amber-400 uppercase">{b.code}</span>
                    <h3 className="font-bold text-white text-base mt-0.5">{b.name}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400">
                    {b.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{b.description}</p>
                <div className="pt-3 border-t border-slate-700/50 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Intake Capacity:</span>
                    <span className="font-bold text-white">{b.seat_capacity} Seats</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Duration:</span>
                    <span className="font-bold text-white">{b.duration_years} Years</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500 block">Branch Coordinator:</span>
                    <span className="font-bold text-amber-300">{b.coordinator_name}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: SECTIONS & CAPACITIES
         ===================================================================== */}
      {activeTab === 'sections' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Class Sections Master</h2>
              <p className="text-xs text-slate-400">Sections per branch, classroom assignments, class teachers, and seat meters.</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsSectionModalOpen(true)}>
              Create Section
            </Button>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Section Code</th>
                  <th className="py-3 px-4">Stream & Year</th>
                  <th className="py-3 px-4">Classroom</th>
                  <th className="py-3 px-4">Primary Class Teacher</th>
                  <th className="py-3 px-4">Enrollment Meter</th>
                  <th className="py-3 px-4 text-right">Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/40">
                {sections.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">{s.code}</td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-white">{s.name}</span>
                      <span className="text-slate-400 block">{s.branch_code} • {s.year_name}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-200">{s.classroom}</td>
                    <td className="py-3 px-4 text-emerald-300 font-medium">{s.class_teacher}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-slate-700 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full"
                            style={{ width: `${Math.round((s.enrolled / s.max_capacity) * 100)}%` }}
                          />
                        </div>
                        <span className="font-mono text-slate-300">{s.enrolled}/{s.max_capacity}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-white">{s.max_capacity} Seats</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: SUBJECTS & CURRICULUM
         ===================================================================== */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Subject Master Database</h2>
              <p className="text-xs text-slate-400">Theory and practical subjects, credits, and weekly period schedules.</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsSubjectModalOpen(true)}>
              Add Subject
            </Button>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Subject Code</th>
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Credits</th>
                  <th className="py-3 px-4">Weekly Hours</th>
                  <th className="py-3 px-4 text-right">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/40">
                {subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">{sub.code}</td>
                    <td className="py-3 px-4 font-bold text-white">{sub.name}</td>
                    <td className="py-3 px-4 font-mono text-sky-400">{sub.branch_code}</td>
                    <td className="py-3 px-4 text-slate-300">{sub.category}</td>
                    <td className="py-3 px-4 font-semibold text-slate-200">{sub.credits}</td>
                    <td className="py-3 px-4 font-mono text-emerald-400">{sub.weekly_hours} hrs/wk</td>
                    <td className="py-3 px-4 text-right">
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        sub.is_practical
                          ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {sub.is_practical ? 'PRACTICAL LAB' : 'THEORY'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 6: CLASS & FACULTY ALLOCATIONS
         ===================================================================== */}
      {activeTab === 'allocations' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Class-to-Faculty Subject Allocations</h2>
              <p className="text-xs text-slate-400">Weekly teaching period assignments and faculty workload monitoring (24 periods cap).</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsAllocationModalOpen(true)}>
              Allocate Subject to Class
            </Button>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Assigned Faculty</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Weekly Periods</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/40">
                {allocations.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">{a.section_code}</td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-white">{a.subject_name}</span>
                      <span className="text-slate-400 font-mono block text-[10px]">{a.subject_code}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-emerald-300">{a.faculty_name}</td>
                    <td className="py-3 px-4 text-slate-300 uppercase font-mono text-[10px]">{a.type}</td>
                    <td className="py-3 px-4 text-right font-bold text-white">{a.weekly_periods} Periods/Wk</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 7: CLASSROOMS & LABS
         ===================================================================== */}
      {activeTab === 'classrooms' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Classrooms & Laboratories Master</h2>
              <p className="text-xs text-slate-400">Configured classrooms, physics/chemistry/bio labs, and seminar halls.</p>
            </div>
            <Button variant="primary" icon={Plus} onClick={() => setIsClassroomModalOpen(true)}>
              Add Classroom / Lab
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {classrooms.map((r) => (
              <div key={r.id} className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-white text-base">{r.room_number}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400">
                    {r.room_type}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{r.building} • {r.floor}</p>
                <div className="pt-2 border-t border-slate-700/50 text-xs">
                  <span className="text-slate-500 block">Equipment:</span>
                  <span className="text-slate-200">{r.equipment}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ADD NEW BRANCH
         ===================================================================== */}
      {isBranchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Add Academic Branch</h3>
              <button onClick={() => setIsBranchModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBranch} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Branch Code * (e.g. MEC, CEC)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CEC"
                  value={newBranchForm.code}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, code: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Branch Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Commerce, Economics, Civics"
                  value={newBranchForm.name}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Total Intake Capacity</label>
                <input
                  type="number"
                  value={newBranchForm.capacity}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, capacity: Number(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Branch Coordinator</label>
                <input
                  type="text"
                  placeholder="e.g. Prof. R. K. Sharma"
                  value={newBranchForm.coordinator}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, coordinator: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" type="button" onClick={() => setIsBranchModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  Save Branch
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ADD NEW SECTION
         ===================================================================== */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Add Class Section</h3>
              <button onClick={() => setIsSectionModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSection} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Branch</label>
                <select
                  value={newSectionForm.branch_id}
                  onChange={(e) => setNewSectionForm({ ...newSectionForm, branch_id: Number(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Study Year</label>
                <select
                  value={newSectionForm.year_id}
                  onChange={(e) => setNewSectionForm({ ...newSectionForm, year_id: Number(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value={1}>1st Year</option>
                  <option value={2}>2nd Year</option>
                </select>
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Section Identifier * (e.g. A, B, C)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. C"
                  value={newSectionForm.name}
                  onChange={(e) => setNewSectionForm({ ...newSectionForm, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Primary Class Teacher</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. K. Anupama"
                  value={newSectionForm.class_teacher}
                  onChange={(e) => setNewSectionForm({ ...newSectionForm, class_teacher: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" type="button" onClick={() => setIsSectionModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  Create Section
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ALLOCATE SUBJECT TO CLASS
         ===================================================================== */}
      {isAllocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Allocate Subject to Section</h3>
              <button onClick={() => setIsAllocationModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAllocation} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Section</label>
                <select
                  value={newAllocationForm.section_code}
                  onChange={(e) => setNewAllocationForm({ ...newAllocationForm, section_code: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.code}>{s.code} ({s.branch_code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Subject</label>
                <select
                  value={newAllocationForm.subject_code}
                  onChange={(e) => setNewAllocationForm({ ...newAllocationForm, subject_code: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.code}>{sub.code} — {sub.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Assigned Faculty Member *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. G. V. Rao"
                  value={newAllocationForm.faculty_name}
                  onChange={(e) => setNewAllocationForm({ ...newAllocationForm, faculty_name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-semibold">Weekly Periods (Max 24 Load Limit)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={newAllocationForm.weekly_periods}
                  onChange={(e) => setNewAllocationForm({ ...newAllocationForm, weekly_periods: Number(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" type="button" onClick={() => setIsAllocationModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit">
                  Confirm Allocation
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
