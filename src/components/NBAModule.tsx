import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Save } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { computeNBAAttainment } from '../utils/analytics';
import { exportRowsToExcel, exportTableToPDF } from '../utils/exports';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, PageHeader, SELECT_CLS, StatCard } from './shared/UIComponents';

export function NBAModule() {
  const { db, currentUser, upsertNBAAttainment } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [selectedCode, setSelectedCode] = useState(db.nbaAttainment[0]?.courseCode || 'ME3591');

  const baseRecord = db.nbaAttainment.find((n) => n.courseCode === selectedCode) || db.nbaAttainment[0];
  const [draft, setDraft] = useState(baseRecord);

  // Sync draft when course selection switches
  const handleSelectCourse = (code: string) => {
    setSelectedCode(code);
    const next = db.nbaAttainment.find((n) => n.courseCode === code);
    if (next) setDraft(JSON.parse(JSON.stringify(next)));
  };

  const calc = useMemo(() => computeNBAAttainment(draft), [draft]);

  const coChartData = calc.overallCO.map((val, i) => ({
    co: `CO${i + 1}`,
    Direct: draft.directCO[i],
    Indirect: draft.indirectCO[i],
    Overall: val,
  }));

  const poChartData = calc.poAttainment.map((val, i) => ({
    po: `PO${i + 1}`,
    Attainment: val,
  }));

  const updateCO = (kind: 'directCO' | 'indirectCO', idx: number, value: number) => {
    const clamped = Math.max(0, Math.min(3, value));
    setDraft((prev) => ({
      ...prev,
      [kind]: prev[kind].map((v, i) => (i === idx ? clamped : v)),
    }));
  };

  const cycleMatrixCell = (kind: 'coPoMatrix' | 'coPsoMatrix', r: number, c: number) => {
    if (!roleMeta.canManageNBA) return;
    setDraft((prev) => ({
      ...prev,
      [kind]: prev[kind].map((row, ri) =>
        ri === r ? row.map((v, ci) => (ci === c ? (v + 1) % 4 : v)) : row
      ),
    }));
  };

  const handleSave = () => {
    upsertNBAAttainment({ ...draft, updatedAt: new Date().toISOString() });
  };

  const handleExportExcel = () => {
    const rows = calc.overallCO.map((overall, idx) => ({
      Course: draft.courseCode,
      'Academic Year': draft.academicYear,
      CO: `CO${idx + 1}`,
      'Direct (80%)': draft.directCO[idx],
      'Indirect (20%)': draft.indirectCO[idx],
      'Final CO Attainment': overall,
      ...Object.fromEntries(draft.coPoMatrix[idx].map((v, pi) => [`PO${pi + 1} Map`, v])),
      ...Object.fromEntries(draft.coPsoMatrix[idx].map((v, si) => [`PSO${si + 1} Map`, v])),
    }));
    exportRowsToExcel(rows, `NBA_${draft.courseCode}`, `ACT_MECH_NBA_${draft.courseCode}`);
  };

  const handleExportPDF = () => {
    exportTableToPDF(
      `NBA CO-PO Attainment Report (${draft.courseCode})`,
      `Academic Year ${draft.academicYear} · Semester ${draft.semester}`,
      ['Outcome', 'Direct (0–3)', 'Indirect (0–3)', 'Final (80:20)', 'Target Level'],
      calc.overallCO.map((v, idx) => [`CO${idx + 1}`, draft.directCO[idx].toFixed(2), draft.indirectCO[idx].toFixed(2), v.toFixed(2), (draft.targetPercent / 100 * 3).toFixed(2)]),
      `ACT_MECH_NBA_${draft.courseCode}`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="NBA Accreditation & CO-PO Attainment"
        subtitle="Direct (80%) + Indirect (20%) automated attainment computation, interactive CO-PO/PSO mapping matrices, and exit surveys."
        actions={
          <>
            <select aria-label="Select course" value={selectedCode} onChange={(e) => handleSelectCourse(e.target.value)} className={SELECT_CLS}>
              {db.nbaAttainment.map((n) => (
                <option key={n.courseCode} value={n.courseCode}>
                  {n.courseCode} ({n.academicYear})
                </option>
              ))}
            </select>
            <button type="button" onClick={handleExportExcel} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              Excel
            </button>
            <button type="button" onClick={handleExportPDF} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              PDF
            </button>
            {roleMeta.canManageNBA && (
              <button type="button" onClick={handleSave} className={BTN_PRIMARY}>
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Avg CO Attainment" value={`${calc.avgCOAttainment.toFixed(2)} / 3.00`} sublabel={`Target ${(draft.targetPercent / 100 * 3).toFixed(2)} (${draft.targetPercent}%)`} accent="gold" />
        <StatCard label="Course Exit Survey" value={`${draft.exitSurveyResponses}`} sublabel="Student responses collected" />
        <StatCard label="Student Feedback" value={`${draft.studentFeedbackScore.toFixed(1)} / 5.0`} sublabel="Mid/End semester rating" accent="green" />
        <StatCard label="Graduate Exit Rating" value={`${draft.graduateExitRating.toFixed(1)} / 5.0`} sublabel="Program satisfaction score" />
      </div>

      {/* Direct & Indirect CO Entry + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0B1F3A] mb-3">CO-wise Direct & Indirect Inputs</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E2E6ED] text-left text-slate-500">
                <th className="py-2 font-medium">CO</th>
                <th className="py-2 font-medium text-right">Direct (80%)</th>
                <th className="py-2 font-medium text-right">Indirect (20%)</th>
                <th className="py-2 font-medium text-right">Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {calc.overallCO.map((val, idx) => (
                <tr key={idx}>
                  <td className="py-2 font-mono font-bold text-[#0B1F3A]">CO{idx + 1}</td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="3"
                      disabled={!roleMeta.canManageNBA}
                      value={draft.directCO[idx]}
                      onChange={(e) => updateCO('directCO', idx, Number(e.target.value))}
                      className="w-16 text-right px-2 py-1 border border-[#D4DAE3] rounded font-mono tabular-nums"
                    />
                  </td>
                  <td className="py-2 text-right">
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="3"
                      disabled={!roleMeta.canManageNBA}
                      value={draft.indirectCO[idx]}
                      onChange={(e) => updateCO('indirectCO', idx, Number(e.target.value))}
                      className="w-16 text-right px-2 py-1 border border-[#D4DAE3] rounded font-mono tabular-nums"
                    />
                  </td>
                  <td className="py-2 text-right font-mono font-bold tabular-nums text-emerald-700">
                    {val.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0B1F3A] mb-3">CO Attainment Comparison (Scale 0–3)</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
                <XAxis dataKey="co" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 3]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Direct" fill="#0B1F3A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Indirect" fill="#64748B" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Overall" fill="#B89342" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive CO-PO & CO-PSO Matrix */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-5 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">CO–PO & CO–PSO Mapping Matrix</h2>
            <p className="text-xs text-slate-500">Click any cell to cycle correlation level (0 = None, 1 = Low, 2 = Medium, 3 = High)</p>
          </div>
        </div>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-slate-600">
              <th className="py-2 px-2 text-left font-semibold">CO</th>
              {Array.from({ length: 12 }, (_, i) => (
                <th key={i} className="py-2 px-1 text-center font-mono">PO{i + 1}</th>
              ))}
              <th className="py-2 px-1 border-l border-[#D4DAE3] text-center font-mono">PSO1</th>
              <th className="py-2 px-1 text-center font-mono">PSO2</th>
              <th className="py-2 px-1 text-center font-mono">PSO3</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF1F5]">
            {draft.coPoMatrix.map((row, ri) => (
              <tr key={ri}>
                <td className="py-2 px-2 font-mono font-bold text-[#0B1F3A]">CO{ri + 1}</td>
                {row.map((val, ci) => (
                  <td key={ci} className="py-1.5 px-1 text-center">
                    <button
                      type="button"
                      onClick={() => cycleMatrixCell('coPoMatrix', ri, ci)}
                      className={`w-7 h-7 rounded font-mono text-xs font-semibold cursor-pointer transition-colors ${
                        val === 3
                          ? 'bg-[#0B1F3A] text-white'
                          : val === 2
                          ? 'bg-[#16325C]/20 text-[#0B1F3A]'
                          : val === 1
                          ? 'bg-slate-100 text-slate-700'
                          : 'text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {val || '–'}
                    </button>
                  </td>
                ))}
                {draft.coPsoMatrix[ri].map((val, si) => (
                  <td key={si} className={`py-1.5 px-1 text-center ${si === 0 ? 'border-l border-[#D4DAE3]' : ''}`}>
                    <button
                      type="button"
                      onClick={() => cycleMatrixCell('coPsoMatrix', ri, si)}
                      className={`w-7 h-7 rounded font-mono text-xs font-semibold cursor-pointer ${
                        val === 3
                          ? 'bg-[#B89342] text-white'
                          : val === 2
                          ? 'bg-[#EFE6CF] text-[#6E5111]'
                          : val === 1
                          ? 'bg-slate-100 text-slate-700'
                          : 'text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {val || '–'}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-[#F8FAFC] font-mono font-semibold text-[#0B1F3A] border-t-2 border-[#D4DAE3]">
              <td className="py-2 px-2">Attain.</td>
              {calc.poAttainment.map((v, i) => (
                <td key={i} className="py-2 px-1 text-center tabular-nums text-[11px]">{v > 0 ? v.toFixed(1) : '–'}</td>
              ))}
              {calc.psoAttainment.map((v, i) => (
                <td key={i} className={`py-2 px-1 text-center tabular-nums text-[11px] ${i === 0 ? 'border-l border-[#D4DAE3]' : ''}`}>{v > 0 ? v.toFixed(1) : '–'}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* PO Attainment Chart */}
      <div className="bg-white border border-[#E2E6ED] rounded-lg p-5">
        <h2 className="text-base font-bold text-[#0B1F3A] mb-3">Automated PO Attainment Profile (PO1–PO12)</h2>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={poChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E6ED" vertical={false} />
              <XAxis dataKey="po" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 3]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="Attainment" fill="#16325C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
