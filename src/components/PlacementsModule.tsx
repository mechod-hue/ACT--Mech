import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { InternshipRecord, PlacementRecord } from '../types/portal';
import { computePlacementSummary } from '../utils/analytics';
import { exportRowsToExcel } from '../utils/exports';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS, StatCard } from './shared/UIComponents';

export function PlacementsModule() {
  const { db, currentUser, visibleStudents, upsertPlacement, upsertInternship, setSelectedStudentReg } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [tab, setTab] = useState<'placements' | 'internships'>('placements');

  const [plcModal, setPlcModal] = useState(false);
  const [plcForm, setPlcForm] = useState<PlacementRecord>({
    id: '',
    registerNumber: db.students[0]?.registerNumber || '',
    type: 'Placement',
    companyName: '',
    driveDate: new Date().toISOString().slice(0, 10),
    jobRole: '',
    packageLpa: 5.0,
    selectionStatus: 'Selected',
    offerLetterRef: '',
    remarks: '',
  });

  const [intModal, setIntModal] = useState(false);
  const [intForm, setIntForm] = useState<InternshipRecord>({
    id: '',
    registerNumber: db.students[0]?.registerNumber || '',
    companyName: '',
    domain: '',
    kind: 'Internship',
    durationWeeks: 4,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    stipend: '',
    certificateRef: '',
    status: 'Completed',
  });

  const visibleRegs = useMemo(() => new Set(visibleStudents.map((s) => s.registerNumber)), [visibleStudents]);
  const summary = useMemo(() => computePlacementSummary(visibleStudents, db.placements), [visibleStudents, db.placements]);
  const plcRows = db.placements.filter((p) => visibleRegs.has(p.registerNumber));
  const intRows = db.internships.filter((i) => visibleRegs.has(i.registerNumber));

  const pkgData = plcRows
    .filter((p) => p.type === 'Placement' && p.packageLpa > 0)
    .map((p) => ({
      company: p.companyName.split(' ')[0],
      packageLpa: p.packageLpa,
    }));

  const handleSavePlacement = (e: React.FormEvent) => {
    e.preventDefault();
    upsertPlacement({ ...plcForm, id: `PLC-${Date.now()}` }, true);
    setPlcModal(false);
  };

  const handleSaveInternship = (e: React.FormEvent) => {
    e.preventDefault();
    upsertInternship({ ...intForm, id: `INT-${Date.now()}` }, true);
    setIntModal(false);
  };

  const handleExport = () => {
    if (tab === 'placements') {
      exportRowsToExcel(
        plcRows.map((p) => ({
          'Register Number': p.registerNumber,
          Student: db.students.find((s) => s.registerNumber === p.registerNumber)?.name || '',
          Track: p.type,
          Company: p.companyName,
          Role: p.jobRole,
          'Package (LPA)': p.packageLpa,
          Status: p.selectionStatus,
          Date: p.driveDate,
          'Offer Ref': p.offerLetterRef || '',
        })),
        'Placements',
        'ACT_MECH_Placement_Report'
      );
    } else {
      exportRowsToExcel(
        intRows.map((i) => ({
          'Register Number': i.registerNumber,
          Student: db.students.find((s) => s.registerNumber === i.registerNumber)?.name || '',
          Company: i.companyName,
          Domain: i.domain,
          Type: i.kind,
          'Duration (wks)': i.durationWeeks,
          Stipend: i.stipend || '',
          Status: i.status,
        })),
        'Internships',
        'ACT_MECH_Internship_Report'
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Placement & Internship Management"
        subtitle="Campus placement drives, salary packages, offer letters, higher education, entrepreneurship, and industrial training."
        actions={
          <>
            <button type="button" onClick={handleExport} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              Export Excel
            </button>
            {roleMeta.canManagePlacements && (
              <button
                type="button"
                onClick={() => (tab === 'placements' ? setPlcModal(true) : setIntModal(true))}
                className={BTN_PRIMARY}
              >
                <Plus className="w-4 h-4" />
                Add {tab === 'placements' ? 'Placement' : 'Internship'}
              </button>
            )}
          </>
        }
      />

      {currentUser?.role !== 'STUDENT' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Placement Rate" value={`${summary.placementRate.toFixed(1)}%`} sublabel={`${summary.placedCount} of ${summary.eligibleCount} final-year`} accent="gold" />
          <StatCard label="Average Package" value={`₹${summary.avgPackage.toFixed(2)} LPA`} sublabel={`Highest: ₹${summary.maxPackage.toFixed(2)} LPA`} />
          <StatCard label="Higher Studies / Venture" value={summary.higherEdCount + summary.entrepreneurCount} sublabel={`${summary.higherEdCount} Higher Ed · ${summary.entrepreneurCount} Startup`} />
          <StatCard label="Internships Logged" value={intRows.length} sublabel={`${intRows.filter((i) => i.status === 'Completed').length} completed`} accent="green" />
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button type="button" onClick={() => setTab('placements')} className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'placements' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
          Placements & Progression ({plcRows.length})
        </button>
        <button type="button" onClick={() => setTab('internships')} className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'internships' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'}`}>
          Internships & Training ({intRows.length})
        </button>
      </div>

      {tab === 'placements' ? (
        <div className="space-y-5">
          <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                    <th className="py-3 px-4 font-medium">Student</th>
                    <th className="py-3 px-3 font-medium">Track</th>
                    <th className="py-3 px-3 font-medium">Company / Institution</th>
                    <th className="py-3 px-3 font-medium">Role / Programme</th>
                    <th className="py-3 px-3 text-right font-medium">Package (LPA)</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {plcRows.map((p) => {
                    const st = db.students.find((s) => s.registerNumber === p.registerNumber);
                    return (
                      <tr key={p.id} onClick={() => setSelectedStudentReg(p.registerNumber)} className="hover:bg-[#F8FAFC] cursor-pointer">
                        <td className="py-2.5 px-4 text-xs">
                          <span className="font-semibold text-slate-900">{st?.name || p.registerNumber}</span>
                          <span className="block font-mono text-[11px] text-slate-500">{p.registerNumber}</span>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600">{p.type}</td>
                        <td className="py-2.5 px-3 text-xs font-medium text-[#0B1F3A]">{p.companyName}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-700">{p.jobRole}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                          {p.packageLpa > 0 ? `₹${p.packageLpa.toFixed(1)}` : '—'}
                        </td>
                        <td className={`py-2.5 px-4 text-xs font-semibold ${p.selectionStatus === 'Selected' ? 'text-emerald-700' : 'text-slate-700'}`}>
                          {p.selectionStatus}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {pkgData.length > 0 && currentUser?.role !== 'STUDENT' && (
            <div className="bg-white border border-[#E2E6ED] rounded-lg p-5">
              <h3 className="text-base font-bold text-[#0B1F3A] mb-3">Salary Packages by Company (LPA)</h3>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pkgData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                    <XAxis dataKey="company" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="packageLpa" name="Package (LPA)" fill="#B89342" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-3 font-medium">Organization</th>
                  <th className="py-3 px-3 font-medium">Domain / Type</th>
                  <th className="py-3 px-3 text-right font-medium">Duration</th>
                  <th className="py-3 px-3 font-medium">Stipend</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {intRows.map((i) => {
                  const st = db.students.find((s) => s.registerNumber === i.registerNumber);
                  return (
                    <tr key={i.id} onClick={() => setSelectedStudentReg(i.registerNumber)} className="hover:bg-[#F8FAFC] cursor-pointer">
                      <td className="py-2.5 px-4 text-xs">
                        <span className="font-semibold text-slate-900">{st?.name || i.registerNumber}</span>
                        <span className="block font-mono text-[11px] text-slate-500">{i.registerNumber}</span>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-[#0B1F3A]">{i.companyName}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-700">{i.domain} · {i.kind}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">{i.durationWeeks} wks</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">{i.stipend || '—'}</td>
                      <td className={`py-2.5 px-4 text-xs font-semibold ${i.status === 'Completed' ? 'text-emerald-700' : 'text-amber-700'}`}>{i.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={plcModal} title="Add Placement / Progression Record" onClose={() => setPlcModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSavePlacement} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select value={plcForm.registerNumber} onChange={(e) => setPlcForm((f) => ({ ...f, registerNumber: e.target.value }))} className={`${SELECT_CLS} w-full`}>
              {db.students.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Track</label>
            <select value={plcForm.type} onChange={(e) => setPlcForm((f) => ({ ...f, type: e.target.value as PlacementRecord['type'] }))} className={`${SELECT_CLS} w-full`}>
              <option>Placement</option>
              <option>Higher Education</option>
              <option>Competitive Exam</option>
              <option>Entrepreneurship</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select value={plcForm.selectionStatus} onChange={(e) => setPlcForm((f) => ({ ...f, selectionStatus: e.target.value as PlacementRecord['selectionStatus'] }))} className={`${SELECT_CLS} w-full`}>
              <option>Selected</option>
              <option>Shortlisted</option>
              <option>In Process</option>
              <option>Not Placed</option>
              <option>Higher Studies</option>
              <option>Venture Active</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Company / Institution *</label>
            <input required value={plcForm.companyName} onChange={(e) => setPlcForm((f) => ({ ...f, companyName: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role / Programme *</label>
            <input required value={plcForm.jobRole} onChange={(e) => setPlcForm((f) => ({ ...f, jobRole: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Package (LPA)</label>
            <input type="number" step="0.1" min="0" value={plcForm.packageLpa} onChange={(e) => setPlcForm((f) => ({ ...f, packageLpa: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Drive Date</label>
            <input type="date" value={plcForm.driveDate} onChange={(e) => setPlcForm((f) => ({ ...f, driveDate: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Offer Letter Ref</label>
            <input value={plcForm.offerLetterRef || ''} onChange={(e) => setPlcForm((f) => ({ ...f, offerLetterRef: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPlcModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Record</button>
          </div>
        </form>
      </Modal>

      <Modal open={intModal} title="Add Internship / Industrial Training" onClose={() => setIntModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSaveInternship} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
            <select value={intForm.registerNumber} onChange={(e) => setIntForm((f) => ({ ...f, registerNumber: e.target.value }))} className={`${SELECT_CLS} w-full`}>
              {db.students.map((s) => <option key={s.registerNumber} value={s.registerNumber}>{s.registerNumber} — {s.name}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Company *</label>
            <input required value={intForm.companyName} onChange={(e) => setIntForm((f) => ({ ...f, companyName: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Domain *</label>
            <input required value={intForm.domain} onChange={(e) => setIntForm((f) => ({ ...f, domain: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Duration (Weeks)</label>
            <input type="number" min="1" value={intForm.durationWeeks} onChange={(e) => setIntForm((f) => ({ ...f, durationWeeks: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Stipend</label>
            <input value={intForm.stipend || ''} onChange={(e) => setIntForm((f) => ({ ...f, stipend: e.target.value }))} className={INPUT_CLS} placeholder="₹10,000 / mo" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select value={intForm.status} onChange={(e) => setIntForm((f) => ({ ...f, status: e.target.value as InternshipRecord['status'] }))} className={`${SELECT_CLS} w-full`}>
              <option>Completed</option>
              <option>Ongoing</option>
              <option>Planned</option>
            </select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIntModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Internship</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
