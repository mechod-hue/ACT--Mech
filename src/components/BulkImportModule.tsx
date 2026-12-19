import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { StudentRecord } from '../types/portal';
import {
  downloadStudentExcelTemplate,
  exportRowsToExcel,
  parseSpreadsheetFile,
  STUDENT_TEMPLATE_COLUMNS,
} from '../utils/exports';
import { BTN_PRIMARY, BTN_SECONDARY, PageHeader, SELECT_CLS } from './shared/UIComponents';

const REQUIRED_FIELDS = ['registerNumber', 'name'];

export function BulkImportModule() {
  const { db, bulkUpsertStudents, showToast } = usePortal();
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [allowBulkUpdate, setAllowBulkUpdate] = useState(true);

  const handleFile = async (file: File) => {
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        showToast('Spreadsheet appears empty.', 'error');
        return;
      }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);

      // Auto-map exact/fuzzy matching column names
      const autoMap: Record<string, string> = {};
      STUDENT_TEMPLATE_COLUMNS.forEach((field) => {
        const hit = parsed.headers.find(
          (h) => h.toLowerCase().replace(/[^a-z0-9]/g, '') === field.toLowerCase().replace(/[^a-z0-9]/g, '')
        );
        autoMap[field] = hit || '';
      });
      setMapping(autoMap);
      showToast(`Loaded ${parsed.rows.length} row(s) from ${file.name}`);
    } catch {
      showToast('Could not read file. Use a valid .xlsx or .csv file.', 'error');
    }
  };

  const existingRegs = useMemo(() => new Set(db.students.map((s) => s.registerNumber)), [db.students]);

  const previewRows = useMemo(() => {
    const seenInFile = new Set<string>();
    return rawRows.map((row, idx) => {
      const getVal = (field: string) => {
        const srcCol = mapping[field];
        return srcCol ? (row[srcCol] ?? '').trim() : '';
      };
      const reg = getVal('registerNumber');
      const name = getVal('name');
      const errors: string[] = [];
      if (!reg) errors.push('Missing registerNumber');
      if (!name) errors.push('Missing name');
      if (reg && seenInFile.has(reg)) errors.push('Duplicate in file');
      if (reg) seenInFile.add(reg);
      const existsInDb = Boolean(reg && existingRegs.has(reg));
      if (existsInDb && !allowBulkUpdate) errors.push('Already exists in database');

      return {
        rowNum: idx + 1,
        reg,
        name,
        gender: (getVal('gender') || 'Male') as StudentRecord['gender'],
        yearOfStudy: Math.min(4, Math.max(1, Number(getVal('yearOfStudy')) || 1)) as StudentRecord['yearOfStudy'],
        semester: Math.min(8, Math.max(1, Number(getVal('semester')) || 1)) as StudentRecord['semester'],
        section: (getVal('section') || 'A').toUpperCase(),
        regulation: getVal('regulation') || 'R2025',
        mobile: getVal('mobile'),
        email: getVal('email'),
        dob: getVal('dob') || '2006-01-01',
        bloodGroup: getVal('bloodGroup') || 'O+',
        address: getVal('address') || 'Chennai',
        parentName: getVal('parentName') || 'Parent',
        parentMobile: getVal('parentMobile') || getVal('mobile'),
        admissionNumber: getVal('admissionNumber') || `ACT/ME/${reg.slice(-3)}`,
        academicYearOfAdmission: getVal('academicYearOfAdmission') || '2026-2027',
        admissionCategory: (getVal('admissionCategory') || 'Counselling (GQ)') as StudentRecord['admissionCategory'],
        tenthPercent: Number(getVal('tenthPercent')) || 0,
        twelfthPercent: Number(getVal('twelfthPercent')) || 0,
        firstGraduate: /^(yes|true|1)$/i.test(getVal('firstGraduate')),
        residence: (/hostel/i.test(getVal('residence')) ? 'Hostel' : 'Day Scholar') as StudentRecord['residence'],
        scholarshipDetails: getVal('scholarshipDetails'),
        technicalSkills: getVal('technicalSkills').split(',').map((s) => s.trim()).filter(Boolean),
        existsInDb,
        errors,
      };
    });
  }, [rawRows, mapping, existingRegs, allowBulkUpdate]);

  const validRows = previewRows.filter((r) => r.errors.length === 0);
  const errorCount = previewRows.length - validRows.length;

  const handleCommit = () => {
    if (validRows.length === 0) return;
    const now = new Date().toISOString();
    const defaultBatch = db.batches[0]?.id || 'BAT-2026-30';
    const defaultAdvisor = db.faculty[0]?.id || 'FAC-001';
    const payload: StudentRecord[] = validRows.map((r) => ({
      registerNumber: r.reg,
      admissionNumber: r.admissionNumber,
      name: r.name,
      dob: r.dob,
      gender: r.gender,
      bloodGroup: r.bloodGroup,
      mobile: r.mobile,
      email: r.email,
      address: r.address,
      parentName: r.parentName,
      parentMobile: r.parentMobile,
      academicYearOfAdmission: r.academicYearOfAdmission,
      batchId: db.batches.find((b) => b.yearOfStudy === r.yearOfStudy)?.id || defaultBatch,
      regulation: r.regulation,
      degreeProgramme: 'B.E. Mechanical Engineering',
      department: 'Mechanical Engineering',
      yearOfStudy: r.yearOfStudy,
      semester: r.semester,
      section: r.section,
      classAdvisorId: defaultAdvisor,
      mentorId: defaultAdvisor,
      admissionCategory: r.admissionCategory,
      tenthPercent: r.tenthPercent,
      twelfthPercent: r.twelfthPercent,
      scholarshipDetails: r.scholarshipDetails,
      firstGraduate: r.firstGraduate,
      residence: r.residence,
      extracurricular: [],
      technicalSkills: r.technicalSkills,
      certifications: [],
      isDemoData: false,
      createdAt: now,
      updatedAt: now,
    }));
    bulkUpsertStudents(payload);
    setRawRows([]);
    setFileName(null);
  };

  const handleExportCurrent = () => {
    exportRowsToExcel(
      db.students.map((s) => ({
        registerNumber: s.registerNumber,
        admissionNumber: s.admissionNumber,
        name: s.name,
        dob: s.dob,
        gender: s.gender,
        bloodGroup: s.bloodGroup || '',
        mobile: s.mobile,
        email: s.email,
        address: s.address,
        parentName: s.parentName,
        parentMobile: s.parentMobile,
        academicYearOfAdmission: s.academicYearOfAdmission,
        regulation: s.regulation,
        yearOfStudy: s.yearOfStudy,
        semester: s.semester,
        section: s.section,
        admissionCategory: s.admissionCategory,
        tenthPercent: s.tenthPercent,
        twelfthPercent: s.twelfthPercent,
        firstGraduate: s.firstGraduate ? 'Yes' : 'No',
        residence: s.residence,
        scholarshipDetails: s.scholarshipDetails || '',
        technicalSkills: s.technicalSkills.join(', '),
      })),
      'ACT_Students',
      'ACT_MECH_All_Students_Export'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Student Excel Import & Export"
        subtitle="Download the standard template, upload Excel (.xlsx) or CSV, map columns, detect duplicates, validate, preview, and commit."
        actions={
          <>
            <button type="button" onClick={downloadStudentExcelTemplate} className={BTN_SECONDARY}>
              <Download className="w-4 h-4" />
              Download Template
            </button>
            <button type="button" onClick={handleExportCurrent} className={BTN_PRIMARY}>
              <Download className="w-4 h-4" />
              Export All Students
            </button>
          </>
        }
      />

      {/* Upload Dropzone */}
      <div className="bg-white border border-dashed border-[#94A3B8] rounded-lg p-8 text-center">
        <Upload className="w-8 h-8 text-[#0B1F3A] mx-auto mb-3" />
        <p className="text-sm font-semibold text-[#0B1F3A]">
          {fileName ? `Loaded: ${fileName}` : 'Upload Student Spreadsheet (.xlsx or .csv)'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Required columns: <span className="font-mono">registerNumber</span> and <span className="font-mono">name</span>. Optional fields auto-map cleanly.
        </p>
        <label className={`${BTN_SECONDARY} mt-4 inline-flex`}>
          <span>Choose File</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </label>
      </div>

      {rawRows.length > 0 && (
        <>
          {/* Column Mapping */}
          <div className="bg-white border border-[#E2E6ED] rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0B1F3A]">Column Mapping</h2>
                <p className="text-xs text-slate-500">Match spreadsheet headers to ACT Student Master fields</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={allowBulkUpdate}
                  onChange={(e) => setAllowBulkUpdate(e.target.checked)}
                  className="w-4 h-4 accent-[#0B1F3A]"
                />
                Allow updating existing register numbers
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {['registerNumber', 'name', 'gender', 'yearOfStudy', 'semester', 'section', 'regulation', 'mobile', 'email', 'residence', 'firstGraduate', 'technicalSkills'].map((field) => (
                <div key={field}>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {field}{REQUIRED_FIELDS.includes(field) ? ' *' : ''}
                  </label>
                  <select
                    value={mapping[field] || ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value }))}
                    className={`${SELECT_CLS} w-full text-xs py-1.5`}
                  >
                    <option value="">— Unmapped —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Preview & Validation */}
          <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6ED] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  {validRows.length} valid row(s)
                </span>
                {errorCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                    <AlertCircle className="w-4 h-4" />
                    {errorCount} row(s) with errors
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { setRawRows([]); setFileName(null); }} className={BTN_SECONDARY}>
                  Discard
                </button>
                <button type="button" disabled={validRows.length === 0} onClick={handleCommit} className={BTN_PRIMARY}>
                  Import {validRows.length} Valid Student(s)
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-slate-600">
                    <th className="py-2.5 px-3 font-medium">#</th>
                    <th className="py-2.5 px-3 font-medium">Register No.</th>
                    <th className="py-2.5 px-3 font-medium">Name</th>
                    <th className="py-2.5 px-3 font-medium">Cohort</th>
                    <th className="py-2.5 px-3 font-medium">Mode</th>
                    <th className="py-2.5 px-3 font-medium">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {previewRows.slice(0, 50).map((r) => (
                    <tr key={r.rowNum} className={r.errors.length > 0 ? 'bg-red-50/40' : ''}>
                      <td className="py-2 px-3 font-mono text-slate-500">{r.rowNum}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-[#0B1F3A]">{r.reg || '—'}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{r.name || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">Yr {r.yearOfStudy} · Sem {r.semester} · Sec {r.section}</td>
                      <td className="py-2 px-3 text-slate-600">{r.existsInDb ? 'Update' : 'New'}</td>
                      <td className={`py-2 px-3 font-medium ${r.errors.length > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                        {r.errors.length > 0 ? r.errors.join('; ') : 'Ready'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
