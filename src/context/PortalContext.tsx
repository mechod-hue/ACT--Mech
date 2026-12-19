import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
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
import { createDemoDatabase } from '../data/demoData';
import { canAccessModule, ROLE_META } from '../utils/permissions';
import { auth, googleProvider } from '../firebase/config';
import {
  deleteFirestoreDoc,
  ensureFirebaseUserProfile,
  loadPortalFromFirestore,
  seedDemoDatabaseToFirestore,
  writeFirestoreAuditLog,
  writeFirestoreDoc,
} from '../firebase/firestoreService';

export type StorageMode = 'firebase' | 'local';

interface PortalContextValue {
  db: PortalDatabase;
  currentUser: PortalUser | null;
  authReady: boolean;
  cloudLoading: boolean;
  cloudSeededDemo: boolean;
  storageMode: StorageMode;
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
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  loginWithCredentials: (identifier: string, password: string) => { ok: boolean; error?: string };
  loginAsDemoRole: (role: UserRole) => void;
  logout: () => Promise<void>;

  // Cloud actions
  refreshFromCloud: () => Promise<void>;
  seedDemoToCloud: () => Promise<void>;

  // Derived scoped data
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
  const [localSessionUserId, setLocalSessionUserId] = useState<string | null>(() => loadSessionUserId());
  const [firebaseUser, setFirebaseUser] = useState<PortalUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudSeededDemo, setCloudSeededDemo] = useState(false);
  const [activeModule, setActiveModuleState] = useState<ModuleId>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [selectedStudentReg, setSelectedStudentReg] = useState<string | null>(null);
  const [toast, setToast] = useState<PortalContextValue['toast']>(null);

  const storageMode: StorageMode = firebaseUser ? 'firebase' : 'local';

  const currentUser = useMemo(() => {
    if (firebaseUser) return firebaseUser;
    return db.users.find((u) => u.id === localSessionUserId && u.active) || null;
  }, [firebaseUser, db.users, localSessionUserId]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  // Persist local mode snapshots to localStorage
  useEffect(() => {
    if (storageMode === 'local') {
      saveDatabase(db);
    }
  }, [db, storageMode]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbAuthUser) => {
      if (!fbAuthUser) {
        setFirebaseUser(null);
        setAuthReady(true);
        return;
      }
      setCloudLoading(true);
      try {
        const profile = await ensureFirebaseUserProfile({
          uid: fbAuthUser.uid,
          email: fbAuthUser.email || '',
          displayName: fbAuthUser.displayName || '',
          photoURL: fbAuthUser.photoURL || undefined,
          emailVerified: fbAuthUser.emailVerified,
        });
        setFirebaseUser(profile);
        setLocalSessionUserId(null);
        saveSessionUserId(null);
        setActiveModuleState(ROLE_META[profile.role].defaultModule);

        const loaded = await loadPortalFromFirestore(profile);
        setCloudSeededDemo(loaded.seededDemo);
        setDb((prev) => ({
          meta: {
            version: '1.0.0',
            datasetLabel: loaded.seededDemo ? 'DEMO DATA' : 'INSTITUTIONAL',
            lastUpdated: new Date().toISOString(),
          },
          users: loaded.db.users ?? [profile],
          academicYears: loaded.db.academicYears ?? [],
          batches: loaded.db.batches ?? [],
          faculty: loaded.db.faculty ?? [],
          students: loaded.db.students ?? [],
          courses: loaded.db.courses ?? [],
          attendanceSessions: loaded.db.attendanceSessions ?? [],
          marks: loaded.db.marks ?? [],
          mentoring: loaded.db.mentoring ?? [],
          nbaAttainment: loaded.db.nbaAttainment ?? [],
          placements: loaded.db.placements ?? [],
          internships: loaded.db.internships ?? [],
          projects: loaded.db.projects ?? [],
          achievements: loaded.db.achievements ?? [],
          documents: loaded.db.documents ?? [],
          circulars: loaded.db.circulars ?? [],
          auditLogs: loaded.db.auditLogs ?? prev.auditLogs.slice(0, 0),
        }));
      } catch (err) {
        console.error('Firebase initialization failed:', err);
        showToast('Signed in, but could not load Firestore data.', 'error');
      } finally {
        setCloudLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const syncWrite = (col: string, id: string, data: Record<string, unknown>) => {
    if (storageMode !== 'firebase') return;
    void writeFirestoreDoc(col, id, data).catch((err) => {
      showToast('Cloud save failed. Check your role permissions.', 'error');
      console.error(err);
    });
  };

  const syncDelete = (col: string, id: string) => {
    if (storageMode !== 'firebase') return;
    void deleteFirestoreDoc(col, id).catch((err) => {
      showToast('Cloud delete failed. Check your permissions.', 'error');
      console.error(err);
    });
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
    if (storageMode === 'firebase' && firebaseUser) {
      void writeFirestoreAuditLog({
        id: entry.id,
        userId: firebaseUser.id,
        userName: entry.userName,
        userRole: entry.userRole,
        module,
        action,
        details,
      });
    }
    return [entry, ...prev.auditLogs].slice(0, 200);
  };

  const loginWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google · Connected to Cloud Firestore');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      return { ok: false, error: msg };
    }
  };

  const loginWithCredentials = (identifier: string, password: string) => {
    const localDb = loadDatabase();
    const norm = identifier.trim().toLowerCase();
    const user = localDb.users.find(
      (u) => u.active && (u.username.toLowerCase() === norm || u.email.toLowerCase() === norm)
    );
    if (!user) return { ok: false, error: 'Account not found. Use Google Sign-In or a Demo account.' };
    if (user.passwordHash !== password) return { ok: false, error: 'Incorrect password.' };

    setFirebaseUser(null);
    setDb({
      ...localDb,
      auditLogs: [
        createAuditEntry(user.name, user.role, 'Auth', 'Local Sign In', `Signed in locally as ${user.role}`),
        ...localDb.auditLogs,
      ].slice(0, 200),
    });
    setLocalSessionUserId(user.id);
    saveSessionUserId(user.id);
    setActiveModuleState(ROLE_META[user.role].defaultModule);
    setFilters(DEFAULT_FILTERS);
    showToast(`Welcome back, ${user.name} (Local Preview)`);
    return { ok: true };
  };

  const loginAsDemoRole = (role: UserRole) => {
    const localDb = loadDatabase();
    const user = localDb.users.find((u) => u.role === role && u.active);
    if (!user) return;
    setFirebaseUser(null);
    setDb({
      ...localDb,
      auditLogs: [
        createAuditEntry(user.name, user.role, 'Auth', 'Demo Sign In', `Switched to ${ROLE_META[role].shortLabel} preview`),
        ...localDb.auditLogs,
      ].slice(0, 200),
    });
    setLocalSessionUserId(user.id);
    saveSessionUserId(user.id);
    setActiveModuleState(ROLE_META[role].defaultModule);
    setFilters(DEFAULT_FILTERS);
    showToast(`Signed in as ${ROLE_META[role].label} (Local DEMO DATA)`);
  };

  const logout = async () => {
    if (firebaseUser) {
      await signOut(auth);
      setFirebaseUser(null);
    }
    setLocalSessionUserId(null);
    saveSessionUserId(null);
    setDb(loadDatabase());
    setSelectedStudentReg(null);
    setGlobalSearch('');
  };

  const refreshFromCloud = async () => {
    if (!firebaseUser) return;
    setCloudLoading(true);
    try {
      const loaded = await loadPortalFromFirestore(firebaseUser);
      setCloudSeededDemo(loaded.seededDemo);
      setDb((prev) => ({
        ...prev,
        meta: {
          version: '1.0.0',
          datasetLabel: loaded.seededDemo ? 'DEMO DATA' : 'INSTITUTIONAL',
          lastUpdated: new Date().toISOString(),
        },
        users: loaded.db.users ?? prev.users,
        academicYears: loaded.db.academicYears ?? prev.academicYears,
        batches: loaded.db.batches ?? prev.batches,
        faculty: loaded.db.faculty ?? prev.faculty,
        students: loaded.db.students ?? prev.students,
        courses: loaded.db.courses ?? prev.courses,
        attendanceSessions: loaded.db.attendanceSessions ?? prev.attendanceSessions,
        marks: loaded.db.marks ?? prev.marks,
        mentoring: loaded.db.mentoring ?? prev.mentoring,
        nbaAttainment: loaded.db.nbaAttainment ?? prev.nbaAttainment,
        placements: loaded.db.placements ?? prev.placements,
        internships: loaded.db.internships ?? prev.internships,
        projects: loaded.db.projects ?? prev.projects,
        achievements: loaded.db.achievements ?? prev.achievements,
        documents: loaded.db.documents ?? prev.documents,
        circulars: loaded.db.circulars ?? prev.circulars,
        auditLogs: loaded.db.auditLogs ?? prev.auditLogs,
      }));
      showToast('Synced latest records from Cloud Firestore');
    } catch {
      showToast('Failed to refresh from Cloud Firestore.', 'error');
    } finally {
      setCloudLoading(false);
    }
  };

  const seedDemoToCloud = async () => {
    if (!firebaseUser || firebaseUser.role !== 'HOD') {
      showToast('Only HOD can seed demo records to Cloud Firestore.', 'error');
      return;
    }
    setCloudLoading(true);
    try {
      const demo = createDemoDatabase();
      await seedDemoDatabaseToFirestore(demo);
      await refreshFromCloud();
      showToast('Seeded DEMO DATA to Cloud Firestore');
    } catch (err) {
      showToast('Failed to seed Cloud Firestore.', 'error');
      console.error(err);
    } finally {
      setCloudLoading(false);
    }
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
    const record = { ...student, createdAt: isNew ? now : student.createdAt, updatedAt: now };
    setDb((prev) => {
      const exists = prev.students.some((s) => s.registerNumber === student.registerNumber);
      const nextStudents = exists
        ? prev.students.map((s) => (s.registerNumber === student.registerNumber ? record : s))
        : [record, ...prev.students];
      return {
        ...prev,
        meta: { ...prev.meta, lastUpdated: now },
        students: nextStudents,
        auditLogs: withAudit(prev, 'Students', isNew ? 'Added Student' : 'Updated Student', `${student.registerNumber} — ${student.name}`),
      };
    });
    syncWrite('students', record.registerNumber, { ...record });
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
          const merged = { ...map.get(st.registerNumber)!, ...st, updatedAt: now };
          map.set(st.registerNumber, merged);
          syncWrite('students', merged.registerNumber, { ...merged });
        } else {
          added++;
          const fresh = { ...st, createdAt: now, updatedAt: now };
          map.set(st.registerNumber, fresh);
          syncWrite('students', fresh.registerNumber, { ...fresh });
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
    syncDelete('students', registerNumber);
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
    syncWrite('academicYears', ay.id, { ...ay });
    showToast(`Academic year ${ay.label} created`);
  };

  const upsertBatch = (batch: BatchConfig, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      batches: isNew ? [batch, ...prev.batches] : prev.batches.map((b) => (b.id === batch.id ? batch : b)),
      auditLogs: withAudit(prev, 'Batches', isNew ? 'Created Batch' : 'Updated Batch', `${batch.label} (${batch.regulation})`),
    }));
    syncWrite('batches', batch.id, { ...batch });
    showToast(isNew ? `Batch ${batch.label} added` : `Batch ${batch.label} updated`);
  };

  const promoteBatchSemester = (batchId: string) => {
    setDb((prev) => {
      const target = prev.batches.find((b) => b.id === batchId);
      if (!target || target.currentSemester >= 8) return prev;
      const nextSem = (target.currentSemester + 1) as BatchConfig['currentSemester'];
      const nextYear = Math.ceil(nextSem / 2) as BatchConfig['yearOfStudy'];
      const updatedBatch = { ...target, currentSemester: nextSem, yearOfStudy: nextYear };
      syncWrite('batches', updatedBatch.id, { ...updatedBatch });
      const updatedStudents = prev.students.map((s) => {
        if (s.batchId === batchId) {
          const ns = { ...s, semester: nextSem, yearOfStudy: nextYear, updatedAt: new Date().toISOString() };
          syncWrite('students', ns.registerNumber, { ...ns });
          return ns;
        }
        return s;
      });
      return {
        ...prev,
        batches: prev.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
        students: updatedStudents,
        auditLogs: withAudit(prev, 'Batches', 'Semester Promotion', `Promoted batch ${target.label} to Semester ${nextSem} (Year ${nextYear})`),
      };
    });
    showToast('Batch promoted to next semester');
  };

  const upsertFaculty = (member: FacultyMember, isNew: boolean) => {
    const now = new Date().toISOString();
    const record = { ...member, createdAt: isNew ? now : member.createdAt, updatedAt: now };
    setDb((prev) => ({
      ...prev,
      faculty: isNew ? [record, ...prev.faculty] : prev.faculty.map((f) => (f.id === member.id ? record : f)),
      auditLogs: withAudit(prev, 'Faculty', isNew ? 'Added Faculty' : 'Updated Faculty', `${member.name} (${member.designation})`),
    }));
    syncWrite('faculty', record.id, { ...record });
    showToast(isNew ? `Added ${member.name}` : `Updated ${member.name}`);
  };

  const deleteFaculty = (id: string) => {
    setDb((prev) => ({
      ...prev,
      faculty: prev.faculty.filter((f) => f.id !== id),
      auditLogs: withAudit(prev, 'Faculty', 'Deleted Faculty', `Removed faculty ID ${id}`),
    }));
    syncDelete('faculty', id);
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
              { modifiedBy: currentUser?.name || 'Faculty', modifiedAt: now, note: editNote || 'Updated attendance marks' },
              ...existing.auditTrail,
            ],
          }
        : {
            ...session,
            auditTrail: [
              { modifiedBy: currentUser?.name || 'Faculty', modifiedAt: now, note: editNote || 'Initial attendance entry' },
            ],
          };
      syncWrite('attendanceSessions', nextSession.id, { ...nextSession });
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
    syncWrite('marks', mark.id, { ...mark });
    showToast(`Saved academic marks for ${mark.registerNumber}`);
  };

  const addMentoringRecord = (record: MentoringRecord) => {
    setDb((prev) => ({
      ...prev,
      mentoring: [record, ...prev.mentoring],
      auditLogs: withAudit(prev, 'Mentoring', 'Logged Mentoring Session', `${record.registerNumber} (${record.meetingMonth})`),
    }));
    syncWrite('mentoring', record.id, { ...record });
    showToast('Mentoring record saved securely');
  };

  const upsertCourse = (course: CourseSubject, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      courses: isNew ? [course, ...prev.courses] : prev.courses.map((c) => (c.code === course.code ? course : c)),
      auditLogs: withAudit(prev, 'Courses', isNew ? 'Added Course' : 'Updated Course', `${course.code} — ${course.title}`),
    }));
    syncWrite('courses', course.code, { ...course, id: course.code });
    showToast(`${course.code} saved`);
  };

  const addCourseMaterial = (courseCode: string, material: CourseMaterial) => {
    setDb((prev) => {
      const nextCourses = prev.courses.map((c) => {
        if (c.code === courseCode) {
          const updated = { ...c, materials: [material, ...c.materials] };
          syncWrite('courses', updated.code, { ...updated, id: updated.code });
          return updated;
        }
        return c;
      });
      return {
        ...prev,
        courses: nextCourses,
        auditLogs: withAudit(prev, 'Courses', 'Uploaded Material', `${courseCode}: ${material.title}`),
      };
    });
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
    syncWrite('nbaAttainment', `${record.courseCode}_${record.academicYear}`, {
      ...record,
      id: `${record.courseCode}_${record.academicYear}`,
    });
    showToast(`Saved NBA attainment for ${record.courseCode}`);
  };

  const upsertPlacement = (record: PlacementRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      placements: isNew ? [record, ...prev.placements] : prev.placements.map((p) => (p.id === record.id ? record : p)),
      auditLogs: withAudit(prev, 'Placements', isNew ? 'Added Placement Record' : 'Updated Placement', `${record.registerNumber} — ${record.companyName}`),
    }));
    syncWrite('placements', record.id, { ...record });
    showToast(`Saved ${record.type} record for ${record.registerNumber}`);
  };

  const upsertInternship = (record: InternshipRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      internships: isNew ? [record, ...prev.internships] : prev.internships.map((i) => (i.id === record.id ? record : i)),
      auditLogs: withAudit(prev, 'Internships', isNew ? 'Added Internship' : 'Updated Internship', `${record.registerNumber} — ${record.companyName}`),
    }));
    syncWrite('internships', record.id, { ...record });
    showToast(`Saved internship record for ${record.registerNumber}`);
  };

  const upsertProject = (record: ProjectRecord, isNew: boolean) => {
    setDb((prev) => ({
      ...prev,
      projects: isNew ? [record, ...prev.projects] : prev.projects.map((p) => (p.id === record.id ? record : p)),
      auditLogs: withAudit(prev, 'Projects', isNew ? 'Created Project' : 'Updated Project', record.title),
    }));
    syncWrite('projects', record.id, { ...record });
    showToast(isNew ? 'Project added' : 'Project evaluation updated');
  };

  const addAchievement = (record: AchievementRecord) => {
    setDb((prev) => ({
      ...prev,
      achievements: [record, ...prev.achievements],
      auditLogs: withAudit(prev, 'Achievements', 'Added Achievement', `${record.registerNumber}: ${record.title}`),
    }));
    syncWrite('achievements', record.id, { ...record });
    showToast('Achievement recorded');
  };

  const addDocumentMeta = (docMeta: StudentDocumentMeta) => {
    setDb((prev) => ({
      ...prev,
      documents: [docMeta, ...prev.documents],
      auditLogs: withAudit(prev, 'Documents', 'Uploaded Document', `${docMeta.registerNumber} — ${docMeta.type}`),
    }));
    syncWrite('documents', docMeta.id, { ...docMeta });
    showToast(`Document "${docMeta.fileName}" added to repository`);
  };

  const deleteDocumentMeta = (id: string) => {
    setDb((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
      auditLogs: withAudit(prev, 'Documents', 'Removed Document', `Deleted document ${id}`),
    }));
    syncDelete('documents', id);
    showToast('Document removed', 'info');
  };

  const addCircular = (circular: CircularNotice) => {
    setDb((prev) => ({
      ...prev,
      circulars: [circular, ...prev.circulars],
      auditLogs: withAudit(prev, 'Circulars', 'Published Notice', circular.title),
    }));
    syncWrite('circulars', circular.id, { ...circular });
    showToast(`Published "${circular.title}"`);
  };

  const deleteCircular = (id: string) => {
    setDb((prev) => ({
      ...prev,
      circulars: prev.circulars.filter((c) => c.id !== id),
      auditLogs: withAudit(prev, 'Circulars', 'Deleted Notice', `Removed notice ${id}`),
    }));
    syncDelete('circulars', id);
    showToast('Notice removed', 'info');
  };

  const restoreDatabaseJson = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as PortalDatabase;
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.faculty)) {
        return { ok: false, error: 'Invalid ACT LMS backup file structure.' };
      }
      setDb(parsed);
      if (storageMode === 'local') saveDatabase(parsed);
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
        authReady,
        cloudLoading,
        cloudSeededDemo,
        storageMode,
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
        loginWithGoogle,
        loginWithCredentials,
        loginAsDemoRole,
        logout,
        refreshFromCloud,
        seedDemoToCloud,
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
