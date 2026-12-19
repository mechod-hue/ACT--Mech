import React, { useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { StudentDocumentMeta } from '../types/portal';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

const DOC_TYPES: StudentDocumentMeta['type'][] = [
  'Photograph',
  'Aadhaar (Restricted)',
  '10th Mark Sheet',
  '12th Mark Sheet',
  'Transfer Certificate',
  'Community Certificate',
  'Bonafide Certificate',
  'Internship Certificate',
  'Placement Offer Letter',
  'Course Completion Certificate',
  'Achievement Certificate',
];

export function DocumentsModule() {
  const { db, currentUser, visibleStudents, addDocumentMeta, deleteDocumentMeta } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [modalOpen, setModalOpen] = useState(false);
  const [reg, setReg] = useState(visibleStudents[0]?.registerNumber || '');
  const [type, setType] = useState<StudentDocumentMeta['type']>('Bonafide Certificate');
  const [fileName, setFileName] = useState('');
  const [fileSizeKB, setFileSizeKB] = useState(240);
  const [note, setNote] = useState('');

  const canViewRestricted = ['HOD', 'DEPT_ADMIN', 'CLASS_ADVISOR', 'PLACEMENT_COORDINATOR'].includes(currentUser!.role);
  const visibleRegs = new Set(visibleStudents.map((s) => s.registerNumber));
  const docs = db.documents.filter(
    (d) => visibleRegs.has(d.registerNumber) && (!d.restricted || canViewRestricted || currentUser!.role === 'STUDENT')
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const isRestricted = type === 'Aadhaar (Restricted)' || type === 'Community Certificate' || type === 'Placement Offer Letter';
    addDocumentMeta({
      id: `DOC-${Date.now()}`,
      registerNumber: reg,
      type,
      fileName: fileName.trim() || `${reg}_${type.replace(/\s+/g, '_')}.pdf`,
      fileSizeKB,
      uploadedAt: new Date().toISOString().slice(0, 10),
      uploadedBy: currentUser?.name || 'User',
      restricted: isRestricted,
      verified: roleMeta.canManageStudents,
      referenceNote: note,
    });
    setModalOpen(false);
    setFileName('');
    setNote('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Centralized Student Document Vault"
        subtitle="Role-protected metadata repository for mark sheets, TC, bonafide, internship certificates, offer letters, and restricted ID documents."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
            <Plus className="w-4 h-4" />
            Add Document
          </button>
        }
      />

      <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-3 font-medium">Document Type</th>
                <th className="py-3 px-3 font-medium">File Name</th>
                <th className="py-3 px-3 text-right font-medium">Size</th>
                <th className="py-3 px-3 font-medium">Uploaded</th>
                <th className="py-3 px-4 text-right font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {docs.map((d) => {
                const st = db.students.find((s) => s.registerNumber === d.registerNumber);
                return (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4 text-xs">
                      <span className="font-semibold text-slate-900">{st?.name || d.registerNumber}</span>
                      <span className="block font-mono text-[11px] text-slate-500">{d.registerNumber}</span>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-[#0B1F3A]">{d.type}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{d.fileName}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600">{d.fileSizeKB} KB</td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">{d.uploadedAt} · {d.uploadedBy}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 text-xs">
                        {d.restricted ? (
                          <span className="inline-flex items-center gap-1 text-[#8C6A1D] font-medium">
                            <Lock className="w-3 h-3" /> Restricted
                          </span>
                        ) : (
                          <span className="text-slate-600">Standard</span>
                        )}
                        {roleMeta.canDeleteRecords && (
                          <button
                            type="button"
                            onClick={() => deleteDocumentMeta(d.id)}
                            aria-label={`Remove ${d.fileName}`}
                            className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Add Document Record" onClose={() => setModalOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select value={reg} onChange={(e) => setReg(e.target.value)} className={`${SELECT_CLS} w-full`}>
              {visibleStudents.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Document Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as StudentDocumentMeta['type'])} className={`${SELECT_CLS} w-full`}>
              {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Attach File (metadata stored locally)</label>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setFileName(file.name);
                  setFileSizeKB(Math.max(1, Math.round(file.size / 1024)));
                }
              }}
              className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-[#D4DAE3] file:bg-slate-50 file:text-xs"
            />
            <input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="File name" className={`${INPUT_CLS} mt-2`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Reference Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Document</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
