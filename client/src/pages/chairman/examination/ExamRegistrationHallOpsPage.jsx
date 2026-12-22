import React, { useState, useEffect, useCallback } from 'react';
import { UserCheck, Ticket, ClipboardCheck, Printer } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function ExamRegistrationHallOpsPage({ mode = 'registrations' }) {
  const toast = useToast();
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [schedules, setSchedules] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [registrations, setRegistrations] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [previewTicket, setPreviewTicket] = useState(null);
  const [attMarks, setAttMarks] = useState({});

  const loadExams = useCallback(async () => {
    try {
      const exRes = await apiClient.get('/examinations/v2/exams');
      const list = exRes.data?.data || exRes.data || [];
      setExams(list);
      if (!selectedExamId && list[0]?.id) setSelectedExamId(String(list[0].id));
    } catch {
      toast.error('Failed to load examinations');
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const loadExamData = useCallback(async () => {
    if (!selectedExamId) return;
    try {
      const [regRes, schRes] = await Promise.all([
        apiClient.get('/examinations/v2/registrations', { params: { examinationId: selectedExamId } }),
        apiClient.get('/examinations/v2/schedule', { params: { examinationId: selectedExamId } }),
      ]);
      const rList = regRes.data?.data || regRes.data || [];
      const sList = schRes.data?.data || schRes.data || [];
      setRegistrations(rList);
      setSchedules(sList);
      if (!selectedSubjectId && sList[0]?.id) setSelectedSubjectId(String(sList[0].id));
      const initAtt = {};
      for (const r of rList) initAtt[r.student_id] = 'present';
      setAttMarks(initAtt);
    } catch {
      /* ignore */
    }
  }, [selectedExamId]);

  useEffect(() => {
    loadExamData();
  }, [loadExamData]);

  const autoRegisterEligible = async () => {
    try {
      const res = await apiClient.post('/examinations/v2/registrations', { examinationId: Number(selectedExamId), mode: 'AUTO_ELIGIBLE' });
      const d = res.data?.data;
      toast.success(`Registered ${d?.registeredCount || 0} eligible student(s); ${d?.ineligibleCount || 0} flagged below attendance policy.`);
      loadExamData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Registration failed');
    }
  };

  const generateAllHallTickets = async (studentId = null) => {
    try {
      const res = await apiClient.post(`/examinations/v2/exams/${selectedExamId}/hall-tickets`, { studentId: studentId || undefined });
      const list = res.data?.data || res.data || [];
      setTickets(list);
      if (list[0]) setPreviewTicket(list[0]);
      toast.success(`Generated ${list.length} verifiable Hall Ticket(s)`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not generate hall tickets');
    }
  };

  const saveExamAttendance = async () => {
    if (!selectedSubjectId) return toast.error('Select an exam subject schedule');
    try {
      await apiClient.post('/examinations/v2/exam-attendance', {
        examinationSubjectId: Number(selectedSubjectId),
        records: registrations.filter((r) => r.registration_status === 'registered').map((r) => ({
          studentId: r.student_id,
          attendanceStatus: attMarks[r.student_id] || 'present',
          answerSheetStatus: (attMarks[r.student_id] || 'present') === 'absent' ? 'not_submitted' : 'collected',
        })),
      });
      toast.success('Examination-session attendance saved cleanly');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save examination attendance');
    }
  };

  const reviewEligibility = async (registrationId, eligibilityStatus) => {
    const reason = window.prompt(`Enter audit reason to mark student "${eligibilityStatus}":`);
    if (!reason || reason.trim().length < 3) return toast.error('A valid review reason is required');
    try {
      await apiClient.patch(`/examinations/v2/registrations/${registrationId}/eligibility`, { eligibilityStatus, reason: reason.trim() });
      toast.success(`Eligibility updated to ${eligibilityStatus}`);
      loadExamData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Eligibility review failed');
    }
  };

  const titles = {
    registrations: 'Student Examination Eligibility & Registration Gate',
    'hall-tickets': 'Verifiable Hall Ticket Generation & Print Center',
    attendance: 'Examination Hall Attendance & Answer Booklet Log',
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Exam Operations</span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{titles[mode]}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
            </select>
            {mode === 'registrations' && <button onClick={autoRegisterEligible} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Auto-Register Eligible Students</button>}
            {mode === 'hall-tickets' && <button onClick={() => generateAllHallTickets()} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Generate Bulk Hall Tickets</button>}
            {mode === 'attendance' && <button onClick={saveExamAttendance} className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white">Save Exam Attendance</button>}
          </div>
        </div>

        {mode === 'attendance' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
            <select value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(e.target.value)} className="w-full sm:w-96 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
              {schedules.map((s) => <option key={s.id} value={s.id}>{String(s.exam_date).slice(0, 10)} • {s.subject_code} — {s.subject_name}</option>)}
            </select>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Branch / Sec</th>
                <th className="py-2 pr-3">Attendance %</th>
                <th className="py-2 pr-3">Eligibility</th>
                <th className="py-2">Action / Status</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-bold">{r.student_name} ({r.admission_number})</td>
                  <td className="py-2.5 pr-3">{r.branch_code} {r.section_code}</td>
                  <td className="py-2.5 pr-3">{r.attendance_percentage ?? 100}%</td>
                  <td className="py-2.5 pr-3"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.eligibility_status === 'eligible' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{r.eligibility_status}</span></td>
                  <td className="py-2.5">
                    {mode === 'hall-tickets' && <button onClick={() => generateAllHallTickets(r.student_id)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold">Generate / Preview</button>}
                    {mode === 'attendance' && (
                      <select value={attMarks[r.student_id] || 'present'} onChange={(e) => setAttMarks((p) => ({ ...p, [r.student_id]: e.target.value }))} className="px-2 py-1 border border-slate-200 rounded-lg">
                        <option value="present">Present</option><option value="absent">Absent</option><option value="withheld">Malpractice / Withheld</option><option value="exempted">Medical Exemption</option>
                      </select>
                    )}
                    {mode === 'registrations' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-600 mr-1">{r.registration_status}</span>
                        <button onClick={() => reviewEligibility(r.id, 'special_approval')} className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold">Approve</button>
                        <button onClick={() => reviewEligibility(r.id, 'ineligible')} className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold">Hold</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!registrations.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">Click "Auto-Register Eligible Students" to evaluate enrollments against Attendance Policy.</td></tr>}
            </tbody>
          </table>
        </div>

        {previewTicket?.pdf_snapshot && (
          <div className="bg-white border-2 border-slate-800 rounded-2xl p-6 max-w-3xl space-y-4 text-xs">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                {previewTicket.pdf_snapshot.collegeLogoUrl && (
                  <img src={previewTicket.pdf_snapshot.collegeLogoUrl} alt="Logo" className="w-12 h-12 object-contain" />
                )}
                <div>
                  <div className="font-bold text-base text-slate-900">{previewTicket.pdf_snapshot.collegeName}</div>
                  <div className="text-blue-700 font-semibold">{previewTicket.pdf_snapshot.examinationTitle} — HALL TICKET</div>
                </div>
              </div>
              <button onClick={() => window.print()} className="print:hidden inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg"><Printer className="w-3.5 h-3.5" /> Print</button>
            </div>
            <div className="flex flex-wrap gap-4 items-center justify-between">
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                <div>Student: <strong>{previewTicket.pdf_snapshot.studentName}</strong></div>
                <div>Hall Ticket #: <strong className="font-mono">{previewTicket.hall_ticket_number}</strong></div>
                <div>Admission #: <strong>{previewTicket.pdf_snapshot.admissionNumber}</strong></div>
                <div>Branch / Sec: <strong>{previewTicket.pdf_snapshot.branch} • {previewTicket.pdf_snapshot.section}</strong></div>
                <div>Roll #: <strong>{previewTicket.pdf_snapshot.rollNumber || '—'}</strong></div>
                <div>Verification Hash: <strong className="font-mono text-[10px]">{String(previewTicket.verification_token_hash || '').slice(0, 14)}</strong></div>
              </div>
              {previewTicket.pdf_snapshot.photoUrl && (
                <img src={previewTicket.pdf_snapshot.photoUrl} alt="Student" className="w-16 h-20 object-cover rounded-lg border border-slate-300" />
              )}
            </div>
            {Boolean(previewTicket.pdf_snapshot.subjects?.length) && (
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-1.5 text-left">Subject</th>
                    <th className="border border-slate-300 p-1.5">Date</th>
                    <th className="border border-slate-300 p-1.5">Time</th>
                    <th className="border border-slate-300 p-1.5">Hall / Room</th>
                  </tr>
                </thead>
                <tbody>
                  {previewTicket.pdf_snapshot.subjects.map((sub, i) => (
                    <tr key={i}>
                      <td className="border border-slate-300 p-1.5 font-semibold">{sub.subjectCode} — {sub.subjectName}</td>
                      <td className="border border-slate-300 p-1.5 text-center">{sub.examDate}</td>
                      <td className="border border-slate-300 p-1.5 text-center">{sub.time}</td>
                      <td className="border border-slate-300 p-1.5 text-center">{sub.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
