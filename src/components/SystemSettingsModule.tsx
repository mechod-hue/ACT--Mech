import React from 'react';
import { Cloud, Download, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { downloadJsonBackup } from '../utils/storage';
import { ROLE_META } from '../utils/permissions';
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, PageHeader } from './shared/UIComponents';

export function SystemSettingsModule() {
  const {
    db,
    currentUser,
    storageMode,
    cloudLoading,
    cloudSeededDemo,
    refreshFromCloud,
    seedDemoToCloud,
    restoreDatabaseJson,
    resetDemoData,
    showToast,
  } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];

  const handleRestore = async (file: File) => {
    const text = await file.text();
    const res = restoreDatabaseJson(text);
    if (!res.ok) showToast(res.error || 'Restore failed.', 'error');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud Sync, Audit Logs & Backup"
        subtitle="Manage Firebase Cloud Firestore synchronization, inspect user activity trails, export JSON backups, or restore snapshots."
      />

      {/* Firebase Cloud Firestore Status Card */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F3A]">
            <Cloud className="w-4 h-4 text-[#8C6A1D]" />
            <span>{storageMode === 'firebase' ? 'Connected to Firebase Cloud Firestore' : 'Running in Local Browser Preview'}</span>
          </div>
          <p className="text-xs text-slate-600">
            {storageMode === 'firebase'
              ? `Signed in with Google (${currentUser?.email}) · Dataset: ${db.meta.datasetLabel}${cloudSeededDemo ? ' (demo seed loaded)' : ''}.`
              : 'Sign out and click “Sign in with Google” on the login screen to persist records across devices in Cloud Firestore.'}
          </p>
        </div>
        {storageMode === 'firebase' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={cloudLoading}
              onClick={() => void refreshFromCloud()}
              className={BTN_SECONDARY}
            >
              <RefreshCw className="w-4 h-4" />
              Refresh from Cloud
            </button>
            {currentUser?.role === 'HOD' && !cloudSeededDemo && (
              <button
                type="button"
                disabled={cloudLoading}
                onClick={() => {
                  if (window.confirm('Seed clearly labeled DEMO DATA into Cloud Firestore? This runs once and can be managed from the portal afterward.')) {
                    void seedDemoToCloud();
                  }
                }}
                className={BTN_PRIMARY}
              >
                Seed Demo Data to Cloud
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1F3A]">JSON Data Backup</h2>
          <p className="text-xs text-slate-600">
            Export all {db.students.length} students, faculty, marks, attendance sessions, NBA matrices, placements, and audit logs to a portable backup file.
          </p>
          <button type="button" onClick={() => downloadJsonBackup(db)} className={BTN_PRIMARY}>
            <Download className="w-4 h-4" />
            Download Backup (.json)
          </button>
        </div>

        <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1F3A]">Restore Snapshot</h2>
          <p className="text-xs text-slate-600">
            Restore a previously exported ACT Mechanical LMS JSON backup into your active workspace.
          </p>
          <label className={`${BTN_SECONDARY} inline-flex`}>
            <Upload className="w-4 h-4" />
            <span>Upload Backup JSON</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleRestore(f);
              }}
            />
          </label>
        </div>

        <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-3">
          <h2 className="text-base font-bold text-[#0B1F3A]">Reset Local DEMO DATA</h2>
          <p className="text-xs text-slate-600">
            Current mode: <strong>{storageMode === 'firebase' ? 'Cloud Firestore' : 'localStorage'}</strong>. Resetting refreshes the local demonstration cache.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset local records back to fresh DEMO DATA?')) resetDemoData();
            }}
            className={BTN_DANGER}
          >
            <RotateCcw className="w-4 h-4" />
            Reset Local Demo
          </button>
        </div>
      </div>

      {/* Audit Log */}
      {roleMeta.canViewAuditLogs && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6ED]">
            <h2 className="text-base font-bold text-[#0B1F3A]">User Activity & Audit Log ({db.auditLogs.length})</h2>
            <p className="text-xs text-slate-500">Chronological trail of logins, student updates, attendance entries, and exports</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-slate-600">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-3 font-medium">User / Role</th>
                  <th className="py-2.5 px-3 font-medium">Module</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {db.auditLogs.slice(0, 60).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2 px-3">
                      <span className="font-medium text-slate-900">{log.userName}</span>
                      <span className="block text-[11px] text-slate-500">{ROLE_META[log.userRole].shortLabel}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-700">{log.module}</td>
                    <td className="py-2 px-3 font-medium text-[#0B1F3A]">{log.action}</td>
                    <td className="py-2 px-4 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
