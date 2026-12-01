import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, Building, Plus, Edit3 } from 'lucide-react';
import apiClient from '../../api/client';
import { ChairmanHeader, ToastBanner } from './ChairmanShared';
import TimetableManagementPage from '../timetable/TimetableManagementPage';
import AcademicDocumentsPage from '../documents/AcademicDocumentsPage';

export const ChairmanAcademicOpsPage = ({ mode = 'subjects' }) => {
  const [notice, setNotice] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [branches, setBranches] = useState([]);
  const [studyYears, setStudyYears] = useState([]);

  const [showSubForm, setShowSubForm] = useState(false);
  const [subForm, setSubForm] = useState({
    id: null,
    code: '',
    name: '',
    subject_type: 'theory',
    branch_id: '',
    year_id: '',
    credits: 4,
    weekly_hours: 6,
    max_marks: 100,
    pass_marks: 35,
    syllabus_summary: '',
  });

  const [showRoomForm, setShowRoomForm] = useState(false);
  const [roomForm, setRoomForm] = useState({
    room_number: '',
    building_name: 'Academic Block A',
    room_type: 'Lecture Hall',
    capacity: 60,
  });

  const loadData = useCallback(async () => {
    const [subRes, roomRes, bRes, syRes] = await Promise.allSettled([
      apiClient.get('/academics/subjects'),
      apiClient.get('/academics/classrooms'),
      apiClient.get('/academics/branches'),
      apiClient.get('/academics/study-years'),
    ]);
    if (subRes.status === 'fulfilled') setSubjects(subRes.value?.data || []);
    if (roomRes.status === 'fulfilled') setClassrooms(roomRes.value?.data || []);
    if (bRes.status === 'fulfilled') setBranches(bRes.value?.data || []);
    if (syRes.status === 'fulfilled') setStudyYears(syRes.value?.data || []);
  }, []);

  useEffect(() => {
    if (mode === 'subjects' || mode === 'classrooms') loadData();
  }, [mode, loadData]);

  const handleSaveSubject = async (e) => {
    e.preventDefault();
    try {
      if (subForm.id) {
        await apiClient.patch(`/academics/subjects/${subForm.id}`, subForm);
        setNotice({ type: 'success', message: `Subject "${subForm.name}" updated.` });
      } else {
        await apiClient.post('/academics/subjects', subForm);
        setNotice({ type: 'success', message: `Subject "${subForm.name}" created.` });
      }
      setShowSubForm(false);
      setSubForm({ id: null, code: '', name: '', subject_type: 'theory', branch_id: '', year_id: '', credits: 4, weekly_hours: 6, max_marks: 100, pass_marks: 35, syllabus_summary: '' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to save subject.' });
    }
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/academics/classrooms', roomForm);
      setNotice({ type: 'success', message: `Classroom "${roomForm.room_number}" added.` });
      setShowRoomForm(false);
      setRoomForm({ room_number: '', building_name: 'Academic Block A', room_type: 'Lecture Hall', capacity: 60 });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Unable to add classroom.' });
    }
  };

  if (mode === 'timetables') {
    return (
      <div className="space-y-4">
        <ChairmanHeader eyebrow="Academic Operations • Part 9" title="Master Timetables & Weekly Schedules" subtitle="Inspect and govern faculty/section class schedules and period allocations across all branches." />
        <TimetableManagementPage />
      </div>
    );
  }

  if (mode === 'documents') {
    return (
      <div className="space-y-4">
        <ChairmanHeader eyebrow="Academic Operations • Part 9" title="Academic Documents, Notes & Homework Oversight" subtitle="Manage institutional syllabus PDFs, study materials, and classroom homework releases." />
        <AcademicDocumentsPage />
      </div>
    );
  }

  if (mode === 'classrooms') {
    return (
      <div className="space-y-6">
        <ChairmanHeader
          eyebrow="Academic Operations • Part 9"
          title="Classrooms, Labs & Physical Spaces"
          subtitle="Register lecture halls, science laboratories, and seating capacity for timetables and section mapping."
          actions={
            <button type="button" onClick={() => setShowRoomForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
              <Plus className="w-4 h-4" /> Add Classroom / Lab
            </button>
          }
        />
        <ToastBanner notice={notice} onClear={() => setNotice(null)} />

        {showRoomForm && (
          <form onSubmit={handleSaveRoom} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs items-end">
            <div><label className="font-semibold text-slate-700 block mb-1">Room No / Name *</label><input required placeholder="LH-104" value={roomForm.room_number} onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Building</label><input value={roomForm.building_name} onChange={(e) => setRoomForm({ ...roomForm, building_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Type</label>
              <select value={roomForm.room_type} onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option>Lecture Hall</option><option>Physics Lab</option><option>Chemistry Lab</option><option>Biology Lab</option><option>Computer Lab</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input type="number" min={10} value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })} className="w-24 px-3 py-2 rounded-lg border border-slate-200" />
              <button type="submit" className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save</button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {classrooms.map((rm) => (
            <div key={rm.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{rm.room_number}</span>
                <Building className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-sm font-bold text-slate-900 mt-2">{rm.building_name || 'Main Campus'}</div>
              <div className="text-xs text-slate-500 mt-0.5">{rm.room_type || 'Classroom'} • Capacity {rm.capacity || 60}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Academic Operations • Part 9"
        title="Subjects, Max Marks & Syllabus Registry"
        subtitle="Configure board and internal curriculum subjects with max marks, passing criteria, weekly hours, and syllabus overview."
        actions={
          <button
            type="button"
            onClick={() => {
              setSubForm({ id: null, code: '', name: '', subject_type: 'theory', branch_id: branches[0]?.id || '', year_id: studyYears[0]?.id || '', credits: 4, weekly_hours: 6, max_marks: 100, pass_marks: 35, syllabus_summary: '' });
              setShowSubForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        }
      />
      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {showSubForm && (
        <form onSubmit={handleSaveSubject} className="bg-white rounded-2xl border border-blue-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">{subForm.id ? 'Edit Subject' : 'Create Subject'}</h2>
            <button type="button" onClick={() => setShowSubForm(false)} className="text-slate-500">Cancel</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label className="font-semibold text-slate-700 block mb-1">Subject Code *</label><input required placeholder="MAT-101" value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Subject Name *</label><input required placeholder="Mathematics Paper-IA" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Branch</label>
              <select value={subForm.branch_id} onChange={(e) => setSubForm({ ...subForm, branch_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="">All Branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Type</label>
              <select value={subForm.subject_type} onChange={(e) => setSubForm({ ...subForm, subject_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white">
                <option value="theory">Theory</option><option value="practical">Practical / Lab</option><option value="integrated">Integrated</option>
              </select>
            </div>
            <div><label className="font-semibold text-slate-700 block mb-1">Max Marks</label><input type="number" value={subForm.max_marks} onChange={(e) => setSubForm({ ...subForm, max_marks: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Pass Marks</label><input type="number" value={subForm.pass_marks} onChange={(e) => setSubForm({ ...subForm, pass_marks: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Weekly Hours</label><input type="number" value={subForm.weekly_hours} onChange={(e) => setSubForm({ ...subForm, weekly_hours: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
            <div><label className="font-semibold text-slate-700 block mb-1">Syllabus Units / Summary</label><input value={subForm.syllabus_summary} onChange={(e) => setSubForm({ ...subForm, syllabus_summary: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200" /></div>
          </div>
          <div className="flex justify-end"><button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold">Save Subject</button></div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
            <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Subject Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Max / Pass Marks</th><th className="px-4 py-3 text-right">Edit</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subjects.map((sub) => (
              <tr key={sub.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-bold text-blue-700">{sub.code}</td>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  <div className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-slate-400" />{sub.name}</div>
                </td>
                <td className="px-4 py-3 uppercase text-slate-600">{sub.subject_type || 'theory'}</td>
                <td className="px-4 py-3 text-slate-700">{sub.max_marks ?? 100} / {sub.pass_marks ?? 35} ({sub.weekly_hours ?? 6}h/wk)</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setSubForm({
                        id: sub.id, code: sub.code || '', name: sub.name || '', subject_type: sub.subject_type || 'theory',
                        branch_id: sub.branch_id || '', year_id: sub.year_id || '', credits: sub.credits || 4,
                        weekly_hours: sub.weekly_hours || 6, max_marks: sub.max_marks || 100, pass_marks: sub.pass_marks || 35,
                        syllabus_summary: sub.syllabus_summary || '',
                      });
                      setShowSubForm(true);
                    }}
                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                  >
                    <Edit3 className="w-3 h-3 inline mr-1" />Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ChairmanAcademicOpsPage;
