import { PortalDatabase, UserRole } from '../types/portal';
import { createDemoDatabase } from '../data/demoData';

export const STORAGE_KEY = 'act_mech_lms_db_v1';
export const SESSION_KEY = 'act_mech_lms_session_v1';

export function loadDatabase(): PortalDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
      return demo;
    }
    const normalizedRaw = raw
      .replaceAll('Dr. R. Prabakaran', 'Dr. V.Prabakaran')
      .replaceAll('hod.mech@actdemo.edu.in', 'mechod@act.edu.in');
    const parsed = JSON.parse(normalizedRaw) as PortalDatabase;
    if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.users)) {
      const demo = createDemoDatabase();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
      return demo;
    }
    if (normalizedRaw !== raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return createDemoDatabase();
  }
}

export function saveDatabase(db: PortalDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist ACT portal database to localStorage:', err);
  }
}

export function resetToDemoDatabase(): PortalDatabase {
  const demo = createDemoDatabase();
  saveDatabase(demo);
  return demo;
}

export function loadSessionUserId(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) window.localStorage.setItem(SESSION_KEY, userId);
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function downloadJsonBackup(db: PortalDatabase): void {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `ACT_MECH_LMS_Backup_${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function createAuditEntry(
  userName: string,
  userRole: UserRole,
  module: string,
  action: string,
  details: string
) {
  return {
    id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    userName,
    userRole,
    module,
    action,
    details,
  };
}
