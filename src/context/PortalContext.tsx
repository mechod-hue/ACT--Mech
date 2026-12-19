import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AcademicMarkRecord,
  AcademicYearConfig,
  AchievementRecord,
  AttendanceSession,
  BatchConfig,
  CircularNotice,
  CourseMaterial,
  CourseSubject,
  FacultyMember,
  GlobalFilters,
  InternshipRecord,
  MentoringRecord,
  ModuleId,
  NBACourseAttainment,
  PlacementRecord,
  PortalDatabase,
  PortalUser,
  ProjectRecord,
  StudentDocumentMeta,
  StudentRecord,
  UserRole,
} from '../types/portal';
import {
  createAuditEntry,
  loadDatabase,
  loadSessionUserId,
  resetToDemoDatabase,
  saveDatabase,
  saveSessionUserId,
} from '../utils/storage';
import { canAccessModule, ROLE_META } from '../utils/permissions';

interface PortalContextValue {
  db: PortalDatabase;
  currentUser: PortalUser | null;
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  filters: GlobalFilters;
  setFilters: React.Dispatch<React.SetStateAction<GlobalFilters>>;
  selectedStudentReg: string | null;
  setSelectedStudentReg: (reg: string | null) => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Auth
  loginWithCredentials: (identifier: string, password: string) => { ok: boolean; error?: string };
  loginAsDemoRole: (role: UserRole) => void;
  logout: () => void;

  // Derived scoped data (students see only themselves, others see filtered)
  visibleStudents: StudentRecord[];
  filteredStudents: StudentRecord[];

  // CRUD Mutations
  upsertStudent: (student: StudentRecord, isNew: boolean) => void;
  bulkUpsertStudents: (students: StudentRecord[]) => { added: number; updated: number };
  deleteStudent: (registerNumber: string) => void;
  addAcademicYear: (ay: AcademicYearConfig) => void;
  upsertBatch: (batch: BatchConfig, isNew: boolean) => void;
  promoteBatchSemester: (batchId: string) => void;
  upsertFaculty: (member: FacultyMember, isNew: boolean) => void;
  deleteFaculty: (id: string) => void;
  upsertUserAccount: (user: PortalUser) => void;
  recordAttendanceSession: (session: AttendanceSession, editNote?: string) => void;
  upsertMarkRecord: (mark: AcademicMarkRecord) => void;
  addMentoringRecord: (record: MentoringRecord) => void;
  upsertCourse: (course: CourseSubject, isNew: boolean) => void;
  addCourseMaterial: (courseCode: string, material: CourseMaterial) => void;
  upsertNBAAttainment: (record: NBACourseAttainment) => void;
  upsertPlacement: (record: PlacementRecord, isNew: boolean) => void;
  upsertInternship: (record: InternshipRecord, isNew: boolean) => void;
  upsertProject: (record: ProjectRecord, isNew: boolean) => void;
  addAchievement: (record: AchievementRecord) => void;
  addDocumentMeta: (doc: StudentDocumentMeta) => void;
  deleteDocumentMeta: (id: string) => void;
  addCircular: (circular: CircularNotice) => void;
  deleteCircular: (id: string) => void;
  restoreDatabaseJson: (jsonText: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

const DEFAULT_FILTERS: GlobalFilters = {
  academicYear: 'ALL',
  regulation: 'ALL',
  yearOfStudy: 'ALL',
  semester: 'ALL',
  section: 'ALL',
};

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<PortalDatabase>(() => loadDatabase());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => loadSessionUserId());
  const [activeModule, setActiveModuleState] = useState<ModuleId>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [selectedStudentReg, setSelectedStudentReg] = useState<string | null>(null);
  const [toast, setToast] = useState<PortalContextValue['toast']>(null);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === sessionUserId && u.active) || null,
    [db.users, sessionUserId]
  );

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  const setActiveModule = (m: ModuleId) => {
    if (!currentUser) return;
    if (canAccessModule(currentUser.role, m)) {
      setActiveModuleState(m);
    } else {
      showToast('You do not have permission to access this module.', 'error');
    }
  };

  const withAudit = (
    prev: PortalDatabase,
    module: string,
    action: string,
    details: string
  ): PortalDatabase['auditLogs'] => {
    const entry = createAuditEntry(
      currentUser?.name || 'System',
      currentUser?.role || 'HOD',
      module,
      action,
      details
    );
    return [entry, ...prev.auditLogs].slice(0, 200);
  };

  const loginWithCredentials = (identifier: string, password: string) => {
    const norm = identifier.trim().toLowerCase();
    const user = db.users.find(
      (u) =>
        u.active &&
        (u.username.toLowerCase() === norm || u.email.toLowerCase() === norm)
    );
    if (!user) return { ok: false, error: 'Account not found. Check your username or email.' };
    if (user.passwordHash !== password) return { ok: false, error: 'Incorrect password.' };

    const updatedUsers = db.users.map((u) =>
      u.id === user.id ? { ...u, lastLogin: new Date().toISOString() } : u
    );
    setDb((prev) => ({
      ...prev,
      users: updatedUsers,
      auditLogs: [
        createAuditEntry(user.name, user.role, 'Auth', 'Sign In', `Authenticated as ${user.role}`),
        ...prev.auditLogs,
      ].slice(0, 200),
    }));
    setSessionUserId(user.id);
    saveSessionUserId(user.id);
    setActiveModuleState(ROLE_META[user.role].defaultModule);
    setFilters(DEFAULT_FILTERS);
    showToast(`Welcome back, ${user.name}`);
    return { ok: true };
  };

  const loginAsDemoRole = (role: UserRole) => {
    const user = db.users.find((u) => u.role === role && u.active);
    if (!user) return;
    setSessionUserId(user.id);
    saveSessionUserId(user.id);
    setActiveModuleState(ROLE_META[role].defaultModule);
    setFilters(DEFAULT_FILTERS);
    setDb((prev) => ({
      ...prev,
      auditLogs: [
        createAuditEntry(user.name, user.role, 'Auth', 'Demo Sign In', `Switched to ${ROLE_META[role].shortLabel} session`),
        ...prev.auditLogs,
      ].slice(0, 200),
    }));
    showToast(`Signed in as ${ROLE_META[role].label} (DEMO)`);
  };

  const logout = () => {
    setSessionUserId(null);
    saveSessionUserId(null);
    setSelectedStudentReg(null);
    setGlobalSearch('');
  };

  const visibleStudents = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'STUDENT') {
      return db.students.filter((s) => s.registerNumber === currentUser.linkedRegisterNumber);
    }
    return db.students;
  }, [db.students, currentUser]);

  const filteredStudents = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return visibleStudents.filter((s) => {
      if (filters.regulation !== 'ALL' && s.regulation !== filters.regulation) return false;
      if (filters.yearOfStudy !== 'ALL' && String(s.yearOfStudy) !== filters.yearOfStudy) return false;
      if (filters.semester !== 'ALL' && String(s.semester) !== filters.semester) return false;
      if (filters.section !== 'ALL' && s.section !== filters.section) return false;
      if (q) {
        const match =
          s.registerNumber.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [visibleStudents, filters, globalSearch]);

  const upsertStudent = (student: StudentRecord, isNew: boolean) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const exists = prev.students.some((s) => s.registerNumber === student.registerNumber);
      const nextStudents = exists
        ? prev.students.map((s) =>
            s.registerNumber === student.registerNumber ? { ...student, updatedAt: now } : s
          )
        : [{ ...student, createdAt: now, updatedAt: now }, ...prev.students];
      return {
        ...prev,
        meta: { ...prev.meta, lastUpdated: now },
        students: nextStudents,
        auditLogs: withAudit(prev, 'Students', isNew ? 'Added Student' : 'Updated Student', `${student.registerNumber} — ${student.name}`),
      };
    });
    showToast(isNew ? `Added student ${student.name}` : `Updated profile for ${student.name}`);
  };

  const bulkUpsertStudents = (incoming: StudentRecord[]) => {
    let added = 0;
    let updated = 0;
    const now = new Date().toISOString();
    setDb((prev) => {
      const map = new Map(prev.students.map((s) => [s.registerNumber, s]));
      for (const st of incoming) {
        if (map.has(st.registerNumber)) {
          updated++;
          map.set(st.registerNumber, { ...map.get(st.registerNumber)!, ...st, updatedAt: now });
        } else {
          added++;
          map.set(st.registerNumber, { ...st, createdAt: now, updatedAt: now });
        }
      }
      return {
        ...prev,
        meta: { ...prev.meta, lastUpdated: now },
        students: Array.from(map.values()),
        auditLogs: withAudit(prev, 'Bulk Import', 'Imported Students', `Added ${added}, Updated ${updated} student records via spreadsheet`),
      };
    });
    showToast(`Bulk import complete: ${added} added, ${updated} updated`);
    return { added, updated };
  };

  const deleteStudent = (registerNumber: string) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.registerNumber !== registerNumber),
      auditLogs: withAudit(prev, 'Students', 'Deleted Student', `Removed register number ${registerNumber}`),
    }));
    if (selectedStudentReg === registerNumber) setSelectedStudentReg(null);
    showToast(`Removed student ${registerNumber}`, 'info');
  };

  const addAcademicYear = (ay: AcademicYearConfig) => {
    setDb((prev) => ({
      ...prev,
      academicYears: [
        ay,
        ...prev.academicYears.map((y) => (ay.isCurrent ? { ...y, isCurrent: false } : y)),
      ],
      auditLogs: withAudit(prev, 'Batches', 'Added Academic Year', `Created academic year ${ay.label}`),
    }));
    showToast(`Academic year ${ay.label} created`);
  };

  const upsertBatch = (batch: BatchConfig, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      batches: isNew
        ? [batch, ...prev.batches]
        : prev.batches.map((b) => (b.id === batch.id ? batch : b)),
      auditLogs: withAudit(prev, 'Batches', isNew ? 'Created Batch' : 'Updated Batch', `${batch.label} (${batch.regulation})`),
    }));
    showToast(isNew ? `Batch ${batch.label} added` : `Batch ${batch.label} updated`);
  };

  const promoteBatchSemester = (batchId: string) => {
    setDb((prev) => {
      const target = prev.batches.find((b) => b.id === batchId);
      if (!target || target.currentSemester >= 8) return prev;
      const nextSem = (target.currentSemester + 1) as BatchConfig['currentSemester'];
      const nextYear = Math.ceil(nextSem / 2) as BatchConfig['yearOfStudy'];
      return {
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batchId ? { ...b, currentSemester: nextSem, yearOfStudy: nextYear } : b
        ),
        students: prev.students.map((s) =>
          s.batchId === batchId ? { ...s, semester: nextSem, yearOfStudy: nextYear, updatedAt: new Date().toISOString() } : s
        ),
        auditLogs: withAudit(prev, 'Batches', 'Semester Promotion', `Promoted batch ${target.label} to Semester ${nextSem} (Year ${nextYear})`),
      };
    });
    showToast('Batch promoted to next semester');
  };

  const upsertFaculty = (member: FacultyMember, isNew: boolean) => {
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      faculty: isNew
        ? [{ ...member, createdAt: now, updatedAt: now }, ...prev.faculty]
        : prev.faculty.map((f) => (f.id === member.id ? { ...member, updatedAt: now } : f)),
      auditLogs: withAudit(prev, 'Faculty', isNew ? 'Added Faculty' : 'Updated Faculty', `${member.name} (${member.designation})`),
    }));
    showToast(isNew ? `Added ${member.name}` : `Updated ${member.name}`);
  };

  const deleteFaculty = (id: string) => {
    setDb((prev) => ({
      ...prev,
      faculty: prev.faculty.filter((f) => f.id !== id),
      auditLogs: withAudit(prev, 'Faculty', 'Deleted Faculty', `Removed faculty ID ${id}`),
    }));
    showToast('Faculty record removed', 'info');
  };

  const upsertUserAccount = (user: PortalUser) => {
    setDb((prev) => {
      const exists = prev.users.some((u) => u.id === user.id);
      return {
        ...prev,
        users: exists ? prev.users.map((u) => (u.id === user.id ? user : u)) : [user, ...prev.users],
        auditLogs: withAudit(prev, 'Access Control', exists ? 'Updated User Account' : 'Provisioned Account', `${user.username} (${user.role})`),
      };
    });
    showToast(`Saved login account for ${user.username}`);
  };

  const recordAttendanceSession = (session: AttendanceSession, editNote?: string) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const existing = prev.attendanceSessions.find((a) => a.id === session.id);
      const nextSession: AttendanceSession = existing
        ? {
            ...session,
            auditTrail: [
              {
                modifiedBy: currentUser?.name || 'Faculty',
                modifiedAt: now,
                note: editNote || 'Updated attendance marks',
              },
              ...existing.auditTrail,
            ],
          }
        : {
            ...session,
            auditTrail: [
              {
                modifiedBy: currentUser?.name || 'Faculty',
                modifiedAt: now,
                note: editNote || 'Initial attendance entry',
              },
            ],
          };
      return {
        ...prev,
        attendanceSessions: existing
          ? prev.attendanceSessions.map((a) => (a.id === session.id ? nextSession : a))
          : [nextSession, ...prev.attendanceSessions],
        auditLogs: withAudit(prev, 'Attendance', existing ? 'Updated Session' : 'Recorded Session', `${session.courseCode} Sec ${session.section} on ${session.date}`),
      };
    });
    showToast(`Saved attendance for ${session.courseCode} (Sec ${session.section})`);
  };

  const upsertMarkRecord = (mark: AcademicMarkRecord) => {
    setDb((prev) => {
      const exists = prev.marks.some((m) => m.id === mark.id);
      return {
        ...prev,
        marks: exists ? prev.marks.map((m) => (m.id === mark.id ? mark : m)) : [mark, ...prev.marks],
        auditLogs: withAudit(prev, 'Academics', exists ? 'Updated Marks' : 'Entered Marks', `${mark.registerNumber} · ${mark.courseCode}`),
      };
    });
    showToast(`Saved academic marks for ${mark.registerNumber}`);
  };

  const addMentoringRecord = (record: MentoringRecord) => {
    setDb((prev) => ({
      ...prev,
      mentoring: [record, ...prev.mentoring],
      auditLogs: withAudit(prev, 'Mentoring', 'Logged Mentoring Session', `${record.registerNumber} (${record.meetingMonth})`),
    }));
    showToast('Mentoring record saved securely');
  };

  const upsertCourse = (course: CourseSubject, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      courses: isNew
        ? [course, ...prev.courses]
        : prev.courses.map((c) => (c.code === course.code ? course : c)),
      auditLogs: withAudit(prev, 'Courses', isNew ? 'Added Course' : 'Updated Course', `${course.code} — ${course.title}`),
    }));
    showToast(`${course.code} saved`);
  };

  const addCourseMaterial = (courseCode: string, material: CourseMaterial) => {
    setDb((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.code === courseCode ? { ...c, materials: [material, ...c.materials] } : c
      ),
      auditLogs: withAudit(prev, 'Courses', 'Uploaded Material', `${courseCode}: ${material.title}`),
    }));
    showToast(`Added "${material.title}" to ${courseCode}`);
  };

  const upsertNBAAttainment = (record: NBACourseAttainment) => {
    setDb((prev) => {
      const exists = prev.nbaAttainment.some(
        (n) => n.courseCode === record.courseCode && n.academicYear === record.academicYear
      );
      return {
        ...prev,
        nbaAttainment: exists
          ? prev.nbaAttainment.map((n) =>
              n.courseCode === record.courseCode && n.academicYear === record.academicYear ? record : n
            )
          : [record, ...prev.nbaAttainment],
        auditLogs: withAudit(prev, 'NBA Attainment', 'Updated CO-PO Attainment', `${record.courseCode} (${record.academicYear})`),
      };
    });
    showToast(`Saved NBA attainment for ${record.courseCode}`);
  };

  const upsertPlacement = (record: PlacementRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      placements: isNew
        ? [record, ...prev.placements]
        : prev.placements.map((p) => (p.id === record.id ? record : p)),
      auditLogs: withAudit(prev, 'Placements', isNew ? 'Added Placement Record' : 'Updated Placement', `${record.registerNumber} — ${record.companyName}`),
    }));
    showToast(`Saved ${record.type} record for ${record.registerNumber}`);
  };

  const upsertInternship = (record: InternshipRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      internships: isNew
        ? [record, ...prev.internships]
        : prev.internships.map((i) => (i.id === record.id ? record : i)),
      auditLogs: withAudit(prev, 'Internships', isNew ? 'Added Internship' : 'Updated Internship', `${record.registerNumber} — ${record.companyName}`),
    }));
    showToast(`Saved internship record for ${record.registerNumber}`);
  };

  const upsertProject = (record: ProjectRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      projects: isNew
        ? [record, ...prev.projects]
        : prev.projects.map((p) => (p.id === record.id ? record : p)),
      auditLogs: withAudit(prev, 'Projects', isNew ? 'Created Project' : 'Updated Project', record.title),
    }));
    showToast(isNew ? 'Project added' : 'Project evaluation updated');
  };

  const addAchievement = (record: AchievementRecord) => {
    setDb((prev) => ({
      ...prev,
      achievements: [record, ...prev.achievements],
      auditLogs: withAudit(prev, 'Achievements', 'Added Achievement', `${record.registerNumber}: ${record.title}`),
    }));
    showToast('Achievement recorded');
  };

  const addDocumentMeta = (doc: StudentDocumentMeta) => {
    setDb((prev) => ({
      ...prev,
      documents: [doc, ...prev.documents],
      auditLogs: withAudit(prev, 'Documents', 'Uploaded Document', `${doc.registerNumber} — ${doc.type}`),
    }));
    showToast(`Document "${doc.fileName}" added to repository`);
  };

  const deleteDocumentMeta = (id: string) => {
    setDb((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
      auditLogs: withAudit(prev, 'Documents', 'Removed Document', `Deleted document ${id}`),
    }));
    showToast('Document removed', 'info');
  };

  const addCircular = (circular: CircularNotice) => {
    setDb((prev) => ({
      ...prev,
      circulars: [circular, ...prev.circulars],
      auditLogs: withAudit(prev, 'Circulars', 'Published Notice', circular.title),
    }));
    showToast(`Published "${circular.title}"`);
  };

  const deleteCircular = (id: string) => {
    setDb((prev) => ({
      ...prev,
      circulars: prev.circulars.filter((c) => c.id !== id),
      auditLogs: withAudit(prev, 'Circulars', 'Deleted Notice', `Removed notice ${id}`),
    }));
    showToast('Notice removed', 'info');
  };

  const restoreDatabaseJson = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as PortalDatabase;
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.faculty)) {
        return { ok: false, error: 'Invalid ACT LMS backup file structure.' };
      }
      setDb(parsed);
      saveDatabase(parsed);
      showToast('Database backup restored successfully');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  };

  const resetDemoData = () => {
    const fresh = resetToDemoDatabase();
    setDb(fresh);
    showToast('Reset portal to fresh DEMO DATA');
  };

  return (
    <PortalContext.Provider
      value={{
        db,
        currentUser,
        activeModule,
        setActiveModule,
        globalSearch,
        setGlobalSearch,
        filters,
        setFilters,
        selectedStudentReg,
        setSelectedStudentReg,
        toast,
        showToast,
        loginWithCredentials,
        loginAsDemoRole,
        logout,
        visibleStudents,
        filteredStudents,
        upsertStudent,
        bulkUpsertStudents,
        deleteStudent,
        addAcademicYear,
        upsertBatch,
        promoteBatchSemester,
        upsertFaculty,
        deleteFaculty,
        upsertUserAccount,
        recordAttendanceSession,
        upsertMarkRecord,
        addMentoringRecord,
        upsertCourse,
        addCourseMaterial,
        upsertNBAAttainment,
        upsertPlacement,
        upsertInternship,
        upsertProject,
        addAchievement,
        addDocumentMeta,
        deleteDocumentMeta,
        addCircular,
        deleteCircular,
        restoreDatabaseJson,
        resetDemoData,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
