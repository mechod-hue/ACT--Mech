import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ProjectRecord } from '../types/portal';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

export function ProjectsModule() {
  const { db, currentUser, upsertProject, setSelectedStudentReg } = usePortal();
  const canEdit = ['HOD', 'FACULTY', 'CLASS_ADVISOR'].includes(currentUser!.role);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProjectRecord>({
    id: '',
    title: '',
    category: 'Thermal & Energy',
    batchId: db.batches[0]?.id || 'BAT-2023-27',
    guideId: db.faculty[0]?.id || 'FAC-001',
    teamMembers: [],
    abstract: '',
    review1Score: 0,
    review2Score: 0,
    review3Score: 0,
    finalEvalScore: 0,
    publications: 'None',
    patents: 'None',
    conferenceParticipation: 'None',
    hackathonParticipation: 'None',
    status: 'Proposal',
    updatedAt: '',
  });
  const [membersText, setMembersText] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    upsertProject(
      {
        ...form,
        id: `PRJ-${Date.now()}`,
        teamMembers: membersText.split(',').map((t) => t.trim()).filter(Boolean),
        updatedAt: new Date().toISOString(),
      },
      true
    );
    setModalOpen(false);
    setForm((f) => ({ ...f, title: '', abstract: '' }));
    setMembersText('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Project & Research Management"
        subtitle="Track capstone projects, review evaluations (Review 1/2/3 & Final), Scopus publications, patents, conferences, and hackathons."
        actions={
          canEdit ? (
            <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Add Project
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4">
        {db.projects.map((p) => {
          const guide = db.faculty.find((f) => f.id === p.guideId)?.name || 'TBA';
          const totalScore = p.review1Score + p.review2Score + p.review3Score + p.finalEvalScore;
          return (
            <div key={p.id} className="bg-white border border-[#E2E6ED] rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-3xl">
                  <p className="text-xs font-medium text-[#8C6A1D]">
                    {p.category} · {p.status} · Guide: {guide}
                  </p>
                  <h2 className="text-lg font-bold text-[#0B1F3A] mt-0.5">{p.title}</h2>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0B1F3A]">{totalScore}<span className="text-sm text-slate-400">/100</span></p>
                  <p className="text-[11px] font-mono text-slate-500">
                    R1:{p.review1Score} · R2:{p.review2Score} · R3:{p.review3Score} · F:{p.finalEvalScore}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{p.abstract}</p>

              <div className="pt-3 border-t border-[#EEF1F5] grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Team Members: </span>
                  {p.teamMembers.map((reg, idx) => (
                    <React.Fragment key={reg}>
                      {idx > 0 && ', '}
                      <button
                        type="button"
                        onClick={() => setSelectedStudentReg(reg)}
                        className="font-mono text-[#0B1F3A] hover:underline cursor-pointer"
                      >
                        {db.students.find((s) => s.registerNumber === reg)?.name || reg}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Publications: </span>
                  <span className="text-slate-600">{p.publications}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Patents: </span>
                  <span className="text-slate-600">{p.patents}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Conferences / Hackathons: </span>
                  <span className="text-slate-600">{p.conferenceParticipation} · {p.hackathonParticipation}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} title="Add Student Project" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Title *</label>
            <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as ProjectRecord['category'] }))} className={`${SELECT_CLS} w-full`}>
              <option>Thermal & Energy</option>
              <option>Design & FEA</option>
              <option>Manufacturing & CNC</option>
              <option>Robotics & Mechatronics</option>
              <option>EV & Automotive</option>
              <option>Materials & Composites</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Faculty Guide</label>
            <select value={form.guideId} onChange={(e) => setForm((f) => ({ ...f, guideId: e.target.value }))} className={`${SELECT_CLS} w-full`}>
              {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Team Register Numbers (comma-separated)</label>
            <input value={membersText} onChange={(e) => setMembersText(e.target.value)} className={`${INPUT_CLS} font-mono`} placeholder="410122114001, 410122114005" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Abstract *</label>
            <textarea required rows={3} value={form.abstract} onChange={(e) => setForm((f) => ({ ...f, abstract: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:col-span-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Rev 1 (/20)</label>
              <input type="number" min="0" max="20" value={form.review1Score} onChange={(e) => setForm((f) => ({ ...f, review1Score: Number(e.target.value) }))} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Rev 2 (/25)</label>
              <input type="number" min="0" max="25" value={form.review2Score} onChange={(e) => setForm((f) => ({ ...f, review2Score: Number(e.target.value) }))} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Rev 3 (/25)</label>
              <input type="number" min="0" max="25" value={form.review3Score} onChange={(e) => setForm((f) => ({ ...f, review3Score: Number(e.target.value) }))} className={INPUT_CLS} />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Final (/30)</label>
              <input type="number" min="0" max="30" value={form.finalEvalScore} onChange={(e) => setForm((f) => ({ ...f, finalEvalScore: Number(e.target.value) }))} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Publications</label>
            <input value={form.publications} onChange={(e) => setForm((f) => ({ ...f, publications: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Patents</label>
            <input value={form.patents} onChange={(e) => setForm((f) => ({ ...f, patents: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Project</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
