import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  computeNBAAttainment,
  computePlacementSummary,
  computeStudentAcademics,
  computeStudentAttendance,
} from '../utils/analytics';
import { exportRowsToCSV, exportRowsToExcel, exportTableToPDF } from '../utils/exports';
import { PageHeader, SELECT_CLS } from './shared/UIComponents';

interface ReportDef {
  id: string;
  title: string;
  description: string;
  build: () => { rows: Record<string, unknown>[]; pdfHeaders: string[]; pdfRows: (string | number)[][] };
}

export function ReportsModule() {
  const { db, showToast } = usePortal();
  const [yearFilter, setYearFilter] = useState('ALL');
  const [secFilter, setSecFilter] = useState('ALL');

  const scopedStudents = db.students.filter((s) => {
    if (yearFilter !== 'ALL' && String(s.yearOfStudy) !== yearFilter) return false;
    if (secFilter !== 'ALL' && s.section !== secFilter) return false;
    return true;
  });

  const reports: ReportDef[] = [
    {
      id: 'student-master',
      title: '1. Student Master List',
      description: 'Complete student directory with personal, academic, residence, and first-graduate details.',
      build: () => {
        const rows = scopedStudents.map((s) => ({
          'Reg No': s.registerNumber,
          Name: s.name,
          Gender: s.gender,
          Year: s.yearOfStudy,
          Sem: s.semester,
          Sec: s.section,
          Regulation: s.regulation,
          Mobile: s.mobile,
          Residence: s.residence,
        }));
        return {
          rows,
          pdfHeaders: ['Reg No', 'Name', 'Gender', 'Yr/Sec', 'Reg.', 'Mobile', 'Residence'],
          pdfRows: scopedStudents.map((s) => [s.registerNumber, s.name, s.gender, `Y${s.yearOfStudy}-${s.section}`, s.regulation, s.mobile, s.residence]),
        };
      },
    },
    {
      id: 'year-wise',
      title: '2. Year-wise Student Strength Report',
      description: 'Aggregated count of students across Years I–IV with gender and hostel splits.',
      build: () => {
        const rows = [1, 2, 3, 4].map((yr) => {
          const list = db.students.filter((s) => s.yearOfStudy === yr);
          return {
            Year: `Year ${yr}`,
            Total: list.length,
            Male: list.filter((s) => s.gender === 'Male').length,
            Female: list.filter((s) => s.gender === 'Female').length,
            Hostel: list.filter((s) => s.residence === 'Hostel').length,
            'Day Scholar': list.filter((s) => s.residence === 'Day Scholar').length,
          };
        });
        return {
          rows,
          pdfHeaders: ['Year', 'Total', 'Male', 'Female', 'Hostel', 'Day Scholar'],
          pdfRows: rows.map((r) => [r.Year, r.Total, r.Male, r.Female, r.Hostel, r['Day Scholar']]),
        };
      },
    },
    {
      id: 'section-wise',
      title: '3. Section-wise Allocation Report',
      description: 'Batch, regulation, section counts, and assigned Class Advisors.',
      build: () => {
        const rows: Record<string, unknown>[] = [];
        db.batches.forEach((b) => {
          b.sections.forEach((sec) => {
            const count = db.students.filter((s) => s.batchId === b.id && s.section === sec).length;
            const adv = db.faculty.find((f) => f.id === b.classAdvisors[sec])?.name || 'TBA';
            rows.push({ Batch: b.label, Year: b.yearOfStudy, Section: sec, Regulation: b.regulation, Strength: count, 'Class Advisor': adv });
          });
        });
        return {
          rows,
          pdfHeaders: ['Batch', 'Year', 'Section', 'Reg.', 'Strength', 'Class Advisor'],
          pdfRows: rows.map((r) => [String(r.Batch), String(r.Year), String(r.Section), String(r.Regulation), Number(r.Strength), String(r['Class Advisor'])]),
        };
      },
    },
    {
      id: 'attendance',
      title: '4. Attendance Compliance Report',
      description: 'Cumulative percentage, OD, absences, and shortage status (<75% / 75–89% / ≥90%).',
      build: () => {
        const rows = scopedStudents.map((s) => {
          const att = computeStudentAttendance(s.registerNumber, db.attendanceSessions);
          return {
            'Reg No': s.registerNumber,
            Name: s.name,
            'Yr/Sec': `Y${s.yearOfStudy}-${s.section}`,
            Present: att.present,
            OD: att.od,
            Absent: att.absent,
            'Att %': att.percentage,
            Status: att.percentage >= 90 ? 'Good' : att.percentage >= 75 ? 'Watch' : 'Shortage',
          };
        });
        return {
          rows,
          pdfHeaders: ['Reg No', 'Name', 'Yr/Sec', 'P', 'OD', 'A', 'Att %', 'Status'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Name, r['Yr/Sec'], r.Present, r.OD, r.Absent, r['Att %'], r.Status]),
        };
      },
    },
    {
      id: 'academic',
      title: '5. Academic Performance Report',
      description: 'CGPA, average internal score, subjects passed, and learner classification.',
      build: () => {
        const rows = scopedStudents.map((s) => {
          const ac = computeStudentAcademics(s.registerNumber, db.marks, db.courses);
          return {
            'Reg No': s.registerNumber,
            Name: s.name,
            'Yr/Sec': `Y${s.yearOfStudy}-${s.section}`,
            'Avg Internal': ac.averageInternal,
            CGPA: ac.cgpa,
            Arrears: ac.arrears,
            Category: ac.learnerCategory,
          };
        });
        return {
          rows,
          pdfHeaders: ['Reg No', 'Name', 'Yr/Sec', 'Internal (/40)', 'CGPA', 'Arrears', 'Category'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Name, r['Yr/Sec'], r['Avg Internal'], r.CGPA, r.Arrears, r.Category]),
        };
      },
    },
    {
      id: 'arrears',
      title: '6. Arrear Student Report',
      description: 'Students with one or more pending university exam arrears for remedial coaching.',
      build: () => {
        const rows = scopedStudents
          .map((s) => ({ s, ac: computeStudentAcademics(s.registerNumber, db.marks, db.courses) }))
          .filter((x) => x.ac.arrears > 0)
          .map(({ s, ac }) => ({
            'Reg No': s.registerNumber,
            Name: s.name,
            'Yr/Sec': `Y${s.yearOfStudy}-${s.section}`,
            'Arrear Count': ac.arrears,
            Subjects: ac.arrearCourses.join(', '),
            CGPA: ac.cgpa,
          }));
        return {
          rows,
          pdfHeaders: ['Reg No', 'Name', 'Yr/Sec', 'Arrears', 'Subject Codes', 'CGPA'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Name, r['Yr/Sec'], r['Arrear Count'], r.Subjects, r.CGPA]),
        };
      },
    },
    {
      id: 'mentoring',
      title: '7. Mentoring Summary Report',
      description: 'Chronological mentoring sessions, remedial interventions, and parent contacts.',
      build: () => {
        const rows = db.mentoring.map((m) => ({
          Date: m.date,
          'Reg No': m.registerNumber,
          Student: db.students.find((s) => s.registerNumber === m.registerNumber)?.name || '',
          Mentor: db.faculty.find((f) => f.id === m.mentorId)?.name || '',
          'Follow-up': m.followUpAction,
          Remarks: m.mentorRemarks,
        }));
        return {
          rows,
          pdfHeaders: ['Date', 'Reg No', 'Student', 'Mentor', 'Follow-up Action'],
          pdfRows: rows.map((r) => [r.Date, r['Reg No'], r.Student, r.Mentor, r['Follow-up']]),
        };
      },
    },
    {
      id: 'placement',
      title: '8. Placement Report',
      description: 'Selected students, companies, packages (LPA), higher studies, and ventures.',
      build: () => {
        const rows = db.placements.map((p) => ({
          'Reg No': p.registerNumber,
          Student: db.students.find((s) => s.registerNumber === p.registerNumber)?.name || '',
          Track: p.type,
          Company: p.companyName,
          Role: p.jobRole,
          'Package LPA': p.packageLpa,
          Status: p.selectionStatus,
        }));
        return {
          rows,
          pdfHeaders: ['Reg No', 'Student', 'Track', 'Company', 'Package', 'Status'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Student, r.Track, r.Company, r['Package LPA'] ? `Rs ${r['Package LPA']}` : '-', r.Status]),
        };
      },
    },
    {
      id: 'internship',
      title: '9. Internship & Industrial Training Report',
      description: 'Student internships, domains, durations, stipends, and completion status.',
      build: () => {
        const rows = db.internships.map((i) => ({
          'Reg No': i.registerNumber,
          Student: db.students.find((s) => s.registerNumber === i.registerNumber)?.name || '',
          Company: i.companyName,
          Domain: i.domain,
          Duration: `${i.durationWeeks} weeks`,
          Status: i.status,
        }));
        return {
          rows,
          pdfHeaders: ['Reg No', 'Student', 'Company', 'Domain', 'Duration', 'Status'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Student, r.Company, r.Domain, r.Duration, r.Status]),
        };
      },
    },
    {
      id: 'achievements',
      title: '10. Student Achievement Report',
      description: 'Symposiums, papers, sports, certifications, value-added courses, and awards.',
      build: () => {
        const rows = db.achievements.map((a) => ({
          'Reg No': a.registerNumber,
          Student: db.students.find((s) => s.registerNumber === a.registerNumber)?.name || '',
          Category: a.category,
          Title: a.title,
          Level: a.level,
          Outcome: a.outcome,
          Date: a.date,
        }));
        return {
          rows,
          pdfHeaders: ['Reg No', 'Student', 'Category', 'Title', 'Level', 'Outcome'],
          pdfRows: rows.map((r) => [r['Reg No'], r.Student, r.Category, r.Title, r.Level, r.Outcome]),
        };
      },
    },
    {
      id: 'nba',
      title: '11. NBA Documentation Attainment Report',
      description: 'Direct & indirect CO attainment averages and feedback scores per course.',
      build: () => {
        const rows = db.nbaAttainment.map((n) => {
          const calc = computeNBAAttainment(n);
          return {
            Course: n.courseCode,
            'Academic Year': n.academicYear,
            Sem: n.semester,
            'Avg CO': calc.avgCOAttainment,
            'Target %': n.targetPercent,
            'Exit Responses': n.exitSurveyResponses,
            'Feedback /5': n.studentFeedbackScore,
          };
        });
        return {
          rows,
          pdfHeaders: ['Course', 'Year', 'Sem', 'Avg CO (/3)', 'Target %', 'Responses', 'Feedback'],
          pdfRows: rows.map((r) => [r.Course, r['Academic Year'], r.Sem, r['Avg CO'], r['Target %'], r['Exit Responses'], r['Feedback /5']]),
        };
      },
    },
    {
      id: 'annual',
      title: '12. Department Annual Report',
      description: 'Executive summary combining strength, faculty, placements, projects, and honors.',
      build: () => {
        const plc = computePlacementSummary(db.students, db.placements);
        const rows = [
          { Metric: 'Total Students (DEMO DATA)', Value: db.students.length },
          { Metric: 'Active Faculty Members', Value: db.faculty.length },
          { Metric: 'Admission Batches', Value: db.batches.length },
          { Metric: 'Courses Managed', Value: db.courses.length },
          { Metric: 'Placement Rate (Final Year)', Value: `${plc.placementRate}%` },
          { Metric: 'Average Package (LPA)', Value: `Rs ${plc.avgPackage}` },
          { Metric: 'Internships Logged', Value: db.internships.length },
          { Metric: 'Capstone & Research Projects', Value: db.projects.length },
          { Metric: 'Student Achievements', Value: db.achievements.length },
        ];
        return {
          rows,
          pdfHeaders: ['Institutional Metric', 'Recorded Value'],
          pdfRows: rows.map((r) => [r.Metric, r.Value]),
        };
      },
    },
  ];

  const runExport = (def: ReportDef, format: 'xlsx' | 'csv' | 'pdf') => {
    const built = def.build();
    const safeFile = `ACT_MECH_${def.id}_${new Date().toISOString().slice(0, 10)}`;
    if (built.rows.length === 0) {
      showToast('No matching rows to export for the selected filters.', 'info');
      return;
    }
    if (format === 'xlsx') exportRowsToExcel(built.rows, def.id, safeFile);
    else if (format === 'csv') exportRowsToCSV(built.rows, safeFile);
    else exportTableToPDF(def.title, `Filter: Year ${yearFilter} / Section ${secFilter}`, built.pdfHeaders, built.pdfRows, safeFile);
    showToast(`Exported ${def.title} (${format.toUpperCase()})`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Institutional Report Generator"
        subtitle="Generate all 12 ACT Mechanical Engineering departmental reports in Excel (.xlsx), CSV, and branded PDF formats."
        actions={
          <div className="flex items-center gap-2">
            <select aria-label="Filter year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={`${SELECT_CLS} text-xs`}>
              <option value="ALL">All Years</option>
              {[1, 2, 3, 4].map((y) => <option key={y} value={String(y)}>Year {y}</option>)}
            </select>
            <select aria-label="Filter section" value={secFilter} onChange={(e) => setSecFilter(e.target.value)} className={`${SELECT_CLS} text-xs`}>
              <option value="ALL">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((rep) => (
          <div key={rep.id} className="bg-white border border-[#E2E6ED] rounded-lg p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#0B1F3A]">{rep.title}</h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{rep.description}</p>
            </div>
            <div className="pt-3 border-t border-[#EEF1F5] flex items-center gap-2">
              <button
                type="button"
                onClick={() => runExport(rep, 'xlsx')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0B1F3A] bg-[#F4F6F9] border border-[#D4DAE3] rounded hover:bg-slate-200/70 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={() => runExport(rep, 'csv')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#D4DAE3] rounded hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => runExport(rep, 'pdf')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#0B1F3A] rounded hover:bg-[#16325C] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
