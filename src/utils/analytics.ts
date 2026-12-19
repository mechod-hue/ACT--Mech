import {
  AcademicMarkRecord,
  AttendanceSession,
  CourseSubject,
  NBACourseAttainment,
  PlacementRecord,
  StudentRecord,
} from '../types/portal';

const GRADE_POINTS: Record<AcademicMarkRecord['universityGrade'], number> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  U: 0,
  Pending: 0,
};

export function getAttendanceBand(pct: number): {
  label: string;
  band: 'green' | 'yellow' | 'red';
  textClass: string;
  dotClass: string;
  barClass: string;
  bgTintClass: string;
} {
  if (pct >= 90) {
    return {
      label: 'Good (≥90%)',
      band: 'green',
      textClass: 'text-emerald-700',
      dotClass: 'bg-emerald-600',
      barClass: 'bg-emerald-600',
      bgTintClass: 'bg-emerald-50 border-emerald-200',
    };
  }
  if (pct >= 75) {
    return {
      label: 'Satisfactory (75–89%)',
      band: 'yellow',
      textClass: 'text-amber-700',
      dotClass: 'bg-amber-500',
      barClass: 'bg-amber-500',
      bgTintClass: 'bg-amber-50 border-amber-200',
    };
  }
  return {
    label: 'Shortage (<75%)',
    band: 'red',
    textClass: 'text-red-700',
    dotClass: 'bg-red-600',
    barClass: 'bg-red-600',
    bgTintClass: 'bg-red-50 border-red-200',
  };
}

export function computeStudentAttendance(
  registerNumber: string,
  sessions: AttendanceSession[],
  courseCode?: string
): { attended: number; total: number; present: number; od: number; absent: number; percentage: number } {
  let present = 0;
  let od = 0;
  let absent = 0;
  for (const s of sessions) {
    if (courseCode && s.courseCode !== courseCode) continue;
    const status = s.records[registerNumber];
    if (!status) continue;
    if (status === 'P') present++;
    else if (status === 'OD') od++;
    else if (status === 'A') absent++;
  }
  const attended = present + od;
  const total = attended + absent;
  const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;
  return { attended, total, present, od, absent, percentage };
}

export function computeInternalScore(m: AcademicMarkRecord): number {
  // Normalized internal out of 40 (Anna University style weightage)
  const iatAvg = m.iat3 !== undefined ? (m.iat1 + m.iat2 + m.iat3) / 3 : (m.iat1 + m.iat2) / 2;
  const iatScaled = (iatAvg / 50) * 20;
  const modelScaled = (m.model / 100) * 10;
  const assignScaled = (m.assignment / 20) * 6;
  const quizScaled = (m.quiz / 20) * 4;
  return Math.round((iatScaled + modelScaled + assignScaled + quizScaled) * 10) / 10;
}

export function computeStudentAcademics(
  registerNumber: string,
  marks: AcademicMarkRecord[],
  courses: CourseSubject[]
): {
  cgpa: number;
  sgpa: number;
  totalSubjects: number;
  passed: number;
  arrears: number;
  arrearCourses: string[];
  learnerCategory: 'Advanced Learner' | 'Steady Learner' | 'Slow Learner';
  averageInternal: number;
} {
  const courseMap = new Map(courses.map((c) => [c.code, c]));
  const studentMarks = marks.filter((m) => m.registerNumber === registerNumber);

  if (studentMarks.length === 0) {
    return {
      cgpa: 0,
      sgpa: 0,
      totalSubjects: 0,
      passed: 0,
      arrears: 0,
      arrearCourses: [],
      learnerCategory: 'Steady Learner',
      averageInternal: 0,
    };
  }

  let totalCredits = 0;
  let weightedPoints = 0;
  let passed = 0;
  let arrears = 0;
  const arrearCourses: string[] = [];
  let internalSum = 0;

  for (const m of studentMarks) {
    internalSum += computeInternalScore(m);
    const credits = courseMap.get(m.courseCode)?.credits ?? 3;
    if (m.universityResult === 'Pass') {
      passed++;
      totalCredits += credits;
      weightedPoints += GRADE_POINTS[m.universityGrade] * credits;
    } else if (m.universityResult === 'Arrear') {
      arrears++;
      arrearCourses.push(m.courseCode);
      totalCredits += credits;
    }
  }

  const cgpa = totalCredits > 0 ? Math.round((weightedPoints / totalCredits) * 100) / 100 : 0;
  const averageInternal = Math.round((internalSum / studentMarks.length) * 10) / 10;

  let learnerCategory: 'Advanced Learner' | 'Steady Learner' | 'Slow Learner' = 'Steady Learner';
  if (arrears >= 2 || (cgpa > 0 && cgpa < 6.2) || averageInternal < 22) {
    learnerCategory = 'Slow Learner';
  } else if (arrears === 0 && (cgpa >= 8.4 || averageInternal >= 32)) {
    learnerCategory = 'Advanced Learner';
  }

  return {
    cgpa,
    sgpa: cgpa,
    totalSubjects: studentMarks.length,
    passed,
    arrears,
    arrearCourses,
    learnerCategory,
    averageInternal,
  };
}

export function computeNBAAttainment(record: NBACourseAttainment): {
  overallCO: number[];
  poAttainment: number[];
  psoAttainment: number[];
  avgCOAttainment: number;
} {
  // 80% Direct + 20% Indirect (standard NBA formula)
  const overallCO = record.directCO.map((d, idx) => {
    const ind = record.indirectCO[idx] ?? 0;
    return Math.round((0.8 * d + 0.2 * ind) * 100) / 100;
  });

  const avgCOAttainment =
    overallCO.length > 0
      ? Math.round((overallCO.reduce((a, b) => a + b, 0) / overallCO.length) * 100) / 100
      : 0;

  const poAttainment = Array.from({ length: 12 }, (_, poIdx) => {
    let weightedSum = 0;
    let weightTotal = 0;
    for (let coIdx = 0; coIdx < record.coPoMatrix.length; coIdx++) {
      const level = record.coPoMatrix[coIdx][poIdx] ?? 0;
      if (level > 0) {
        weightedSum += (overallCO[coIdx] ?? 0) * level;
        weightTotal += level;
      }
    }
    return weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 100) / 100 : 0;
  });

  const psoAttainment = Array.from({ length: 3 }, (_, psoIdx) => {
    let weightedSum = 0;
    let weightTotal = 0;
    for (let coIdx = 0; coIdx < record.coPsoMatrix.length; coIdx++) {
      const level = record.coPsoMatrix[coIdx][psoIdx] ?? 0;
      if (level > 0) {
        weightedSum += (overallCO[coIdx] ?? 0) * level;
        weightTotal += level;
      }
    }
    return weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 100) / 100 : 0;
  });

  return { overallCO, poAttainment, psoAttainment, avgCOAttainment };
}

export function computePlacementSummary(
  students: StudentRecord[],
  placements: PlacementRecord[]
): {
  eligibleCount: number;
  placedCount: number;
  higherEdCount: number;
  entrepreneurCount: number;
  placementRate: number;
  avgPackage: number;
  maxPackage: number;
} {
  const finalYearRegs = new Set(students.filter((s) => s.yearOfStudy === 4).map((s) => s.registerNumber));
  const relevantPlacements = placements.filter(
    (p) => finalYearRegs.size === 0 || finalYearRegs.has(p.registerNumber) || students.some((s) => s.registerNumber === p.registerNumber)
  );
  const placedRegs = new Set(
    relevantPlacements.filter((p) => p.type === 'Placement' && p.selectionStatus === 'Selected').map((p) => p.registerNumber)
  );
  const higherEdRegs = new Set(
    relevantPlacements.filter((p) => p.type === 'Higher Education').map((p) => p.registerNumber)
  );
  const entRegs = new Set(
    relevantPlacements.filter((p) => p.type === 'Entrepreneurship').map((p) => p.registerNumber)
  );
  const packages = relevantPlacements
    .filter((p) => p.type === 'Placement' && p.selectionStatus === 'Selected' && p.packageLpa > 0)
    .map((p) => p.packageLpa);

  const eligibleCount = finalYearRegs.size || Math.max(1, placedRegs.size);
  const placementRate = Math.min(100, Math.round((placedRegs.size / eligibleCount) * 1000) / 10);
  const avgPackage = packages.length > 0 ? Math.round((packages.reduce((a, b) => a + b, 0) / packages.length) * 100) / 100 : 0;
  const maxPackage = packages.length > 0 ? Math.max(...packages) : 0;

  return {
    eligibleCount,
    placedCount: placedRegs.size,
    higherEdCount: higherEdRegs.size,
    entrepreneurCount: entRegs.size,
    placementRate,
    avgPackage,
    maxPackage,
  };
}
