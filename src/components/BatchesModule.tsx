import React, { useState } from 'react';
import { ArrowUpRight, CalendarPlus, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { BatchConfig } from '../types/portal';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

export function BatchesModule() {
  const { db, currentUser, addAcademicYear, upsertBatch, promoteBatchSemester } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];

  const [ayModal, setAyModal] = useState(false);
  const [ayLabel, setAyLabel] = useState('2027-2028');
  const [ayStart, setAyStart] = useState('2027-07-15');
  const [ayEnd, setAyEnd] = useState('2028-05-31');

  const [batchModal, setBatchModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<BatchConfig | null>(null);
  const [bLabel, setBLabel] = useState('2027-2031');
  const [bAdmYear, setBAdmYear] = useState(2027);
  const [bReg, setBReg] = useState('R2025');
  const [bSections, setBSections] = useState('A, B');
  const [bAdvA, setBAdvA] = useState(db.faculty[0]?.id || 'FAC-001');
  const [bAdvB, setBAdvB] = useState(db.faculty[1]?.id || 'FAC-002');

  const handleAddAY = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ayLabel.trim()) return;
    addAcademicYear({
      id: `AY-${ayLabel.replace(/\s/g, '')}`,
      label: ayLabel.trim(),
      isCurrent: true,
      oddSemesterActive: true,
      startDate: ayStart,
      endDate: ayEnd,
      createdAt: new Date().toISOString(),
    });
    setAyModal(false);
  };

  const openNewBatch = () => {
    setEditingBatch(null);
    setBLabel('2027-2031');
    setBAdmYear(2027);
    setBReg('R2025');
    setBSections('A, B');
    setBAdvA(db.faculty[0]?.id || 'FAC-001');
    setBAdvB(db.faculty[1]?.id || 'FAC-002');
    setBatchModal(true);
  };

  const openEditBatch = (b: BatchConfig) => {
    setEditingBatch(b);
    setBLabel(b.label);
    setBAdmYear(b.admissionYear);
    setBReg(b.regulation);
    setBSections(b.sections.join(', '));
    setBAdvA(b.classAdvisors.A || db.faculty[0]?.id || '');
    setBAdvB(b.classAdvisors.B || db.faculty[1]?.id || '');
    setBatchModal(true);
  };

  const handleSaveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const sections = bSections.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    const advisors: Record<string, string> = {};
    sections.forEach((sec, idx) => {
      advisors[sec] = idx === 0 ? bAdvA : bAdvB;
    });

    const payload: BatchConfig = editingBatch
      ? { ...editingBatch, label: bLabel, regulation: bReg, sections, classAdvisors: advisors }
      : {
          id: `BAT-${bLabel}`,
          label: bLabel,
          admissionYear: bAdmYear,
          graduationYear: bAdmYear + 4,
          regulation: bReg,
          yearOfStudy: 1,
          currentSemester: 1,
          sections,
          classAdvisors: advisors,
          status: 'Active',
          createdAt: new Date().toISOString(),
        };
    upsertBatch(payload, !editingBatch);
    setBatchModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Class, Batch & Academic Year Management"
        subtitle="Manage Years I–IV, configurable sections, regulations, class advisors, and semester promotions without code changes."
        actions={
          roleMeta.canManageBatches ? (
            <>
              <button type="button" onClick={() => setAyModal(true)} className={BTN_SECONDARY}>
                <CalendarPlus className="w-4 h-4" />
                New Academic Year
              </button>
              <button type="button" onClick={openNewBatch} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" />
                Create Batch
              </button>
            </>
          ) : undefined
        }
      />

      {/* Academic Years */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-5">
        <h2 className="text-base font-bold text-[#0B1F3A] mb-3">Academic Years</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {db.academicYears.map((y) => (
            <div
              key={y.id}
              className={`p-4 rounded-md border ${
                y.isCurrent ? 'border-[#0B1F3A] bg-[#F8FAFC]' : 'border-[#E2E6ED] bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-sm font-bold text-[#0B1F3A]">{y.label}</p>
                <span className="text-[11px] font-medium text-slate-600">
                  {y.isCurrent ? 'Active' : 'Archived'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {y.startDate} to {y.endDate}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Batches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {db.batches.map((b) => {
          const cohortStudents = db.students.filter((s) => s.batchId === b.id);
          return (
            <div key={b.id} className="bg-white border border-[#E2E6ED] rounded-lg p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-[#0B1F3A] font-mono">{b.label}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Year {['I', 'II', 'III', 'IV'][b.yearOfStudy - 1]} · Semester {b.currentSemester} · {b.regulation} · {b.status}
                    </p>
                  </div>
                  <span className="text-right">
                    <span className="block text-xl font-bold tabular-nums text-[#0B1F3A]">{cohortStudents.length}</span>
                    <span className="text-[11px] text-slate-500">Students</span>
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EEF1F5] space-y-2">
                  {b.sections.map((sec) => {
                    const secCount = cohortStudents.filter((s) => s.section === sec).length;
                    const adv = db.faculty.find((f) => f.id === b.classAdvisors[sec]);
                    return (
                      <div key={sec} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">
                          Section {sec} <span className="text-slate-400">·</span> {secCount} students
                        </span>
                        <span className="text-slate-600">{adv ? adv.name : 'Unassigned'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {roleMeta.canManageBatches && (
                <div className="pt-3 border-t border-[#EEF1F5] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditBatch(b)}
                    className="text-xs font-medium text-[#0B1F3A] hover:underline cursor-pointer"
                  >
                    Configure sections & advisors
                  </button>
                  {b.currentSemester < 8 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Promote batch ${b.label} from Semester ${b.currentSemester} to Semester ${b.currentSemester + 1}?`)) {
                          promoteBatchSemester(b.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B1F3A] bg-[#F4F6F9] border border-[#D4DAE3] rounded hover:bg-slate-200/70 cursor-pointer"
                    >
                      Promote Sem
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Academic Year Modal */}
      <Modal open={ayModal} title="Create Academic Year" onClose={() => setAyModal(false)} maxWidth="max-w-md">
        <form onSubmit={handleAddAY} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Academic Year Label</label>
            <input required value={ayLabel} onChange={(e) => setAyLabel(e.target.value)} className={INPUT_CLS} placeholder="2027-2028" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input type="date" value={ayStart} onChange={(e) => setAyStart(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
              <input type="date" value={ayEnd} onChange={(e) => setAyEnd(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAyModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Create Year</button>
          </div>
        </form>
      </Modal>

      {/* Batch Modal */}
      <Modal open={batchModal} title={editingBatch ? `Edit Batch ${editingBatch.label}` : 'Create Admission Batch'} onClose={() => setBatchModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveBatch} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch Label</label>
              <input required value={bLabel} onChange={(e) => setBLabel(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Admission Year</label>
              <input type="number" value={bAdmYear} onChange={(e) => setBAdmYear(Number(e.target.value))} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Regulation</label>
              <input required value={bReg} onChange={(e) => setBReg(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sections (comma-separated)</label>
              <input required value={bSections} onChange={(e) => setBSections(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Class Advisor (Sec A)</label>
              <select value={bAdvA} onChange={(e) => setBAdvA(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Class Advisor (Sec B)</label>
              <select value={bAdvB} onChange={(e) => setBAdvB(e.target.value)} className={`${SELECT_CLS} w-full`}>
                {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBatchModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Batch</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
