import React from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { downloadJsonBackup } from '../utils/storage';
import { ROLE_META } from '../utils/permissions';
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, PageHeader } from './shared/UIComponents';

export function SystemSettingsModule() {
  const { db, currentUser, restoreDatabaseJson, resetDemoData, showToast } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];

  const handleRestore = async (file: File) => {
    const text = await file.text();
    const res = restoreDatabaseJson(text);
    if (!res.ok) showToast(res.error || 'Restore failed.', 'error');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Audit Logs, Backup & System Settings"
        subtitle="Inspect user activity trails, export complete JSON backups, restore snapshots, or reset demonstration data."
      />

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
            Restore a previously exported ACT Mechanical LMS JSON backup into local browser storage.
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
          <h2 className="text-base font-bold text-[#0B1F3A]">Reset DEMO DATA</h2>
          <p className="text-xs text-slate-600">
            Current mode: <strong>{db.meta.datasetLabel}</strong> (localStorage). Resetting restores the clean initial seed records.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset all local records back to fresh DEMO DATA?')) resetDemoData();
            }}
            className={BTN_DANGER}
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Demo Data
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
