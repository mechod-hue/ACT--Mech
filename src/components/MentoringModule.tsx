import React, { useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

export function MentoringModule() {
  const { db, currentUser, addMentoringRecord, setSelectedStudentReg } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];

  const [studentFilter, setStudentFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [reg, setReg] = useState(db.students[0]?.registerNumber || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [academicDifficulties, setAcademicDifficulties] = useState('');
  const [attendanceIssues, setAttendanceIssues] = useState('');
  const [personalObservations, setPersonalObservations] = useState('');
  const [parentCommunication, setParentCommunication] = useState('');
  const [remedialCoaching, setRemedialCoaching] = useState('');
  const [followUpAction, setFollowUpAction] = useState('');
  const [mentorRemarks, setMentorRemarks] = useState('');
  const [confidential, setConfidential] = useState(true);

  if (!roleMeta.canViewConfidentialMentoring) {
    return (
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-10 text-center">
        <Lock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <h2 className="text-base font-bold text-[#0B1F3A]">Restricted Confidential Module</h2>
        <p className="text-xs text-slate-500 mt-1">
          Student mentoring records are restricted to HOD and Class Advisors / Mentors.
        </p>
      </div>
    );
  }

  const records = db.mentoring
    .filter((m) => studentFilter === 'ALL' || m.registerNumber === studentFilter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMentoringRecord({
      id: `MNT-${Date.now()}`,
      registerNumber: reg,
      mentorId: currentUser?.linkedFacultyId || 'FAC-002',
      date,
      meetingMonth: date.slice(0, 7),
      academicDifficulties: academicDifficulties || 'None reported',
      attendanceIssues: attendanceIssues || 'Satisfactory',
      personalObservations: personalObservations || 'Positive engagement',
      parentCommunication: parentCommunication || 'Not required this cycle',
      remedialCoaching: remedialCoaching || 'Not required',
      followUpAction: followUpAction || 'Next monthly review',
      mentorRemarks,
      confidential,
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setAcademicDifficulties('');
    setAttendanceIssues('');
    setPersonalObservations('');
    setParentCommunication('');
    setRemedialCoaching('');
    setFollowUpAction('');
    setMentorRemarks('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Mentoring System"
        subtitle="Chronological mentor-mentee meetings, remedial coaching, parent communication, and confidential observations."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
            <Plus className="w-4 h-4" />
            Log Mentoring Session
          </button>
        }
      />

      <div className="bg-white border border-[#E2E6ED] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Filter Student:</span>
          <select value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)} className={`${SELECT_CLS} text-xs`}>
            <option value="ALL">All Mentored Students</option>
            {db.students.map((s) => (
              <option key={s.registerNumber} value={s.registerNumber}>
                {s.registerNumber} — {s.name}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#8C6A1D]" />
          Visible only to authorized HOD and Class Advisor roles
        </p>
      </div>

      <div className="space-y-4">
        {records.map((m) => {
          const student = db.students.find((s) => s.registerNumber === m.registerNumber);
          const mentor = db.faculty.find((f) => f.id === m.mentorId);
          return (
            <div key={m.id} className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EEF1F5]">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentReg(m.registerNumber)}
                    className="text-base font-bold text-[#0B1F3A] hover:underline cursor-pointer"
                  >
                    {student?.name || m.registerNumber}
                  </button>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {m.registerNumber} · Meeting Date: {m.date} · Mentor: {mentor?.name || 'Faculty'}
                    {m.confidential ? ' · Confidential' : ''}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">{m.meetingMonth}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Academic Difficulties: </span>
                  <span className="text-slate-600">{m.academicDifficulties}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Attendance Issues: </span>
                  <span className="text-slate-600">{m.attendanceIssues}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Parent Communication: </span>
                  <span className="text-slate-600">{m.parentCommunication}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Remedial Coaching: </span>
                  <span className="text-slate-600">{m.remedialCoaching}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Personal Observations: </span>
                  <span className="text-slate-600">{m.personalObservations}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Follow-up Action: </span>
                  <span className="text-slate-600">{m.followUpAction}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-[#EEF1F5] text-xs text-slate-700">
                <strong>Mentor Remarks:</strong> {m.mentorRemarks}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} title="Log Monthly Mentoring Session" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
              <select value={reg} onChange={(e) => setReg(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {db.students.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Meeting Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Academic Difficulties</label>
            <textarea rows={2} value={academicDifficulties} onChange={(e) => setAcademicDifficulties(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Attendance Issues</label>
              <input value={attendanceIssues} onChange={(e) => setAttendanceIssues(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Remedial Coaching Details</label>
              <input value={remedialCoaching} onChange={(e) => setRemedialCoaching(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Parent Communication</label>
            <input value={parentCommunication} onChange={(e) => setParentCommunication(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Personal Development Observations</label>
            <input value={personalObservations} onChange={(e) => setPersonalObservations(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Follow-up Action</label>
            <input value={followUpAction} onChange={(e) => setFollowUpAction(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mentor Remarks *</label>
            <textarea required rows={2} value={mentorRemarks} onChange={(e) => setMentorRemarks(e.target.value)} className={INPUT_CLS} />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={confidential} onChange={(e) => setConfidential(e.target.checked)} className="w-4 h-4 accent-[#0B1F3A]" />
            Mark record as confidential (HOD & Mentor only)
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E6ED]">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Mentoring Record</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
