import React, { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { AchievementRecord } from '../types/portal';
import { exportRowsToExcel } from '../utils/exports';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

const CATEGORIES: AchievementRecord['category'][] = [
  'Technical Symposium',
  'Workshop',
  'Seminar / FDP / Conference',
  'Sports',
  'Cultural',
  'Professional Society',
  'Industrial Visit',
  'Value-Added Course',
  'Online Certification',
  'Award / Recognition',
];

export function AchievementsModule() {
  const { db, currentUser, visibleStudents, addAchievement, setSelectedStudentReg } = usePortal();
  const [catFilter, setCatFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<AchievementRecord, 'id'>>({
    registerNumber: visibleStudents[0]?.registerNumber || '',
    category: 'Technical Symposium',
    title: '',
    organizer: '',
    date: new Date().toISOString().slice(0, 10),
    level: 'State',
    outcome: 'Participated',
    certificateRef: '',
  });

  const visibleRegs = new Set(visibleStudents.map((s) => s.registerNumber));
  const rows = db.achievements.filter(
    (a) => visibleRegs.has(a.registerNumber) && (catFilter === 'ALL' || a.category === catFilter)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addAchievement({ ...form, id: `ACH-${Date.now()}` });
    setModalOpen(false);
    setForm((f) => ({ ...f, title: '', organizer: '', certificateRef: '' }));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Achievements & Activities"
        subtitle="Symposiums, workshops, FDP/conferences, sports, cultural, SAE/ASME/ISHRAE, industrial visits, NPTEL & certifications."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportRowsToExcel(
                  rows.map((a) => ({
                    'Register Number': a.registerNumber,
                    Student: db.students.find((s) => s.registerNumber === a.registerNumber)?.name || '',
                    Category: a.category,
                    Title: a.title,
                    Organizer: a.organizer,
                    Level: a.level,
                    Outcome: a.outcome,
                    Date: a.date,
                    'Cert Ref': a.certificateRef || '',
                  })),
                  'Achievements',
                  'ACT_MECH_Student_Achievements'
                )
              }
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              Export Excel
            </button>
            <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Add Achievement
            </button>
          </>
        }
      />

      <div className="flex items-center gap-3">
        <select aria-label="Filter category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={SELECT_CLS}>
          <option value="ALL">All Categories ({db.achievements.filter((a) => visibleRegs.has(a.registerNumber)).length})</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-3 font-medium">Category</th>
                <th className="py-3 px-3 font-medium">Event / Certification Title</th>
                <th className="py-3 px-3 font-medium">Organizer</th>
                <th className="py-3 px-3 font-medium">Level & Outcome</th>
                <th className="py-3 px-4 text-right font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {rows.map((a) => {
                const st = db.students.find((s) => s.registerNumber === a.registerNumber);
                return (
                  <tr key={a.id} onClick={() => setSelectedStudentReg(a.registerNumber)} className="hover:bg-[#F8FAFC] cursor-pointer">
                    <td className="py-2.5 px-4 text-xs">
                      <span className="font-semibold text-slate-900">{st?.name || a.registerNumber}</span>
                      <span className="block font-mono text-[11px] text-slate-500">{a.registerNumber}</span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{a.category}</td>
                    <td className="py-2.5 px-3 text-xs font-medium text-[#0B1F3A]">
                      {a.title}
                      {a.certificateRef && <span className="block font-mono text-[11px] text-slate-400">Ref: {a.certificateRef}</span>}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{a.organizer}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-800">{a.level} · {a.outcome}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-600">{a.date}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Record Achievement / Activity" onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select
              disabled={currentUser?.role === 'STUDENT'}
              value={form.registerNumber}
              onChange={(e) => setForm((f) => ({ ...f, registerNumber: e.target.value }))}
              className={`${SELECT_CLS} w-full`}
            >
              {visibleStudents.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as AchievementRecord['category'] }))} className={`${SELECT_CLS} w-full`}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Level</label>
            <select value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as AchievementRecord['level'] }))} className={`${SELECT_CLS} w-full`}>
              <option>College</option>
              <option>State</option>
              <option>National</option>
              <option>International</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Organizer *</label>
            <input required value={form.organizer} onChange={(e) => setForm((f) => ({ ...f, organizer: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Outcome / Award</label>
            <input value={form.outcome} onChange={(e) => setForm((f) => ({ ...f, outcome: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Certificate Reference ID</label>
            <input value={form.certificateRef || ''} onChange={(e) => setForm((f) => ({ ...f, certificateRef: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Achievement</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
