import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Edit3, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { AcademicMarkRecord } from '../types/portal';
import { computeInternalScore, computeStudentAcademics } from '../utils/analytics';
import { exportRowsToExcel } from '../utils/exports';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

const GRADES: AcademicMarkRecord['universityGrade'][] = ['O', 'A+', 'A', 'B+', 'B', 'C', 'U', 'Pending'];

export function AcademicsModule() {
  const { db, currentUser, visibleStudents, upsertMarkRecord, setSelectedStudentReg } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];

  const [tab, setTab] = useState<'students' | 'marks' | 'learners' | 'subjects'>('students');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<AcademicMarkRecord>({
    id: '',
    registerNumber: visibleStudents[0]?.registerNumber || '',
    courseCode: db.courses[0]?.code || 'ME3591',
    semester: 5,
    academicYear: '2026-2027',
    iat1: 35,
    iat2: 38,
    model: 74,
    assignment: 16,
    quiz: 15,
    lab: 82,
    universityGrade: 'A',
    universityResult: 'Pass',
    updatedAt: '',
  });

  const visibleRegs = useMemo(() => new Set(visibleStudents.map((s) => s.registerNumber)), [visibleStudents]);

  const studentAcad = useMemo(
    () =>
      visibleStudents.map((s) => ({
        s,
        ...computeStudentAcademics(s.registerNumber, db.marks, db.courses),
      })),
    [visibleStudents, db.marks, db.courses]
  );

  const subjectPerf = useMemo(() => {
    return db.courses.map((c) => {
      const mList = db.marks.filter((m) => m.courseCode === c.code && visibleRegs.has(m.registerNumber));
      const passCount = mList.filter((m) => m.universityResult === 'Pass').length;
      const avgIat =
        mList.length > 0 ? Math.round((mList.reduce((a, m) => a + m.iat1 + m.iat2, 0) / mList.length) * 10) / 10 : 0;
      const avgModel =
        mList.length > 0 ? Math.round((mList.reduce((a, m) => a + m.model, 0) / mList.length) * 10) / 10 : 0;
      return {
        code: c.code,
        title: c.title,
        appeared: mList.length,
        passed: passCount,
        arrears: mList.length - passCount,
        passPct: mList.length > 0 ? Math.round((passCount / mList.length) * 100) : 0,
        avgIat,
        avgModel,
      };
    });
  }, [db.courses, db.marks, visibleRegs]);

  const visibleMarks = db.marks.filter(
    (m) => visibleRegs.has(m.registerNumber) && (courseFilter === 'ALL' || m.courseCode === courseFilter)
  );

  const slowLearners = studentAcad.filter((x) => x.learnerCategory === 'Slow Learner');
  const advancedLearners = studentAcad.filter((x) => x.learnerCategory === 'Advanced Learner');

  const openEditMark = (m: AcademicMarkRecord) => {
    setForm({ ...m });
    setModalOpen(true);
  };

  const openNewMark = () => {
    setForm({
      id: `MRK-${visibleStudents[0]?.registerNumber || 'NEW'}-${db.courses[0]?.code}`,
      registerNumber: visibleStudents[0]?.registerNumber || '',
      courseCode: db.courses[0]?.code || 'ME3591',
      semester: visibleStudents[0]?.semester || 5,
      academicYear: '2026-2027',
      iat1: 35,
      iat2: 36,
      model: 70,
      assignment: 16,
      quiz: 14,
      lab: 80,
      universityGrade: 'B+',
      universityResult: 'Pass',
      updatedAt: '',
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res: AcademicMarkRecord['universityResult'] =
      form.universityGrade === 'U' ? 'Arrear' : form.universityGrade === 'Pending' ? 'Pending' : 'Pass';
    upsertMarkRecord({
      ...form,
      id: `MRK-${form.registerNumber}-${form.courseCode}`,
      universityResult: res,
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows = studentAcad.map(({ s, cgpa, passed, arrears, averageInternal, learnerCategory }) => ({
      'Register Number': s.registerNumber,
      Name: s.name,
      Year: s.yearOfStudy,
      Section: s.section,
      'Avg Internal (/40)': averageInternal,
      CGPA: cgpa,
      Passed: passed,
      Arrears: arrears,
      Classification: learnerCategory,
    }));
    exportRowsToExcel(rows, 'Academic_Performance', 'ACT_MECH_Academic_Performance');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academic Performance Management"
        subtitle="IAT 1/2/3, Model exams, assignments, quizzes, labs, SGPA/CGPA, arrear analysis, and slow/advanced learner tracking."
        actions={
          <>
            <button type="button" onClick={handleExport} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              Export Excel
            </button>
            {roleMeta.canEditMarks && (
              <button type="button" onClick={openNewMark} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" />
                Enter Marks
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button type="button" onClick={() => setTab('students')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'students' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
          Student CGPA Summary
        </button>
        <button type="button" onClick={() => setTab('marks')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'marks' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
          Subject Mark Ledger ({visibleMarks.length})
        </button>
        {currentUser?.role !== 'STUDENT' && (
          <>
            <button type="button" onClick={() => setTab('learners')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'learners' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
              Slow & Advanced Learners
            </button>
            <button type="button" onClick={() => setTab('subjects')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'subjects' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
              Subject-wise Charts
            </button>
          </>
        )}
      </div>

      {tab === 'students' && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Register No.</th>
                  <th className="py-3 px-4 font-medium">Student Name</th>
                  <th className="py-3 px-3 font-medium">Cohort</th>
                  <th className="py-3 px-3 text-right font-medium">Avg Internal (/40)</th>
                  <th className="py-3 px-3 text-right font-medium">CGPA</th>
                  <th className="py-3 px-3 text-right font-medium">Passed / Total</th>
                  <th className="py-3 px-3 text-right font-medium">Arrears</th>
                  <th className="py-3 px-4 font-medium">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {studentAcad.map(({ s, averageInternal, cgpa, passed, totalSubjects, arrears, learnerCategory }) => (
                  <tr
                    key={s.registerNumber}
                    onClick={() => setSelectedStudentReg(s.registerNumber)}
                    className="hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A]">{s.registerNumber}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">Yr {s.yearOfStudy} · Sec {s.section}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{averageInternal.toFixed(1)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold tabular-nums text-[#0B1F3A]">{cgpa.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{passed} / {totalSubjects}</td>
                    <td className={`py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums ${arrears > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{arrears}</td>
                    <td className={`py-2.5 px-4 text-xs font-medium ${
                      learnerCategory === 'Slow Learner' ? 'text-red-700' : learnerCategory === 'Advanced Learner' ? 'text-emerald-700' : 'text-slate-600'
                    }`}>
                      {learnerCategory}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'marks' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <select aria-label="Filter course" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className={SELECT_CLS}>
              <option value="ALL">All Courses</option>
              {db.courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.title}</option>)}
            </select>
          </div>
          <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                    <th className="py-3 px-4 font-medium">Student</th>
                    <th className="py-3 px-3 font-medium">Course</th>
                    <th className="py-3 px-2 text-right font-medium">IAT 1</th>
                    <th className="py-3 px-2 text-right font-medium">IAT 2</th>
                    <th className="py-3 px-2 text-right font-medium">Model</th>
                    <th className="py-3 px-2 text-right font-medium">Assn/Quiz</th>
                    <th className="py-3 px-2 text-right font-medium">Lab</th>
                    <th className="py-3 px-2 text-right font-medium">Int (/40)</th>
                    <th className="py-3 px-3 text-right font-medium">Grade</th>
                    {roleMeta.canEditMarks && <th className="py-3 px-3 text-right font-medium">Edit</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {visibleMarks.map((m) => {
                    const stName = db.students.find((s) => s.registerNumber === m.registerNumber)?.name || '';
                    return (
                      <tr key={m.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-4 text-xs">
                          <span className="font-mono font-semibold text-[#0B1F3A]">{m.registerNumber}</span>
                          <span className="block text-slate-500">{stName}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs font-medium">{m.courseCode}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs">{m.iat1}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs">{m.iat2}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs">{m.model}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs">{m.assignment}/{m.quiz}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs">{m.lab ?? '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-xs text-[#0B1F3A]">
                          {computeInternalScore(m).toFixed(1)}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono font-bold text-xs ${m.universityResult === 'Arrear' ? 'text-red-700' : 'text-emerald-700'}`}>
                          {m.universityGrade}
                        </td>
                        {roleMeta.canEditMarks && (
                          <td className="py-2.5 px-3 text-right">
                            <button type="button" onClick={() => openEditMark(m)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" aria-label="Edit mark">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'learners' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E6ED] bg-red-50/50">
              <h3 className="text-sm font-bold text-red-900">Slow Learners ({slowLearners.length})</h3>
              <p className="text-xs text-red-700">2+ arrears, CGPA &lt; 6.2, or avg internal &lt; 22/40</p>
            </div>
            <div className="divide-y divide-[#EEF1F5]">
              {slowLearners.length === 0 ? (
                <p className="p-6 text-xs text-slate-500">No students flagged as slow learners.</p>
              ) : (
                slowLearners.map(({ s, cgpa, arrears, arrearCourses }) => (
                  <div key={s.registerNumber} onClick={() => setSelectedStudentReg(s.registerNumber)} className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{s.name}</p>
                      <p className="text-xs font-mono text-slate-500">{s.registerNumber} · Yr {s.yearOfStudy} Sec {s.section}</p>
                      {arrearCourses.length > 0 && <p className="text-[11px] text-red-700 mt-0.5">Arrears: {arrearCourses.join(', ')}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-red-700">{cgpa.toFixed(2)}</p>
                      <p className="text-[11px] text-slate-500">{arrears} arrear(s)</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E6ED] bg-emerald-50/50">
              <h3 className="text-sm font-bold text-emerald-900">Advanced Learners ({advancedLearners.length})</h3>
              <p className="text-xs text-emerald-700">Zero arrears and CGPA ≥ 8.4 or avg internal ≥ 32/40</p>
            </div>
            <div className="divide-y divide-[#EEF1F5]">
              {advancedLearners.map(({ s, cgpa, averageInternal }) => (
                <div key={s.registerNumber} onClick={() => setSelectedStudentReg(s.registerNumber)} className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{s.name}</p>
                    <p className="text-xs font-mono text-slate-500">{s.registerNumber} · Yr {s.yearOfStudy} Sec {s.section}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-emerald-700">{cgpa.toFixed(2)}</p>
                    <p className="text-[11px] text-slate-500">Int {averageInternal}/40</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-5">
          <h3 className="text-base font-bold text-[#0B1F3A]">Subject-wise Pass Percentage & Average Model Score</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectPerf.filter((x) => x.appeared > 0)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="passPct" name="Pass %" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgModel" name="Avg Model (/100)" fill="#B89342" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Enter / Update Academic Marks" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select value={form.registerNumber} onChange={(e) => setForm((f) => ({ ...f, registerNumber: e.target.value }))} className={`${SELECT_CLS} w-full`}>
              {db.students.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Course</label>
            <select value={form.courseCode} onChange={(e) => setForm((f) => ({ ...f, courseCode: e.target.value }))} className={`${SELECT_CLS} w-full`}>
              {db.courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">IAT 1 (/50)</label>
            <input type="number" min="0" max="50" value={form.iat1} onChange={(e) => setForm((f) => ({ ...f, iat1: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">IAT 2 (/50)</label>
            <input type="number" min="0" max="50" value={form.iat2} onChange={(e) => setForm((f) => ({ ...f, iat2: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Model Exam (/100)</label>
            <input type="number" min="0" max="100" value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Lab Score (/100)</label>
            <input type="number" min="0" max="100" value={form.lab ?? 0} onChange={(e) => setForm((f) => ({ ...f, lab: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Assignment (/20)</label>
            <input type="number" min="0" max="20" value={form.assignment} onChange={(e) => setForm((f) => ({ ...f, assignment: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Quiz (/20)</label>
            <input type="number" min="0" max="20" value={form.quiz} onChange={(e) => setForm((f) => ({ ...f, quiz: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">University Exam Grade</label>
            <select value={form.universityGrade} onChange={(e) => setForm((f) => ({ ...f, universityGrade: e.target.value as AcademicMarkRecord['universityGrade'] }))} className={`${SELECT_CLS} w-full`}>
              {GRADES.map((g) => <option key={g} value={g}>{g === 'U' ? 'U (Arrear)' : g}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#E2E6ED]">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Marks</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
