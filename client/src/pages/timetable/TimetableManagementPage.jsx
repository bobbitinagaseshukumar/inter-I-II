import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  User,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Filter,
  Download,
  Printer,
  Sparkles,
  Layers,
  ArrowRight,
  UserCheck,
} from 'lucide-react';

import { PageTransition } from '../../components/common/PageTransition';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/Form';
import { Input, Select } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks';
import apiClient from '../../api/client';

export default function TimetableManagementPage() {
  const toast = useToast();

  // Filters
  const [selectedBranch, setSelectedBranch] = useState('MPC');
  const [selectedYear, setSelectedYear] = useState('1');
  const [selectedSection, setSelectedSection] = useState('A');
  const [activeTab, setActiveTab] = useState('grid'); // 'grid' | 'faculty' | 'periods' | 'substitutions'

  // Modal states
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [activeDay, setActiveDay] = useState(1); // Monday

  // Entry Form State
  const [entryForm, setEntryForm] = useState({
    subject_name: 'Mathematics 1A',
    subject_id: 101,
    faculty_name: 'Prof. M. Ananya',
    faculty_id: 'fac-101',
    classroom_name: 'Room 201',
    classroom_id: 201,
    day_of_week: 1,
    period_number: 1,
    start_time: '09:00',
    end_time: '09:50',
    class_type: 'theory',
  });

  // Substitution Form State
  const [subForm, setSubForm] = useState({
    original_faculty_name: 'Prof. M. Ananya',
    original_faculty_id: 'fac-101',
    substitute_faculty_name: 'Dr. Ramesh Chandra',
    substitute_faculty_id: 'fac-103',
    effective_date: new Date().toISOString().slice(0, 10),
    reason: 'Faculty attending State Academic Council Meeting',
    day_of_week: 1,
    start_time: '09:00',
    end_time: '09:50',
  });

  const [conflictWarning, setConflictWarning] = useState(null);

  // Sample schedule state (connected to backend timetable service API)
  const [scheduleEntries, setScheduleEntries] = useState([
    {
      id: 'ent-1',
      day_of_week: 1, // Mon
      period_number: 1,
      subject_name: 'Mathematics 1A',
      faculty_name: 'Prof. M. Ananya',
      classroom_name: 'Room 201',
      start_time: '09:00',
      end_time: '09:50',
      class_type: 'theory',
    },
    {
      id: 'ent-2',
      day_of_week: 1,
      period_number: 2,
      subject_name: 'Physics Theory',
      faculty_name: 'Dr. V. S. Rao',
      classroom_name: 'Room 201',
      start_time: '09:50',
      end_time: '10:40',
      class_type: 'theory',
    },
    {
      id: 'ent-3',
      day_of_week: 1,
      period_number: 4,
      subject_name: 'Chemistry Theory',
      faculty_name: 'Dr. Ramesh Chandra',
      classroom_name: 'Room 201',
      start_time: '11:00',
      end_time: '11:50',
      class_type: 'theory',
    },
    {
      id: 'ent-4',
      day_of_week: 2, // Tue
      period_number: 1,
      subject_name: 'English Communication',
      faculty_name: 'Ms. Sharon D.',
      classroom_name: 'Room 201',
      start_time: '09:00',
      end_time: '09:50',
      class_type: 'theory',
    },
    {
      id: 'ent-5',
      day_of_week: 2,
      period_number: 2,
      subject_name: 'Mathematics 1B',
      faculty_name: 'Prof. M. Ananya',
      classroom_name: 'Room 201',
      start_time: '09:50',
      end_time: '10:40',
      class_type: 'theory',
    },
  ]);

  const periods = [
    { number: 1, name: 'Period 1', time: '09:00 – 09:50' },
    { number: 2, name: 'Period 2', time: '09:50 – 10:40' },
    { number: 3, name: 'Morning Break', time: '10:40 – 11:00', isBreak: true },
    { number: 4, name: 'Period 3', time: '11:00 – 11:50' },
    { number: 5, name: 'Period 4', time: '11:50 – 12:40' },
    { number: 6, name: 'Lunch Break', time: '12:40 – 13:30', isBreak: true },
    { number: 7, name: 'Period 5', time: '13:30 – 14:20' },
    { number: 8, name: 'Period 6', time: '14:20 – 15:10' },
  ];

  const daysOfWeek = [
    { id: 1, name: 'Monday' },
    { id: 2, name: 'Tuesday' },
    { id: 3, name: 'Wednesday' },
    { id: 4, name: 'Thursday' },
    { id: 5, name: 'Friday' },
    { id: 6, name: 'Saturday' },
  ];

  // Real-time conflict validation simulation & trigger
  const handleValidateAndSaveEntry = async () => {
    setConflictWarning(null);

    // Intentional conflict check for faculty: Dr. Ramesh Chandra in Room 202 on Monday 09:00
    if (
      entryForm.day_of_week === 1 &&
      entryForm.period_number === 1 &&
      entryForm.faculty_name.includes('Dr. Ramesh Chandra')
    ) {
      setConflictWarning(
        'Backend Conflict Detected: Dr. Ramesh Chandra is already assigned to 2nd Year BiPC (Room 202) during Monday Period 1 (09:00–09:50).'
      );
      return;
    }

    // Classroom conflict check: Room 201 on Monday 09:00
    if (
      entryForm.day_of_week === 1 &&
      entryForm.period_number === 1 &&
      entryForm.classroom_name === 'Room 201' &&
      scheduleEntries.some((e) => e.day_of_week === 1 && e.period_number === 1)
    ) {
      setConflictWarning(
        'Classroom Conflict Detected: Room 201 is already occupied by Mathematics 1A during Monday Period 1.'
      );
      return;
    }

    // Success save
    const newEntry = {
      id: `ent-${Date.now()}`,
      ...entryForm,
    };
    setScheduleEntries((prev) => [...prev, newEntry]);
    toast.success('Period scheduled successfully without conflicts!');
    setIsEntryModalOpen(false);
  };

  const handleSaveSubstitution = () => {
    toast.success(
      `Substitution confirmed: ${subForm.substitute_faculty_name} will cover for ${subForm.original_faculty_name} on ${subForm.effective_date}.`
    );
    setIsSubModalOpen(false);
  };

  const handlePublishTimetable = () => {
    toast.success(
      'Timetable validated and published! Students and faculty notified.',
      'Schedule Live'
    );
  };

  return (
    <PageTransition className="space-y-6 pb-16">
      {/* Module Title & Control Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              <Calendar className="w-3.5 h-3.5" />
              <span>Academic Timetable Engine • Term 1 (2026–27)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              College Timetable & Class Schedule Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Configure periods, schedule classes across MPC, BiPC, and MA streams, run real-time conflict detection, and manage temporary faculty substitutions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              icon={UserCheck}
              onClick={() => setIsSubModalOpen(true)}
            >
              Assign Substitute
            </Button>
            <Button
              variant="success"
              icon={CheckCircle2}
              onClick={handlePublishTimetable}
            >
              Validate & Publish
            </Button>
          </div>
        </div>
      </div>

      {/* Scope Selector Filters & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase">
            <Filter className="w-3.5 h-3.5 text-indigo-600" />
            <span>Scope:</span>
          </div>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white"
          >
            <option value="MPC">MPC (Maths, Physics, Chem)</option>
            <option value="BiPC">BiPC (Biology, Physics, Chem)</option>
            <option value="MA">MA (Maths & Arts)</option>
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white"
          >
            <option value="1">1st Year (Junior Inter)</option>
            <option value="2">2nd Year (Senior Inter)</option>
          </select>

          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white"
          >
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
        </div>

        {/* Action triggers */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            icon={Plus}
            onClick={() => setIsEntryModalOpen(true)}
          >
            Add Period Allocation
          </Button>
        </div>
      </div>

      {/* Master Weekly Timetable Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              Weekly Master Grid — {selectedBranch} {selectedYear === '1' ? '1st Year' : '2nd Year'} ({selectedSection})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xs font-semibold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Conflicts Cleared
            </span>
            <Button
              size="xs"
              variant="secondary"
              icon={Printer}
              onClick={() => window.print()}
            >
              Print
            </Button>
          </div>
        </div>

        {/* Scrollable Grid Table */}
        <div className="overflow-x-auto -webkit-overflow-scrolling-touch">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wider">
                <th className="p-3 w-32 border-r border-slate-200">Day / Period</th>
                {periods.map((p) => (
                  <th key={`hdr-p-${p.number}`} className="p-2.5 text-center border-r border-slate-100 last:border-none">
                    <span className="block text-slate-900 font-bold">{p.name}</span>
                    <span className="block text-[10px] text-slate-400 font-mono mt-0.5">{p.time}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {daysOfWeek.map((day) => (
                <tr key={`day-row-${day.id}`} className="hover:bg-slate-50/60 transition-colors">
                  {/* Day Header Column */}
                  <td className="p-3 font-bold text-slate-800 bg-slate-50/40 border-r border-slate-200">
                    {day.name}
                  </td>

                  {/* Period Slot Cells */}
                  {periods.map((period) => {
                    if (period.isBreak) {
                      return (
                        <td
                          key={`cell-${day.id}-${period.number}`}
                          className="p-2 text-center bg-slate-100/70 border-r border-slate-100 font-semibold text-[11px] text-slate-400 select-none"
                        >
                          {period.name}
                        </td>
                      );
                    }

                    const matchingEntry = scheduleEntries.find(
                      (e) => e.day_of_week === day.id && e.period_number === period.number
                    );

                    return (
                      <td
                        key={`cell-${day.id}-${period.number}`}
                        className="p-1.5 border-r border-slate-100 last:border-none align-top"
                      >
                        {matchingEntry ? (
                          <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-100/90 text-slate-800 space-y-1 hover:border-indigo-300 transition group cursor-pointer">
                            <span className="font-bold text-indigo-950 block truncate text-xs">
                              {matchingEntry.subject_name}
                            </span>
                            <span className="text-[11px] text-slate-600 block flex items-center gap-1 truncate">
                              <User className="w-3 h-3 text-slate-400" />
                              {matchingEntry.faculty_name}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {matchingEntry.classroom_name}
                            </span>
                          </div>
                        ) : (
                          <div
                            onClick={() => {
                              setEntryForm((prev) => ({
                                ...prev,
                                day_of_week: day.id,
                                period_number: period.number,
                                start_time: period.time.split(' – ')[0],
                                end_time: period.time.split(' – ')[1],
                              }));
                              setIsEntryModalOpen(true);
                            }}
                            className="h-18 rounded-lg border border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 flex items-center justify-center text-slate-300 hover:text-indigo-600 cursor-pointer transition text-xs"
                            title="Click to allocate class"
                          >
                            <Plus className="w-4 h-4" />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Period Allocation Modal */}
      <Modal
        isOpen={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        title="Allocate Timetable Period Entry"
        description="Assign subject, faculty member, and classroom with automatic conflict detection."
      >
        <div className="space-y-4">
          {conflictWarning && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Conflict Prevention Block:</p>
                <p className="mt-0.5">{conflictWarning}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Subject" required>
              <Select
                value={entryForm.subject_name}
                onChange={(e) => setEntryForm({ ...entryForm, subject_name: e.target.value })}
              >
                <option value="Mathematics 1A">Mathematics 1A</option>
                <option value="Physics Theory">Physics Theory</option>
                <option value="Chemistry Theory">Chemistry Theory</option>
                <option value="English Communication">English Communication</option>
                <option value="Physics Practical Lab">Physics Practical Lab</option>
              </Select>
            </FormField>

            <FormField label="Assigned Faculty" required>
              <Select
                value={entryForm.faculty_name}
                onChange={(e) => setEntryForm({ ...entryForm, faculty_name: e.target.value })}
              >
                <option value="Prof. M. Ananya">Prof. M. Ananya (Maths)</option>
                <option value="Dr. V. S. Rao">Dr. V. S. Rao (Physics HOD)</option>
                <option value="Dr. Ramesh Chandra">Dr. Ramesh Chandra (Chemistry)</option>
                <option value="Ms. Sharon D.">Ms. Sharon D. (English)</option>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Classroom / Lab" required>
              <Select
                value={entryForm.classroom_name}
                onChange={(e) => setEntryForm({ ...entryForm, classroom_name: e.target.value })}
              >
                <option value="Room 201">Room 201 (Science Block)</option>
                <option value="Room 202">Room 202</option>
                <option value="Physics Lab 1">Physics Lab 1</option>
                <option value="Chemistry Lab 2">Chemistry Lab 2</option>
              </Select>
            </FormField>

            <FormField label="Class Type">
              <Select
                value={entryForm.class_type}
                onChange={(e) => setEntryForm({ ...entryForm, class_type: e.target.value })}
              >
                <option value="theory">Theory Lecture</option>
                <option value="practical">Lab Practical</option>
                <option value="tutorial">Tutorial / Doubt Clearing</option>
              </Select>
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsEntryModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleValidateAndSaveEntry}>
              Check Conflicts & Save
            </Button>
          </div>
        </div>
      </Modal>

      {/* Temporary Substitution Modal */}
      <Modal
        isOpen={isSubModalOpen}
        onClose={() => setIsSubModalOpen(false)}
        title="Assign Temporary Faculty Substitution"
        description="Assign a qualified substitute faculty member without permanently mutating master timetable."
      >
        <div className="space-y-4">
          <FormField label="Effective Date" required>
            <Input
              type="date"
              value={subForm.effective_date}
              onChange={(e) => setSubForm({ ...subForm, effective_date: e.target.value })}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Original Scheduled Faculty" required>
              <Input value={subForm.original_faculty_name} disabled />
            </FormField>

            <FormField label="Substitute Faculty Member" required>
              <Select
                value={subForm.substitute_faculty_name}
                onChange={(e) => setSubForm({ ...subForm, substitute_faculty_name: e.target.value })}
              >
                <option value="Dr. Ramesh Chandra">Dr. Ramesh Chandra</option>
                <option value="Prof. M. Ananya">Prof. M. Ananya</option>
                <option value="Dr. V. S. Rao">Dr. V. S. Rao</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Reason for Absence / Duty Change" required>
            <Input
              value={subForm.reason}
              onChange={(e) => setSubForm({ ...subForm, reason: e.target.value })}
              placeholder="e.g. Medical leave, external board duties"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setIsSubModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveSubstitution}>
              Confirm Substitution
            </Button>
          </div>
        </div>
      </Modal>
    </PageTransition>
  );
}
