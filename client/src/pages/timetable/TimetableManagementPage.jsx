import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar, Clock, Sparkles, CheckCircle2, AlertTriangle, AlertCircle,
  Plus, Edit2, Trash2, ArrowRightLeft, Shield, Check, RefreshCw, Eye,
  BookOpen, User, MapPin, Download, Printer, Layers, Filter, FileText,
  ChevronRight, Play, Sliders, History, Info, X
} from 'lucide-react';
import apiClient from '../../api/client';
import { useToast } from '../../hooks';

const DAYS_OF_WEEK = [
  { id: 1, name: 'Monday', short: 'Mon' },
  { id: 2, name: 'Tuesday', short: 'Tue' },
  { id: 3, name: 'Wednesday', short: 'Wed' },
  { id: 4, name: 'Thursday', short: 'Thu' },
  { id: 5, name: 'Friday', short: 'Fri' },
  { id: 6, name: 'Saturday', short: 'Sat' },
];

export default function TimetableManagementPage({ defaultTab = 'grid' }) {
  const toast = useToast();

  // Navigation Tabs
  // 'grid' | 'generator' | 'periods' | 'requirements' | 'versions'
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);

  // Loading States
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Core Data
  const [sections, setSections] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [workingSettings, setWorkingSettings] = useState({
    college_start_time: '09:00',
    college_end_time: '16:30',
    working_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    standard_period_minutes: 50,
    break_duration_minutes: 15,
    lunch_duration_minutes: 45,
    enable_zero_period: false,
    enable_practical_blocks: true,
  });

  // Section Specific Data
  const [scheduleData, setScheduleData] = useState({ entries: [], version: null });
  const [conflictsData, setConflictsData] = useState({ summary: {}, conflicts: [], unscheduled: [] });
  const [subjectRequirements, setSubjectRequirements] = useState([]);
  const [versionHistory, setVersionHistory] = useState([]);

  // Modals & Drawers
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState(null);
  const [periodForm, setPeriodForm] = useState({
    period_number: 1,
    name: 'Period 1',
    start_time: '09:00',
    end_time: '09:50',
    is_break: false,
    break_type: null,
  });

  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [editingReq, setEditingReq] = useState(null);
  const [reqForm, setReqForm] = useState({
    subject_id: '',
    faculty_id: '',
    weekly_periods_required: 4,
    consecutive_periods_required: 1,
    requires_lab: false,
    lab_id: '',
    preferred_classroom_id: '',
  });

  // Manual Move / Swap State
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [selectedEntryToMove, setSelectedEntryToMove] = useState(null);
  const [targetSlot, setTargetSlot] = useState({ day_of_week: 1, period_id: '', swapWithTarget: true });

  // Initial Load: Sections, Periods, Settings
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Fetch Section specific data when selectedSectionId changes
  useEffect(() => {
    if (selectedSectionId) {
      fetchSectionSchedule(selectedSectionId);
      fetchSectionRequirements(selectedSectionId);
      fetchSectionConflicts(selectedSectionId);
      fetchSectionVersions(selectedSectionId);
    }
  }, [selectedSectionId]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [secRes, perRes, setRes] = await Promise.all([
        apiClient.get('/timetables/sections'),
        apiClient.get('/timetables/periods'),
        apiClient.get('/timetables/working-settings'),
      ]);

      if (secRes.success && secRes.data?.length > 0) {
        setSections(secRes.data);
        setSelectedSectionId(secRes.data[0].id);
      }
      if (perRes.success && perRes.data) {
        setPeriods(perRes.data);
      }
      if (setRes.success && setRes.data) {
        setWorkingSettings(setRes.data);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load timetable base data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSectionSchedule = async (sectionId) => {
    try {
      const res = await apiClient.get(`/timetables/schedule/${sectionId}`);
      if (res.success && res.data) {
        setScheduleData(res.data);
      }
    } catch (err) {
      // Schedule may not exist yet
      setScheduleData({ entries: [], version: null });
    }
  };

  const fetchSectionRequirements = async (sectionId) => {
    try {
      const res = await apiClient.get(`/timetables/subject-requirements?sectionId=${sectionId}`);
      if (res.success && res.data) {
        setSubjectRequirements(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSectionConflicts = async (sectionId) => {
    try {
      const res = await apiClient.get(`/timetables/conflicts/${sectionId}`);
      if (res.success && res.data) {
        setConflictsData(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSectionVersions = async (sectionId) => {
    try {
      const res = await apiClient.get(`/timetables/versions/${sectionId}`);
      if (res.success && res.data) {
        setVersionHistory(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // 1. TRIGGER GENERATOR
  const handleGenerateTimetable = async () => {
    if (!selectedSectionId) {
      toast.warning('Please select a section to generate timetable.');
      return;
    }
    setGenerating(true);
    try {
      const res = await apiClient.post('/timetables/generate', {
        sectionId: selectedSectionId,
        maxIterations: 1000,
      });

      if (res.success) {
        toast.success(res.message || 'Timetable generated successfully!');
        await fetchSectionSchedule(selectedSectionId);
        await fetchSectionConflicts(selectedSectionId);
        await fetchSectionVersions(selectedSectionId);
        setActiveTab('grid');
      } else {
        toast.error(res.message || 'Generation completed with warnings.');
      }
    } catch (err) {
      toast.error(err.message || 'Timetable generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  // 2. MANUAL MOVE / SWAP
  const handleOpenMoveModal = (entry) => {
    setSelectedEntryToMove(entry);
    setTargetSlot({
      day_of_week: entry.day_of_week,
      period_id: entry.period_id,
      swapWithTarget: true,
    });
    setMoveModalOpen(true);
  };

  const handleExecuteMove = async () => {
    if (!selectedEntryToMove || !targetSlot.period_id) return;
    try {
      const res = await apiClient.post('/timetables/manual-move', {
        sectionId: selectedSectionId,
        sourceEntryId: selectedEntryToMove.id,
        targetDay: parseInt(targetSlot.day_of_week),
        targetPeriodId: parseInt(targetSlot.period_id),
        swapWithTarget: targetSlot.swapWithTarget,
      });

      if (res.success) {
        toast.success('Timetable slot adjusted successfully.');
        setMoveModalOpen(false);
        fetchSectionSchedule(selectedSectionId);
        fetchSectionConflicts(selectedSectionId);
      }
    } catch (err) {
      toast.error(err.message || 'Cannot move slot due to a scheduling clash.');
    }
  };

  // 3. PUBLISH TIMETABLE
  const handlePublishTimetable = async () => {
    if (!scheduleData.version?.id) {
      toast.warning('No timetable version available to publish.');
      return;
    }
    try {
      const res = await apiClient.post(`/timetables/publish/${selectedSectionId}`, {
        versionId: scheduleData.version.id,
        comments: 'Official published semester timetable by Principal & Chairman.',
      });

      if (res.success) {
        toast.success('Timetable published to all students and faculty!');
        fetchSectionSchedule(selectedSectionId);
        fetchSectionVersions(selectedSectionId);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to publish timetable.');
    }
  };

  // 4. PERIOD MANAGEMENT
  const handleSavePeriod = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/timetables/periods', periodForm);
      if (res.success) {
        toast.success('Period configuration saved.');
        setPeriodModalOpen(false);
        const perRes = await apiClient.get('/timetables/periods');
        if (perRes.success) setPeriods(perRes.data);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save period.');
    }
  };

  // 5. WORKING SETTINGS
  const handleSaveWorkingSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiClient.post('/timetables/working-settings', workingSettings);
      if (res.success) {
        toast.success('College working settings updated successfully.');
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update working settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  // 6. SAVE SUBJECT ALLOTMENT
  const handleSaveRequirement = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/timetables/subject-requirements', {
        ...reqForm,
        section_id: selectedSectionId,
      });
      if (res.success) {
        toast.success('Subject requirement saved.');
        setReqModalOpen(false);
        fetchSectionRequirements(selectedSectionId);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save subject requirement.');
    }
  };

  // Build grid map: gridMap[day][periodId] = entry
  const gridMap = useMemo(() => {
    const map = {};
    DAYS_OF_WEEK.forEach((d) => {
      map[d.id] = {};
    });

    (scheduleData.entries || []).forEach((entry) => {
      if (map[entry.day_of_week]) {
        map[entry.day_of_week][entry.period_id] = entry;
      }
    });
    return map;
  }, [scheduleData.entries]);

  const activeSection = sections.find((s) => s.id === parseInt(selectedSectionId));

  return (
    <div className="min-h-screen bg-white text-slate-800 p-4 md:p-8">
      {/* Header Bar */}
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-200 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                Principal & Super-Admin Console
              </span>
              {scheduleData.version && (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  scheduleData.version.status === 'published'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}>
                  {scheduleData.version.status.toUpperCase()} v{scheduleData.version.version_number}
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Academic Timetable & Scheduling Center
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Automated constraint-based timetable generator, conflict preventer, and working period builder.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleGenerateTimetable}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Generating Timetable...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Generate Timetable
                </>
              )}
            </button>

            {scheduleData.version && scheduleData.version.status !== 'published' && (
              <button
                onClick={handlePublishTimetable}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg shadow-sm transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                Publish Timetable
              </button>
            )}

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium rounded-lg shadow-sm transition"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              Print
            </button>
          </div>
        </div>

        {/* Section Selector & Tabs Bar */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div className="flex items-center gap-3">
            <Layers className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-semibold text-slate-700">Select Section:</span>
            <select
              value={selectedSectionId || ''}
              onChange={(e) => setSelectedSectionId(parseInt(e.target.value))}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.branch_name} - {sec.year_name} (Section {sec.name})
                </option>
              ))}
            </select>
            {activeSection && (
              <span className="text-xs text-slate-500 hidden sm:inline">
                Academic Year 2026-27 • Semester 1
              </span>
            )}
          </div>

          {/* Tab Navigation */}
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'grid', label: 'Visual Timetable Grid', icon: Calendar },
              { id: 'generator', label: 'AI Generator & Conflicts', icon: Sparkles },
              { id: 'periods', label: 'Working Hours & Periods', icon: Clock },
              { id: 'requirements', label: 'Subject Allotment', icon: BookOpen },
              { id: 'versions', label: 'Version History', icon: History },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conflict Warning Alert if hard conflicts exist */}
        {conflictsData.conflicts && conflictsData.conflicts.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div className="flex-1 text-sm">
              <span className="font-bold text-amber-900">
                {conflictsData.conflicts.length} Timetable Clashes Detected:
              </span>{' '}
              <span className="text-amber-800">
                Some slots have faculty or room double-bookings. Switch to the AI Generator or Manual Editor tab to resolve them.
              </span>
            </div>
            <button
              onClick={() => setActiveTab('generator')}
              className="text-xs font-semibold text-amber-900 underline hover:text-amber-700"
            >
              Review Conflicts &rarr;
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 1: VISUAL TIMETABLE GRID & MANUAL EDITOR             */}
        {/* ========================================================= */}
        {activeTab === 'grid' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {activeSection ? `${activeSection.branch_name} - ${activeSection.year_name} (Sec ${activeSection.name})` : 'Class Schedule'}
                </h2>
                <p className="text-xs text-slate-500">
                  Click on any scheduled class slot to move, swap, or reassign without introducing clashing conflicts.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-blue-100 border border-blue-300"></span> Theory Lecture
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-purple-100 border border-purple-300"></span> Practical Lab
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-100 border border-slate-300"></span> Break / Interval
                </span>
              </div>
            </div>

            {/* Timetable Table Grid */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-sm bg-white">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-3.5 text-xs font-bold text-slate-700 uppercase tracking-wider w-28 border-r border-slate-200">
                      Day / Period
                    </th>
                    {periods.map((period) => (
                      <th
                        key={period.id}
                        className={`p-3.5 text-center border-r border-slate-200 last:border-r-0 ${
                          period.is_break ? 'bg-amber-50/50 w-24' : 'min-w-[130px]'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-800">{period.name}</div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {period.start_time.slice(0, 5)} - {period.end_time.slice(0, 5)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {DAYS_OF_WEEK.map((day) => (
                    <tr key={day.id} className="hover:bg-slate-50/40 transition">
                      <td className="p-3.5 font-bold text-sm text-slate-900 bg-slate-50/80 border-r border-slate-200">
                        {day.name}
                      </td>
                      {periods.map((period) => {
                        if (period.is_break) {
                          return (
                            <td
                              key={period.id}
                              className="p-2 text-center bg-slate-100/70 border-r border-slate-200 text-slate-400 font-semibold text-[11px] uppercase tracking-wider select-none"
                            >
                              {period.name}
                            </td>
                          );
                        }

                        const entry = gridMap[day.id]?.[period.id];

                        if (!entry) {
                          return (
                            <td
                              key={period.id}
                              className="p-2 text-center border-r border-slate-200 group relative hover:bg-blue-50/30 transition cursor-pointer"
                              onClick={() => {
                                setTargetSlot({ day_of_week: day.id, period_id: period.id, swapWithTarget: false });
                                toast.info(`Selected empty slot: ${day.name} at ${period.name}. Use slot editor to assign.`);
                              }}
                            >
                              <div className="h-16 flex items-center justify-center border-2 border-dashed border-slate-200 rounded-lg group-hover:border-blue-400">
                                <span className="text-xs text-slate-300 font-medium group-hover:text-blue-500">
                                  + Empty
                                </span>
                              </div>
                            </td>
                          );
                        }

                        const isLab = entry.class_type === 'practical' || entry.lab_name;

                        return (
                          <td
                            key={period.id}
                            className="p-2 border-r border-slate-200 cursor-pointer"
                            onClick={() => handleOpenMoveModal(entry)}
                          >
                            <div
                              className={`p-2.5 rounded-lg border transition shadow-xs hover:shadow-md ${
                                isLab
                                  ? 'bg-purple-50/70 border-purple-200 hover:border-purple-400 text-purple-950'
                                  : 'bg-blue-50/70 border-blue-200 hover:border-blue-400 text-blue-950'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-xs truncate" title={entry.subject_name}>
                                  {entry.subject_code || entry.subject_name}
                                </span>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  isLab ? 'bg-purple-200 text-purple-800' : 'bg-blue-200 text-blue-800'
                                }`}>
                                  {isLab ? 'LAB' : 'THEORY'}
                                </span>
                              </div>

                              <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-600 truncate">
                                <User className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{entry.faculty_name}</span>
                              </div>

                              <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 truncate">
                                <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{entry.lab_name || entry.classroom_name || 'Room 101'}</span>
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Timetable Footer Controls */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-500">
                Total teaching periods scheduled:{' '}
                <strong className="text-slate-800">{scheduleData.entries?.length || 0}</strong>
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => fetchSectionSchedule(selectedSectionId)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Grid
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: AI TIMETABLE GENERATION & CONFLICT DASHBOARD       */}
        {/* ========================================================= */}
        {activeTab === 'generator' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Generation Control Card */}
              <div className="md:col-span-1 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Constraint-Satisfaction Engine</h3>
                    <p className="text-xs text-slate-500">MRV + Forward Checking + Backtracking</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-600 border-y border-slate-100 py-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Zero Faculty Double-Bookings</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Zero Section Clashes</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Lab 2-Period Consecutive Blocks</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Dedicated Physics/Chemistry/CS Lab Verification</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Max Daily Faculty Workload Limits</span>
                  </div>
                </div>

                <button
                  onClick={handleGenerateTimetable}
                  disabled={generating}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  {generating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Computing Optimal Timetable...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Generate Timetable for Section
                    </>
                  )}
                </button>
              </div>

              {/* Status and Conflict Summary */}
              <div className="md:col-span-2 space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 text-sm">Engine Validation & Conflict Insights</h3>
                    <span className="text-xs text-slate-500">Live section analysis</span>
                  </div>

                  {conflictsData.conflicts && conflictsData.conflicts.length > 0 ? (
                    <div className="space-y-3">
                      {conflictsData.conflicts.map((conf, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3"
                        >
                          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                          <div className="space-y-1 text-xs">
                            <div className="font-bold text-red-900">
                              {conf.conflict_type.replace(/_/g, ' ').toUpperCase()}: {conf.description}
                            </div>
                            <div className="text-red-700">
                              <strong>Suggested Solution:</strong> {conf.suggested_resolution || 'Reassign faculty or move to a free period slot.'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-4">
                      <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                      <div>
                        <h4 className="font-bold text-emerald-900 text-sm">Timetable is Conflict-Free!</h4>
                        <p className="text-xs text-emerald-700 mt-0.5">
                          All hard constraints satisfied. Zero overlapping faculty, zero room collisions, and proper lab block allocations.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Unscheduled Subject Requirements */}
                  {conflictsData.unscheduled && conflictsData.unscheduled.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase">
                        Unscheduled Subject Hours ({conflictsData.unscheduled.length})
                      </h4>
                      <div className="space-y-2">
                        {conflictsData.unscheduled.map((u, i) => (
                          <div key={i} className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between">
                            <span>
                              <strong>{u.subject_name}</strong>: {u.unallocated_periods} periods could not be placed ({u.reason})
                            </span>
                            <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                              Deficit
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: WORKING HOURS & PERIOD BUILDER                     */}
        {/* ========================================================= */}
        {activeTab === 'periods' && (
          <div className="space-y-6">
            {/* Working Time Settings Form */}
            <form onSubmit={handleSaveWorkingSettings} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">College Daily Operational Timeline</h3>
                  <p className="text-xs text-slate-500">Master working hours and duration constraints</p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save College Timings'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">College Opening Time</label>
                  <input
                    type="time"
                    value={workingSettings.college_start_time}
                    onChange={(e) => setWorkingSettings({ ...workingSettings, college_start_time: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">College Closing Time</label>
                  <input
                    type="time"
                    value={workingSettings.college_end_time}
                    onChange={(e) => setWorkingSettings({ ...workingSettings, college_end_time: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Standard Period Duration (min)</label>
                  <input
                    type="number"
                    value={workingSettings.standard_period_minutes}
                    onChange={(e) => setWorkingSettings({ ...workingSettings, standard_period_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                    min="30"
                    max="90"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lunch Break (min)</label>
                  <input
                    type="number"
                    value={workingSettings.lunch_duration_minutes}
                    onChange={(e) => setWorkingSettings({ ...workingSettings, lunch_duration_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                    min="20"
                    max="90"
                    required
                  />
                </div>
              </div>
            </form>

            {/* Periods Visual Builder */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Configured College Periods</h3>
                  <p className="text-xs text-slate-500">Periods order, morning assembly, interval, and lunch breaks</p>
                </div>
                <button
                  onClick={() => {
                    setEditingPeriod(null);
                    setPeriodForm({
                      period_number: periods.length + 1,
                      name: `Period ${periods.length + 1}`,
                      start_time: '14:00',
                      end_time: '14:50',
                      is_break: false,
                      break_type: null,
                    });
                    setPeriodModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Period Slot
                </button>
              </div>

              {/* Period Timeline List */}
              <div className="space-y-2">
                {periods.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between p-3 rounded-lg border text-xs ${
                      p.is_break
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                        p.is_break ? 'bg-amber-200 text-amber-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {p.period_number}
                      </span>
                      <div>
                        <span className="font-bold text-slate-900">{p.name}</span>
                        {p.is_break && (
                          <span className="ml-2 px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-bold text-[10px]">
                            {p.break_type?.toUpperCase() || 'BREAK'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono text-slate-600">
                        {p.start_time.slice(0, 5)} &rarr; {p.end_time.slice(0, 5)}
                      </span>
                      <button
                        onClick={() => {
                          setEditingPeriod(p);
                          setPeriodForm({
                            period_number: p.period_number,
                            name: p.name,
                            start_time: p.start_time.slice(0, 5),
                            end_time: p.end_time.slice(0, 5),
                            is_break: p.is_break,
                            break_type: p.break_type,
                          });
                          setPeriodModalOpen(true);
                        }}
                        className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-slate-900"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: SUBJECT PERIOD ALLOTMENT (REQUIREMENTS)            */}
        {/* ========================================================= */}
        {activeTab === 'requirements' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Section Subject Allotments & Workload Constraints
                </h3>
                <p className="text-xs text-slate-500">
                  Weekly period requirements, lab block lengths, and assigned faculty for {activeSection?.branch_name} Section {activeSection?.name}
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingReq(null);
                  setReqForm({
                    subject_id: '',
                    faculty_id: '',
                    weekly_periods_required: 4,
                    consecutive_periods_required: 1,
                    requires_lab: false,
                    lab_id: '',
                    preferred_classroom_id: '',
                  });
                  setReqModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subject Allotment
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <th className="p-3">Subject</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Assigned Faculty</th>
                    <th className="p-3">Weekly Periods</th>
                    <th className="p-3">Block Length</th>
                    <th className="p-3">Room / Lab</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {subjectRequirements.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="p-3 font-semibold text-slate-900">
                        {req.subject_name} ({req.subject_code})
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          req.requires_lab ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {req.requires_lab ? 'Lab Practical' : 'Theory'}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-slate-700">{req.faculty_name}</td>
                      <td className="p-3 font-bold text-slate-900">{req.weekly_periods_required} periods / wk</td>
                      <td className="p-3 text-slate-600">{req.consecutive_periods_required} consecutive</td>
                      <td className="p-3 text-slate-600">{req.lab_name || req.classroom_name || 'Standard Classroom'}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => {
                            setEditingReq(req);
                            setReqForm({
                              subject_id: req.subject_id,
                              faculty_id: req.faculty_id,
                              weekly_periods_required: req.weekly_periods_required,
                              consecutive_periods_required: req.consecutive_periods_required,
                              requires_lab: req.requires_lab,
                              lab_id: req.lab_id || '',
                              preferred_classroom_id: req.preferred_classroom_id || '',
                            });
                            setReqModalOpen(true);
                          }}
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                  {subjectRequirements.length === 0 && (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">
                        No subject allocations found for this section. Click &ldquo;Add Subject Allotment&rdquo; to configure.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: TIMETABLE VERSION HISTORY                          */}
        {/* ========================================================= */}
        {activeTab === 'versions' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Timetable Snapshots & Publishing Audit</h3>
                <p className="text-xs text-slate-500">Historical versions, principal approvals, and rollbacks</p>
              </div>
            </div>

            <div className="space-y-3">
              {versionHistory.map((ver) => (
                <div
                  key={ver.id}
                  className="p-4 bg-white border border-slate-200 rounded-xl shadow-sm flex items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">Version {ver.version_number}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ver.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}>
                        {ver.status.toUpperCase()}
                      </span>
                      {ver.is_active && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600">
                      {ver.notes || 'Automated timetable generation algorithm release.'}
                    </p>
                    <div className="text-[11px] text-slate-400 flex items-center gap-4">
                      <span>Created by: {ver.generated_by_name || 'System Admin'}</span>
                      <span>Date: {new Date(ver.created_at).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {ver.status !== 'published' && (
                      <button
                        onClick={async () => {
                          try {
                            await apiClient.post(`/timetables/publish/${selectedSectionId}`, {
                              versionId: ver.id,
                              comments: 'Approved and published version.',
                            });
                            toast.success(`Version ${ver.version_number} published!`);
                            fetchSectionVersions(selectedSectionId);
                            fetchSectionSchedule(selectedSectionId);
                          } catch (err) {
                            toast.error(err.message || 'Failed to activate version.');
                          }
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg"
                      >
                        Publish This
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {versionHistory.length === 0 && (
                <div className="p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                  No versions saved yet. Run the AI Timetable Generator to create Version 1.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: MANUAL MOVE / SWAP SLOT                            */}
        {/* ========================================================= */}
        {moveModalOpen && selectedEntryToMove && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">Move / Swap Timetable Slot</h3>
                <button
                  onClick={() => setMoveModalOpen(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs space-y-1">
                <div className="font-bold text-blue-900">
                  {selectedEntryToMove.subject_name} ({selectedEntryToMove.faculty_name})
                </div>
                <div className="text-blue-700">
                  Current Slot: {DAYS_OF_WEEK.find((d) => d.id === selectedEntryToMove.day_of_week)?.name} • Period {selectedEntryToMove.period_number}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Day</label>
                  <select
                    value={targetSlot.day_of_week}
                    onChange={(e) => setTargetSlot({ ...targetSlot, day_of_week: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Period</label>
                  <select
                    value={targetSlot.period_id}
                    onChange={(e) => setTargetSlot({ ...targetSlot, period_id: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="">Select Target Period</option>
                    {periods
                      .filter((p) => !p.is_break)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.start_time.slice(0, 5)} - {p.end_time.slice(0, 5)})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="swapCheckbox"
                    checked={targetSlot.swapWithTarget}
                    onChange={(e) => setTargetSlot({ ...targetSlot, swapWithTarget: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="swapCheckbox" className="font-medium text-slate-700 cursor-pointer">
                    Swap with existing class if slot is occupied
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMoveModalOpen(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteMove}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Confirm Slot Change
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: ADD / EDIT PERIOD                                  */}
        {/* ========================================================= */}
        {periodModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSavePeriod}
              className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingPeriod ? 'Edit Period Slot' : 'Add New Period Slot'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPeriodModalOpen(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Period Number</label>
                  <input
                    type="number"
                    value={periodForm.period_number}
                    onChange={(e) => setPeriodForm({ ...periodForm, period_number: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Period Name</label>
                  <input
                    type="text"
                    value={periodForm.name}
                    onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    placeholder="e.g. Period 1, Morning Assembly, Lunch Break"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                    <input
                      type="time"
                      value={periodForm.start_time}
                      onChange={(e) => setPeriodForm({ ...periodForm, start_time: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">End Time</label>
                    <input
                      type="time"
                      value={periodForm.end_time}
                      onChange={(e) => setPeriodForm({ ...periodForm, end_time: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isBreakCheck"
                    checked={periodForm.is_break}
                    onChange={(e) => setPeriodForm({ ...periodForm, is_break: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="isBreakCheck" className="font-medium text-slate-700 cursor-pointer">
                    This is a Non-Teaching Break / Assembly
                  </label>
                </div>

                {periodForm.is_break && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Break Category</label>
                    <select
                      value={periodForm.break_type || ''}
                      onChange={(e) => setPeriodForm({ ...periodForm, break_type: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value="interval">Short Interval</option>
                      <option value="lunch">Lunch Break</option>
                      <option value="assembly">Morning Assembly</option>
                      <option value="other">Other Activity</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPeriodModalOpen(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Save Period
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
