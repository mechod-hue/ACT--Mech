import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileText, Upload, UserPlus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  computePlacementSummary,
  computeStudentAcademics,
  computeStudentAttendance,
} from '../utils/analytics';
import { canAccessModule } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, PageHeader, SELECT_CLS, StatCard } from './shared/UIComponents';

const CHART_COLORS = ['#0B1F3A', '#1E4E8C', '#B89342', '#3B82F6'];
const GENDER_COLORS = ['#0B1F3A', '#B89342', '#64748B'];

export function HODDashboard() {
  const {
    db,
    currentUser,
    filteredStudents,
    filters,
    setFilters,
    setActiveModule,
    setSelectedStudentReg,
  } = usePortal();

  const stats = useMemo(() => {
    const total = filteredStudents.length;
    const attPercentages = filteredStudents.map((s) =>
      computeStudentAttendance(s.registerNumber, db.attendanceSessions).percentage
    );
    const avgAttendance =
      attPercentages.length > 0
        ? Math.round((attPercentages.reduce((a, b) => a + b, 0) / attPercentages.length) * 10) / 10
        : 0;
    const below75 = attPercentages.filter((p) => p < 75).length;
    const watch75to89 = attPercentages.filter((p) => p >= 75 && p < 90).length;
    const good90 = attPercentages.filter((p) => p >= 90).length;

    const acadList = filteredStudents.map((s) => ({
      student: s,
      acad: computeStudentAcademics(s.registerNumber, db.marks, db.courses),
      att: computeStudentAttendance(s.registerNumber, db.attendanceSessions).percentage,
    }));

    const totalSubjects = acadList.reduce((acc, x) => acc + x.acad.totalSubjects, 0);
    const totalPassed = acadList.reduce((acc, x) => acc + x.acad.passed, 0);
    const passPercent = totalSubjects > 0 ? Math.round((totalPassed / totalSubjects) * 1000) / 10 : 0;
    const arrearStudents = acadList.filter((x) => x.acad.arrears > 0).length;
    const totalArrears = acadList.reduce((acc, x) => acc + x.acad.arrears, 0);
    const supportNeeded = acadList.filter((x) => x.acad.learnerCategory === 'Slow Learner' || x.att < 75);
    const avgCgpa =
      acadList.filter((x) => x.acad.cgpa > 0).length > 0
        ? Math.round(
            (acadList.filter((x) => x.acad.cgpa > 0).reduce((s, x) => s + x.acad.cgpa, 0) /
              acadList.filter((x) => x.acad.cgpa > 0).length) *
              100
          ) / 100
        : 0;

    const placement = computePlacementSummary(filteredStudents, db.placements);
    const visibleRegs = new Set(filteredStudents.map((s) => s.registerNumber));
    const internCount = db.internships.filter((i) => visibleRegs.has(i.registerNumber)).length;
    const achStudents = new Set(
      db.achievements.filter((a) => visibleRegs.has(a.registerNumber)).map((a) => a.registerNumber)
    ).size;

    // Year & Section Strength
    const yearSectionData = [1, 2, 3, 4].map((yr) => ({
      year: `Year ${['I', 'II', 'III', 'IV'][yr - 1]}`,
      'Sec A': filteredStudents.filter((s) => s.yearOfStudy === yr && s.section === 'A').length,
      'Sec B': filteredStudents.filter((s) => s.yearOfStudy === yr && s.section === 'B').length,
    }));

    // Gender distribution
    const genderData = [
      { name: 'Male', value: filteredStudents.filter((s) => s.gender === 'Male').length },
      { name: 'Female', value: filteredStudents.filter((s) => s.gender === 'Female').length },
    ].filter((g) => g.value > 0);

    // Attendance distribution
    const attendanceBandData = [
      { band: '≥90% Good', count: good90, fill: '#16A34A' },
      { band: '75–89% Watch', count: watch75to89, fill: '#D97706' },
      { band: '<75% Shortage', count: below75, fill: '#DC2626' },
    ];

    // Academic pass & avg internal by semester
    const sems = Array.from(new Set(db.courses.map((c) => c.semester))).sort((a, b) => a - b);
    const semPerformance = sems.map((sem) => {
      const semMarks = db.marks.filter((m) => m.semester === sem && visibleRegs.has(m.registerNumber));
      const pCount = semMarks.filter((m) => m.universityResult === 'Pass').length;
      const avgIat =
        semMarks.length > 0
          ? Math.round((semMarks.reduce((a, m) => a + m.iat1 + m.iat2, 0) / semMarks.length) * 10) / 10
          : 0;
      return {
        semester: `Sem ${sem}`,
        passPct: semMarks.length > 0 ? Math.round((pCount / semMarks.length) * 100) : 0,
        avgIat100: avgIat,
      };
    });

    return {
      total,
      avgAttendance,
      below75,
      passPercent,
      avgCgpa,
      arrearStudents,
      totalArrears,
      placement,
      internCount,
      achStudents,
      supportNeeded,
      yearSectionData,
      genderData,
      attendanceBandData,
      semPerformance,
      acadList,
    };
  }, [filteredStudents, db]);

  // Student personal dashboard view
  if (currentUser?.role === 'STUDENT' && filteredStudents.length > 0) {
    const me = filteredStudents[0];
    const att = computeStudentAttendance(me.registerNumber, db.attendanceSessions);
    const acad = computeStudentAcademics(me.registerNumber, db.marks, db.courses);
    const myMarks = db.marks.filter((m) => m.registerNumber === me.registerNumber);
    const myNotices = db.circulars.filter(
      (c) => c.audience === 'ALL' || c.audience.includes('STUDENT')
    );

    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome, ${me.name}`}
          subtitle={`${me.registerNumber} · Year ${me.yearOfStudy} · Semester ${me.semester} · Section ${me.section} · ${me.regulation}`}
          actions={
            <button type="button" onClick={() => setSelectedStudentReg(me.registerNumber)} className={BTN_PRIMARY}>
              Open Full Profile & Print
            </button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Overall Attendance"
            value={`${att.percentage.toFixed(1)}%`}
            sublabel={`${att.attended} of ${att.total} periods attended`}
            accent={att.percentage >= 90 ? 'green' : att.percentage >= 75 ? 'amber' : 'red'}
            onClick={() => setActiveModule('attendance')}
          />
          <StatCard
            label="Current CGPA"
            value={acad.cgpa.toFixed(2)}
            sublabel={acad.learnerCategory}
            onClick={() => setActiveModule('academics')}
          />
          <StatCard
            label="Active Arrears"
            value={acad.arrears}
            sublabel={acad.arrears === 0 ? 'All subjects cleared' : acad.arrearCourses.join(', ')}
            accent={acad.arrears === 0 ? 'green' : 'red'}
          />
          <StatCard
            label="Achievements & Certs"
            value={db.achievements.filter((a) => a.registerNumber === me.registerNumber).length}
            sublabel="Symposiums, NPTEL & society events"
            onClick={() => setActiveModule('achievements')}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-lg p-5">
            <h2 className="text-base font-bold text-[#0B1F3A] mb-4">My Semester Subject Performance</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6ED] text-left text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">Course</th>
                    <th className="py-2 px-2 text-right font-medium">IAT 1 (/50)</th>
                    <th className="py-2 px-2 text-right font-medium">IAT 2 (/50)</th>
                    <th className="py-2 px-2 text-right font-medium">Model (/100)</th>
                    <th className="py-2 pl-2 text-right font-medium">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {myMarks.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-mono text-xs font-semibold text-[#0B1F3A]">{m.courseCode}</span>
                        <span className="block text-xs text-slate-500">
                          {db.courses.find((c) => c.code === m.courseCode)?.title}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{m.iat1}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{m.iat2}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{m.model}</td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold text-[#0B1F3A]">
                        {m.universityGrade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-lg p-5">
            <h2 className="text-base font-bold text-[#0B1F3A] mb-4">Department Circulars</h2>
            <div className="divide-y divide-[#EEF1F5]">
              {myNotices.map((n) => (
                <div key={n.id} className="py-3 first:pt-0">
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{n.date} · {n.type} · {n.issuedBy}</p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Executive Dashboard"
        subtitle="Agni College of Technology · Department of Mechanical Engineering · Live overview (DEMO DATA)"
        actions={
          <>
            {canAccessModule(currentUser!.role, 'bulk-import') && (
              <button type="button" onClick={() => setActiveModule('bulk-import')} className={BTN_SECONDARY}>
                <Upload className="w-4 h-4" />
                Bulk Import
              </button>
            )}
            {canAccessModule(currentUser!.role, 'reports') && (
              <button type="button" onClick={() => setActiveModule('reports')} className={BTN_SECONDARY}>
                <FileText className="w-4 h-4" />
                Generate Reports
              </button>
            )}
            {canAccessModule(currentUser!.role, 'students') && (
              <button type="button" onClick={() => setActiveModule('students')} className={BTN_PRIMARY}>
                <UserPlus className="w-4 h-4" />
                Student Master
              </button>
            )}
          </>
        }
      />

      {/* Global Dashboard Filter Bar */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-600 mr-1">Filters:</span>
        <select
          aria-label="Filter by academic year"
          value={filters.academicYear}
          onChange={(e) => setFilters((f) => ({ ...f, academicYear: e.target.value }))}
          className={`${SELECT_CLS} text-xs py-1.5`}
        >
          <option value="ALL">All Academic Years</option>
          {db.academicYears.map((y) => (
            <option key={y.id} value={y.label}>{y.label}</option>
          ))}
        </select>
        <select
          aria-label="Filter by regulation"
          value={filters.regulation}
          onChange={(e) => setFilters((f) => ({ ...f, regulation: e.target.value }))}
          className={`${SELECT_CLS} text-xs py-1.5`}
        >
          <option value="ALL">All Regulations</option>
          <option value="R2021">R2021</option>
          <option value="R2025">R2025</option>
        </select>
        <select
          aria-label="Filter by year of study"
          value={filters.yearOfStudy}
          onChange={(e) => setFilters((f) => ({ ...f, yearOfStudy: e.target.value }))}
          className={`${SELECT_CLS} text-xs py-1.5`}
        >
          <option value="ALL">All Years (I–IV)</option>
          <option value="1">I Year</option>
          <option value="2">II Year</option>
          <option value="3">III Year</option>
          <option value="4">IV Year</option>
        </select>
        <select
          aria-label="Filter by semester"
          value={filters.semester}
          onChange={(e) => setFilters((f) => ({ ...f, semester: e.target.value }))}
          className={`${SELECT_CLS} text-xs py-1.5`}
        >
          <option value="ALL">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={String(s)}>Semester {s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by section"
          value={filters.section}
          onChange={(e) => setFilters((f) => ({ ...f, section: e.target.value }))}
          className={`${SELECT_CLS} text-xs py-1.5`}
        >
          <option value="ALL">All Sections</option>
          <option value="A">Section A</option>
          <option value="B">Section B</option>
        </select>
        <button
          type="button"
          onClick={() =>
            setFilters({ academicYear: 'ALL', regulation: 'ALL', yearOfStudy: 'ALL', semester: 'ALL', section: 'ALL' })
          }
          className="text-xs font-medium text-[#16325C] hover:underline ml-auto cursor-pointer"
        >
          Reset filters
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Student Strength"
          value={stats.total}
          sublabel={`${db.faculty.length} active faculty · ${db.batches.length} batches`}
          onClick={() => setActiveModule('students')}
        />
        <StatCard
          label="Overall Attendance"
          value={`${stats.avgAttendance.toFixed(1)}%`}
          sublabel={`${stats.below75} student(s) below 75% threshold`}
          accent={stats.avgAttendance >= 90 ? 'green' : stats.avgAttendance >= 75 ? 'amber' : 'red'}
          onClick={() => setActiveModule('attendance')}
        />
        <StatCard
          label="Pass Percentage"
          value={`${stats.passPercent.toFixed(1)}%`}
          sublabel={`Avg CGPA ${stats.avgCgpa.toFixed(2)} · ${stats.totalArrears} active arrear(s)`}
          accent={stats.passPercent >= 85 ? 'green' : 'amber'}
          onClick={() => setActiveModule('academics')}
        />
        <StatCard
          label="Placement Rate (Final Year)"
          value={`${stats.placement.placementRate.toFixed(1)}%`}
          sublabel={`${stats.placement.placedCount} selected · Avg ₹${stats.placement.avgPackage} LPA`}
          accent="gold"
          onClick={() => canAccessModule(currentUser!.role, 'placements') && setActiveModule('placements')}
        />
      </div>

      {/* Secondary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Below Attendance Threshold"
          value={stats.below75}
          sublabel="Requires advisor & parent review"
          accent={stats.below75 > 0 ? 'red' : 'green'}
          onClick={() => setActiveModule('attendance')}
        />
        <StatCard
          label="Internship & Training"
          value={stats.internCount}
          sublabel="Completed, ongoing & planned"
          onClick={() => canAccessModule(currentUser!.role, 'placements') && setActiveModule('placements')}
        />
        <StatCard
          label="Students w/ Achievements"
          value={stats.achStudents}
          sublabel={`${db.achievements.length} total recorded honors`}
          onClick={() => setActiveModule('achievements')}
        />
        <StatCard
          label="Academic Support Needed"
          value={stats.supportNeeded.length}
          sublabel="Slow learners or shortage (<75%)"
          accent={stats.supportNeeded.length > 0 ? 'amber' : 'green'}
          onClick={() => canAccessModule(currentUser!.role, 'mentoring') && setActiveModule('mentoring')}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A]">Year & Section-wise Student Strength</h2>
              <p className="text-xs text-slate-500">Enrolled B.E. Mechanical Engineering cohorts</p>
            </div>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.yearSectionData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Sec A" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Sec B" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0B1F3A]">Gender Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Across currently filtered students</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.genderData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, percent }) => `${name ?? ''} ${(((percent ?? 0) * 100)).toFixed(0)}%`}
                >
                  {stats.genderData.map((_, i) => (
                    <Cell key={i} fill={GENDER_COLORS[i % GENDER_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0B1F3A]">Attendance Compliance Bands</h2>
          <p className="text-xs text-slate-500 mb-4">Green ≥90% · Yellow 75–89% · Red &lt;75%</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.attendanceBandData} layout="vertical" margin={{ top: 4, right: 20, left: 16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis type="category" dataKey="band" width={108} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {stats.attendanceBandData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0B1F3A]">Semester Pass % & IAT Average</h2>
          <p className="text-xs text-slate-500 mb-4">Combined IAT1 + IAT2 score (/100) vs University pass percentage</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.semPerformance} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                <XAxis dataKey="semester" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="passPct" name="Pass %" stroke="#0B1F3A" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="avgIat100" name="Avg IAT (/100)" stroke="#B89342" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Actionable Attention Table */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6ED] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">Students Requiring Academic / Attendance Support</h2>
            <p className="text-xs text-slate-500">Click any student to open their full academic profile and history</p>
          </div>
          {canAccessModule(currentUser!.role, 'mentoring') && (
            <button type="button" onClick={() => setActiveModule('mentoring')} className={`${BTN_SECONDARY} text-xs py-1.5`}>
              Open Mentoring
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                <th className="py-2.5 px-4 font-medium">Register No.</th>
                <th className="py-2.5 px-4 font-medium">Student Name</th>
                <th className="py-2.5 px-4 font-medium">Year / Sec</th>
                <th className="py-2.5 px-4 text-right font-medium">Attendance</th>
                <th className="py-2.5 px-4 text-right font-medium">CGPA</th>
                <th className="py-2.5 px-4 text-right font-medium">Arrears</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {stats.supportNeeded.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    All students in the current filter are meeting attendance and academic thresholds.
                  </td>
                </tr>
              ) : (
                stats.supportNeeded.map(({ student, acad, att }) => (
                  <tr
                    key={student.registerNumber}
                    onClick={() => setSelectedStudentReg(student.registerNumber)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-[#0B1F3A]">{student.registerNumber}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{student.name}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      Year {student.yearOfStudy} · Sec {student.section}
                    </td>
                    <td className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${att < 75 ? 'text-red-700' : 'text-amber-700'}`}>
                      {att.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">{acad.cgpa.toFixed(2)}</td>
                    <td className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${acad.arrears > 0 ? 'text-red-700' : 'text-slate-600'}`}>
                      {acad.arrears}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">
                      {att < 75 ? 'Attendance Shortage' : acad.learnerCategory}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
