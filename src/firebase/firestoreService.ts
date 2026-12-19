import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AcademicMarkRecord,
  AcademicYearConfig,
  AchievementRecord,
  AttendanceSession,
  BatchConfig,
  CircularNotice,
  CourseSubject,
  FacultyMember,
  InternshipRecord,
  MentoringRecord,
  NBACourseAttainment,
  PlacementRecord,
  PortalDatabase,
  PortalUser,
  ProjectRecord,
  StudentDocumentMeta,
  StudentRecord,
  UserRole,
} from '../types/portal';
import { db, handleFirestoreError, isBootstrappedHodEmail, OperationType } from './config';

export interface FirestoreUserProfile {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  designation?: string;
  avatarUrl?: string;
  linkedFacultyId?: string;
  linkedRegisterNumber?: string;
  active: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureFirebaseUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
}): Promise<PortalUser> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data() as FirestoreUserProfile;
      return {
        id: d.uid,
        username: d.email.split('@')[0],
        email: d.email,
        passwordHash: '',
        name: d.name,
        role: d.role,
        designation: d.designation || (d.role === 'HOD' ? 'Professor & HOD · Mechanical Engg.' : d.role),
        avatarUrl: d.avatarUrl || params.photoURL,
        linkedFacultyId: d.linkedFacultyId,
        linkedRegisterNumber: d.linkedRegisterNumber,
        active: d.active,
        lastLogin: new Date().toISOString(),
      };
    }

    const isHodEmail = params.emailVerified && isBootstrappedHodEmail(params.email);
    const role: UserRole = isHodEmail ? 'HOD' : 'STUDENT';
    const profileName = isHodEmail ? 'Dr. V.Prabakaran' : params.displayName || params.email.split('@')[0];
    const designation = isHodEmail ? 'Professor & HOD · Mechanical Engg.' : 'Student · Mechanical Engg.';

    await setDoc(
      ref,
      stripUndefined({
        uid: params.uid,
        email: params.email,
        name: profileName,
        role,
        designation,
        avatarUrl: params.photoURL,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    return {
      id: params.uid,
      username: params.email.split('@')[0],
      email: params.email,
      passwordHash: '',
      name: profileName,
      role,
      designation,
      avatarUrl: params.photoURL,
      active: true,
      lastLogin: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function fetchCollectionBounded<T>(
  colName: string,
  maxDocs = 200,
  constraints: ReturnType<typeof where>[] = []
): Promise<T[]> {
  try {
    const q = query(collection(db, colName), ...constraints, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        ...raw,
        updatedAt: raw.updatedAt ? toIsoString(raw.updatedAt) : undefined,
        createdAt: raw.createdAt ? toIsoString(raw.createdAt) : undefined,
        timestamp: raw.timestamp ? toIsoString(raw.timestamp) : undefined,
      } as T;
    });
  } catch (error) {
    // Allow graceful handling when student/restricted role hits expected permission denial
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function loadPortalFromFirestore(user: PortalUser): Promise<{
  db: Partial<PortalDatabase>;
  seededDemo: boolean;
}> {
  const isStaff = ['HOD', 'DEPT_ADMIN', 'FACULTY', 'CLASS_ADVISOR', 'PLACEMENT_COORDINATOR'].includes(user.role);
  const isDeptAdmin = ['HOD', 'DEPT_ADMIN'].includes(user.role);
  const isMentor = ['HOD', 'CLASS_ADVISOR'].includes(user.role);
  const regNo = user.linkedRegisterNumber || '';

  let seededDemo = false;
  try {
    const metaSnap = await getDoc(doc(db, 'portalMeta', 'status'));
    if (metaSnap.exists()) {
      seededDemo = Boolean(metaSnap.data()?.seededDemo);
    }
  } catch {
    seededDemo = false;
  }

  const studentConstraint = !isStaff && regNo ? [where('registerNumber', '==', regNo)] : [];

  const [
    students,
    faculty,
    academicYears,
    batches,
    courses,
    attendanceSessions,
    marks,
    mentoring,
    nbaAttainment,
    placements,
    internships,
    projects,
    achievements,
    documents,
    circulars,
    auditLogs,
    usersRaw,
  ] = await Promise.all([
    isStaff || regNo ? fetchCollectionBounded<StudentRecord>('students', 200, studentConstraint) : Promise.resolve([]),
    isStaff ? fetchCollectionBounded<FacultyMember>('faculty', 100) : Promise.resolve([]),
    isStaff ? fetchCollectionBounded<AcademicYearConfig>('academicYears', 25) : Promise.resolve([]),
    isStaff ? fetchCollectionBounded<BatchConfig>('batches', 40) : Promise.resolve([]),
    fetchCollectionBounded<CourseSubject>('courses', 100),
    isStaff ? fetchCollectionBounded<AttendanceSession>('attendanceSessions', 200) : Promise.resolve([]),
    isStaff || regNo ? fetchCollectionBounded<AcademicMarkRecord>('marks', 250, studentConstraint) : Promise.resolve([]),
    isMentor ? fetchCollectionBounded<MentoringRecord>('mentoring', 150) : Promise.resolve([]),
    isStaff ? fetchCollectionBounded<NBACourseAttainment>('nbaAttainment', 100) : Promise.resolve([]),
    isStaff || regNo ? fetchCollectionBounded<PlacementRecord>('placements', 150, studentConstraint) : Promise.resolve([]),
    isStaff || regNo ? fetchCollectionBounded<InternshipRecord>('internships', 150, studentConstraint) : Promise.resolve([]),
    fetchCollectionBounded<ProjectRecord>('projects', 100),
    isStaff || regNo ? fetchCollectionBounded<AchievementRecord>('achievements', 150, studentConstraint) : Promise.resolve([]),
    isStaff || regNo ? fetchCollectionBounded<StudentDocumentMeta>('documents', 150, studentConstraint) : Promise.resolve([]),
    fetchCollectionBounded<CircularNotice>('circulars', 60),
    isDeptAdmin ? fetchCollectionBounded<PortalDatabase['auditLogs'][number]>('auditLogs', 100) : Promise.resolve([]),
    isDeptAdmin ? fetchCollectionBounded<FirestoreUserProfile>('users', 100) : Promise.resolve([]),
  ]);

  const users: PortalUser[] = usersRaw.map((u) => ({
    id: u.uid,
    username: u.email.split('@')[0],
    email: u.email,
    passwordHash: '',
    name: u.name,
    role: u.role,
    designation: u.designation || u.role,
    avatarUrl: u.avatarUrl,
    linkedFacultyId: u.linkedFacultyId,
    linkedRegisterNumber: u.linkedRegisterNumber,
    active: u.active,
  }));

  return {
    seededDemo,
    db: {
      students,
      faculty,
      academicYears,
      batches,
      courses,
      attendanceSessions,
      marks,
      mentoring,
      nbaAttainment,
      placements,
      internships,
      projects,
      achievements,
      documents,
      circulars,
      auditLogs,
      users: users.length > 0 ? users : [user],
    },
  };
}

export async function writeFirestoreDoc(
  colName: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `${colName}/${safeId}`;
  try {
    const payload = colName === 'students'
      ? { ...data, updatedAt: serverTimestamp() }
      : { ...data, id: data.id ?? safeId, updatedAt: serverTimestamp() };
    await setDoc(doc(db, colName, safeId), stripUndefined(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function writeFirestoreAuditLog(entry: {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  module: string;
  action: string;
  details: string;
}): Promise<void> {
  const safeId = sanitizeId(entry.id);
  const path = `auditLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'auditLogs', safeId), {
      id: safeId,
      userId: entry.userId,
      userName: entry.userName.slice(0, 120),
      userRole: entry.userRole,
      module: entry.module.slice(0, 60),
      action: entry.action.slice(0, 80),
      details: entry.details.slice(0, 400),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not persist audit log to Firestore:', error);
  }
}

export async function deleteFirestoreDoc(colName: string, docId: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `${colName}/${safeId}`;
  try {
    await deleteDoc(doc(db, colName, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDemoDatabaseToFirestore(demo: PortalDatabase): Promise<void> {
  const metaRef = doc(db, 'portalMeta', 'status');
  const metaSnap = await getDoc(metaRef);
  if (metaSnap.exists() && metaSnap.data()?.seededDemo) {
    return;
  }

  // Commit in chunks to respect Firestore 500-op batch limits
  const ops: { col: string; id: string; data: Record<string, unknown> }[] = [];

  demo.academicYears.forEach((y) => ops.push({ col: 'academicYears', id: y.id, data: { ...y } }));
  demo.batches.forEach((b) => ops.push({ col: 'batches', id: b.id, data: { ...b } }));
  demo.faculty.forEach((f) => ops.push({ col: 'faculty', id: f.id, data: { ...f } }));
  demo.students.forEach((s) => ops.push({ col: 'students', id: s.registerNumber, data: { ...s } }));
  demo.courses.forEach((c) => ops.push({ col: 'courses', id: c.code, data: { ...c, id: c.code } }));
  demo.attendanceSessions.slice(0, 24).forEach((a) => ops.push({ col: 'attendanceSessions', id: a.id, data: { ...a } }));
  demo.marks.forEach((m) => ops.push({ col: 'marks', id: m.id, data: { ...m } }));
  demo.mentoring.forEach((m) => ops.push({ col: 'mentoring', id: m.id, data: { ...m } }));
  demo.nbaAttainment.forEach((n) =>
    ops.push({ col: 'nbaAttainment', id: `${n.courseCode}_${n.academicYear}`, data: { ...n, id: `${n.courseCode}_${n.academicYear}` } })
  );
  demo.placements.forEach((p) => ops.push({ col: 'placements', id: p.id, data: { ...p } }));
  demo.internships.forEach((i) => ops.push({ col: 'internships', id: i.id, data: { ...i } }));
  demo.projects.forEach((p) => ops.push({ col: 'projects', id: p.id, data: { ...p } }));
  demo.achievements.forEach((a) => ops.push({ col: 'achievements', id: a.id, data: { ...a } }));
  demo.documents.forEach((d) => ops.push({ col: 'documents', id: d.id, data: { ...d } }));
  demo.circulars.forEach((c) => ops.push({ col: 'circulars', id: c.id, data: { ...c } }));

  const CHUNK = 350;
  for (let i = 0; i < ops.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK)) {
      const safeId = sanitizeId(op.id);
      batch.set(
        doc(db, op.col, safeId),
        stripUndefined({
          ...op.data,
          id: op.col === 'students' ? undefined : op.data.id ?? safeId,
          updatedAt: serverTimestamp(),
        })
      );
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batchSeed');
    }
  }

  await setDoc(metaRef, {
    seededDemo: true,
    datasetLabel: 'DEMO DATA',
    updatedAt: serverTimestamp(),
  });
}
