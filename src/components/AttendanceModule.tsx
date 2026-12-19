import React, { useMemo, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { AttendanceStatus } from '../types/portal';
import { computeStudentAttendance, getAttendanceBand } from '../utils/analytics';
import { exportRowsToExcel } from '../utils/exports';
import { ROLE_META } from '../utils/permissions';
import {
  AttendanceText,
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT_CLS,
  PageHeader,
  SELECT_CLS,
} from './shared/UIComponents';

export function AttendanceModule() {
  const { db, currentUser, visibleStudents, recordAttendanceSession, setSelectedStudentReg } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [tab, setTab] = useState<'overview' | 'entry' | 'defaulters' | 'audit'>(
    currentUser?.role === 'FACULTY' ? 'entry' : 'overview'
  );

  // Entry form state
  const [selCourse, setSelCourse] = useState(db.courses[0]?.code || 'ME3591');
  const [selBatch, setSelBatch] = useState(db.batches[1]?.id || 'BAT-2024-28');
  const [selSec, setSelSec] = useState('A');
  const [selDate, setSelDate] = useState(new Date().toISOString().slice(0, 10));
  const [selPeriod, setSelPeriod] = useState(1);
  const [editNote, setEditNote] = useState('Daily attendance entry');
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});

  // Filter for overview
  const [filterMonth, setFilterMonth] = useState('ALL');
  const [filterCourse, setFilterCourse] = useState('ALL');

  const filteredSessions = useMemo(() => {
    return db.attendanceSessions.filter((s) => {
      if (filterMonth !== 'ALL' && !s.date.startsWith(filterMonth)) return false;
      if (filterCourse !== 'ALL' && s.courseCode !== filterCourse) return false;
      return true;
    });
  }, [db.attendanceSessions, filterMonth, filterCourse]);

  const studentSummary = useMemo(() => {
    return visibleStudents.map((st) => {
      const stats = computeStudentAttendance(st.registerNumber, filteredSessions);
      return { st, ...stats, band: getAttendanceBand(stats.percentage) };
    });
  }, [visibleStudents, filteredSessions]);

  const defaulters = studentSummary.filter((x) => x.total > 0 && x.percentage < 75);
  const entryStudents = db.students.filter((s) => s.batchId === selBatch && s.section === selSec);

  const months = Array.from(new Set(db.attendanceSessions.map((s) => s.date.slice(0, 7)))).sort().reverse();

  const handleLoadDraftStatus = (reg: string): AttendanceStatus => {
    if (draft[reg]) return draft[reg];
    const existing = db.attendanceSessions.find(
      (s) => s.batchId === selBatch && s.section === selSec && s.courseCode === selCourse && s.date === selDate && s.period === selPeriod
    );
    return existing?.records[reg] || 'P';
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    entryStudents.forEach((s) => {
      next[s.registerNumber] = status;
    });
    setDraft(next);
  };

  const handleSaveSession = () => {
    if (entryStudents.length === 0) return;
    const records: Record<string, AttendanceStatus> = {};
    entryStudents.forEach((s) => {
      records[s.registerNumber] = handleLoadDraftStatus(s.registerNumber);
    });
    const batch = db.batches.find((b) => b.id === selBatch);
    recordAttendanceSession(
      {
        id: `ATT-${selBatch}-${selSec}-${selCourse}-${selDate}-P${selPeriod}`,
        date: selDate,
        courseCode: selCourse,
        batchId: selBatch,
        section: selSec,
        semester: batch?.currentSemester || 1,
        period: selPeriod,
        facultyId: currentUser?.linkedFacultyId || 'FAC-001',
        records,
        auditTrail: [],
        createdAt: new Date().toISOString(),
      },
      editNote
    );
    setDraft({});
  };

  const handleExport = (onlyDefaulters: boolean) => {
    const source = onlyDefaulters ? defaulters : studentSummary;
    const rows = source.map(({ st, attended, total, present, od, absent, percentage, band }) => ({
      'Register Number': st.registerNumber,
      Name: st.name,
      Year: st.yearOfStudy,
      Section: st.section,
      Present: present,
      OD: od,
      Absent: absent,
      'Attended / Total': `${attended}/${total}`,
      'Attendance %': percentage,
      Status: band.label,
    }));
    exportRowsToExcel(
      rows,
      onlyDefaulters ? 'Defaulters' : 'Attendance',
      onlyDefaulters ? 'ACT_MECH_Attendance_Defaulters' : 'ACT_MECH_Attendance_Report'
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Management"
        subtitle="Color-coded compliance tracking: Green (≥90%) · Yellow (75–89%) · Red (<75% Shortage). Updates include audit trail."
        actions={
          currentUser?.role !== 'STUDENT' ? (
            <button type="button" onClick={() => handleExport(tab === 'defaulters')} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              Export {tab === 'defaulters' ? 'Defaulters' : 'Excel'}
            </button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button type="button" onClick={() => setTab('overview')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'overview' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
            Summary ({studentSummary.length})
          </button>
          {roleMeta.canEditAttendance && (
            <button type="button" onClick={() => setTab('entry')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'entry' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
              Daily Entry
            </button>
          )}
          {currentUser?.role !== 'STUDENT' && (
            <button type="button" onClick={() => setTab('defaulters')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'defaulters' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600'}`}>
              Defaulter List ({defaulters.length})
            </button>
          )}
          {currentUser?.role !== 'STUDENT' && (
            <button type="button" onClick={() => setTab('audit')} className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'audit' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
              Session Log & Audit
            </button>
          )}
        </div>

        {(tab === 'overview' || tab === 'defaulters') && (
          <div className="flex items-center gap-2">
            <select aria-label="Filter month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} className={`${SELECT_CLS} text-xs py-1.5`}>
              <option value="ALL">All Months</option>
              {months.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select aria-label="Filter subject" value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)} className={`${SELECT_CLS} text-xs py-1.5`}>
              <option value="ALL">All Subjects</option>
              {db.courses.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
            </select>
          </div>
        )}
      </div>

      {tab === 'entry' && roleMeta.canEditAttendance && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch</label>
              <select value={selBatch} onChange={(e) => { setSelBatch(e.target.value); setDraft({}); }} className={`${SELECT_CLS} w-full`}>
                {db.batches.map((b) => <option key={b.id} value={b.id}>{b.label} (Yr {b.yearOfStudy})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Section</label>
              <select value={selSec} onChange={(e) => { setSelSec(e.target.value); setDraft({}); }} className={`${SELECT_CLS} w-full`}>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select value={selCourse} onChange={(e) => setSelCourse(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {db.courses.map((c) => <option key={c.code} value={c.code}>{c.code} – {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input type="date" value={selDate} onChange={(e) => setSelDate(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Period</label>
              <select value={selPeriod} onChange={(e) => setSelPeriod(Number(e.target.value))} className={`${SELECT_CLS} w-full`}>
                {[1, 2, 3, 4, 5, 6, 7].map((p) => <option key={p} value={p}>Period {p}</option>)}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EEF1F5]">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => handleMarkAll('P')} className={`${BTN_SECONDARY} text-xs py-1.5`}>Mark All Present</button>
              <button type="button" onClick={() => handleMarkAll('A')} className={`${BTN_SECONDARY} text-xs py-1.5`}>Mark All Absent</button>
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-sm">
              <input value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Audit remark / reason" className={`${INPUT_CLS} text-xs py-1.5`} />
              <button type="button" onClick={handleSaveSession} className={`${BTN_PRIMARY} text-xs py-1.5`}>
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E6ED] rounded-md">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-2.5 px-4 font-medium">Register No.</th>
                  <th className="py-2.5 px-4 font-medium">Student Name</th>
                  <th className="py-2.5 px-4 text-right font-medium">Status (P / A / OD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {entryStudents.map((s) => {
                  const st = handleLoadDraftStatus(s.registerNumber);
                  return (
                    <tr key={s.registerNumber}>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#0B1F3A]">{s.registerNumber}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex rounded-md border border-[#D4DAE3] overflow-hidden">
                          {(['P', 'A', 'OD'] as AttendanceStatus[]).map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => setDraft((d) => ({ ...d, [s.registerNumber]: code }))}
                              className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                                st === code
                                  ? code === 'P'
                                    ? 'bg-emerald-600 text-white'
                                    : code === 'A'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[#0B1F3A] text-white'
                                  : 'bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {code}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(tab === 'overview' || tab === 'defaulters') && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Register No.</th>
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-3 font-medium">Year / Sec</th>
                  <th className="py-3 px-3 text-right font-medium">Present</th>
                  <th className="py-3 px-3 text-right font-medium">OD</th>
                  <th className="py-3 px-3 text-right font-medium">Absent</th>
                  <th className="py-3 px-3 text-right font-medium">Attended / Total</th>
                  <th className="py-3 px-4 text-right font-medium">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {(tab === 'defaulters' ? defaulters : studentSummary).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                      {tab === 'defaulters'
                        ? 'No attendance defaulters below 75% for the selected period.'
                        : 'No attendance sessions match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  (tab === 'defaulters' ? defaulters : studentSummary).map(({ st, present, od, absent, attended, total, percentage, band }) => (
                    <tr
                      key={st.registerNumber}
                      onClick={() => setSelectedStudentReg(st.registerNumber)}
                      className="hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A]">{st.registerNumber}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{st.name}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">Yr {st.yearOfStudy} · Sec {st.section}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-emerald-700">{present}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700">{od}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-red-700">{absent}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{attended} / {total}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex flex-col items-end gap-1">
                          <AttendanceText percentage={percentage} />
                          <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div className={`h-full ${band.barClass}`} style={{ width: `${Math.min(100, percentage)}%` }} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Date / Period</th>
                  <th className="py-3 px-3 font-medium">Course</th>
                  <th className="py-3 px-3 font-medium">Section</th>
                  <th className="py-3 px-3 text-right font-medium">Present / Total</th>
                  <th className="py-3 px-4 font-medium">Latest Audit Entry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {filteredSessions.slice(0, 25).map((s) => {
                  const vals = Object.values(s.records);
                  const pres = vals.filter((v) => v !== 'A').length;
                  const latest = s.auditTrail[0];
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#0B1F3A]">{s.date} · P{s.period}</td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold">{s.courseCode}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">Sem {s.semester} · Sec {s.section}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{pres} / {vals.length}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {latest ? `${latest.modifiedBy} — ${latest.note}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
