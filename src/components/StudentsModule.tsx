import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Edit3, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { StudentRecord } from '../types/portal';
import { ROLE_META } from '../utils/permissions';
import { computeStudentAcademics, computeStudentAttendance } from '../utils/analytics';
import { exportRowsToExcel } from '../utils/exports';
import {
  AttendanceText,
  BTN_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLS,
  Modal,
  PageHeader,
  Pagination,
  SELECT_CLS,
  SlideDrawer,
} from './shared/UIComponents';

const PAGE_SIZE = 10;

function emptyStudent(defaultBatchId: string, advisorId: string): StudentRecord {
  const now = new Date().toISOString();
  return {
    registerNumber: '',
    admissionNumber: '',
    name: '',
    dob: '2006-01-01',
    gender: 'Male',
    bloodGroup: 'O+',
    mobile: '',
    email: '',
    address: '',
    parentName: '',
    parentMobile: '',
    academicYearOfAdmission: '2026-2027',
    batchId: defaultBatchId,
    regulation: 'R2025',
    degreeProgramme: 'B.E. Mechanical Engineering',
    department: 'Mechanical Engineering',
    yearOfStudy: 1,
    semester: 1,
    section: 'A',
    classAdvisorId: advisorId,
    mentorId: advisorId,
    admissionCategory: 'Counselling (GQ)',
    tenthPercent: 0,
    twelfthPercent: 0,
    diplomaDetails: '',
    scholarshipDetails: '',
    firstGraduate: false,
    residence: 'Day Scholar',
    transportDetails: '',
    extracurricular: [],
    technicalSkills: [],
    certifications: [],
    achievementsSummary: '',
    remarks: '',
    isDemoData: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function StudentsModule() {
  const {
    db,
    currentUser,
    filteredStudents,
    globalSearch,
    setGlobalSearch,
    filters,
    setFilters,
    upsertStudent,
    deleteStudent,
    setSelectedStudentReg,
  } = usePortal();

  const roleMeta = ROLE_META[currentUser!.role];
  const [sortBy, setSortBy] = useState<'registerNumber' | 'name' | 'yearOfStudy' | 'cgpa' | 'att'>('registerNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIsNew, setEditingIsNew] = useState(true);
  const [formTab, setFormTab] = useState<'personal' | 'academic' | 'additional'>('personal');
  const [form, setForm] = useState<StudentRecord>(() =>
    emptyStudent(db.batches[0]?.id || 'BAT-2026-30', db.faculty[0]?.id || 'FAC-001')
  );
  const [skillsText, setSkillsText] = useState('');
  const [extraText, setExtraText] = useState('');
  const [certsText, setCertsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return filteredStudents.map((s) => ({
      s,
      att: computeStudentAttendance(s.registerNumber, db.attendanceSessions).percentage,
      acad: computeStudentAcademics(s.registerNumber, db.marks, db.courses),
    }));
  }, [filteredStudents, db.attendanceSessions, db.marks, db.courses]);

  const sorted = useMemo(() => {
    const arr = [...enriched];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'registerNumber') cmp = a.s.registerNumber.localeCompare(b.s.registerNumber);
      else if (sortBy === 'name') cmp = a.s.name.localeCompare(b.s.name);
      else if (sortBy === 'yearOfStudy') cmp = a.s.yearOfStudy - b.s.yearOfStudy;
      else if (sortBy === 'cgpa') cmp = a.acad.cgpa - b.acad.cgpa;
      else if (sortBy === 'att') cmp = a.att - b.att;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [enriched, sortBy, sortDir]);

  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const openNew = () => {
    setForm(emptyStudent(db.batches[0]?.id || 'BAT-2026-30', db.faculty[0]?.id || 'FAC-001'));
    setSkillsText('');
    setExtraText('');
    setCertsText('');
    setFormTab('personal');
    setEditingIsNew(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (s: StudentRecord) => {
    setForm({ ...s });
    setSkillsText(s.technicalSkills.join(', '));
    setExtraText(s.extracurricular.join(', '));
    setCertsText(s.certifications.join(', '));
    setFormTab('personal');
    setEditingIsNew(false);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.registerNumber.trim() || !form.name.trim()) {
      setFormError('Register Number and Student Name are required.');
      return;
    }
    if (editingIsNew && db.students.some((x) => x.registerNumber === form.registerNumber.trim())) {
      setFormError(`Register Number ${form.registerNumber.trim()} already exists.`);
      return;
    }
    const payload: StudentRecord = {
      ...form,
      registerNumber: form.registerNumber.trim(),
      name: form.name.trim(),
      technicalSkills: skillsText.split(',').map((t) => t.trim()).filter(Boolean),
      extracurricular: extraText.split(',').map((t) => t.trim()).filter(Boolean),
      certifications: certsText.split(',').map((t) => t.trim()).filter(Boolean),
      updatedAt: new Date().toISOString(),
    };
    upsertStudent(payload, editingIsNew);
    setModalOpen(false);
  };

  const handleExport = () => {
    const rows = sorted.map(({ s, att, acad }) => ({
      'Register Number': s.registerNumber,
      'Admission Number': s.admissionNumber,
      Name: s.name,
      Gender: s.gender,
      Year: s.yearOfStudy,
      Semester: s.semester,
      Section: s.section,
      Regulation: s.regulation,
      Mobile: s.mobile,
      Email: s.email,
      'Attendance %': att,
      CGPA: acad.cgpa,
      Arrears: acad.arrears,
      Residence: s.residence,
      'First Graduate': s.firstGraduate ? 'Yes' : 'No',
    }));
    exportRowsToExcel(rows, 'Student_Master', 'ACT_MECH_Student_Master');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={currentUser?.role === 'STUDENT' ? 'My Academic Profile' : 'Student Master Database'}
        subtitle="Complete student registration, academic history, personal metadata, and printable profile records."
        actions={
          <>
            {currentUser?.role !== 'STUDENT' && (
              <button type="button" onClick={handleExport} className={BTN_SECONDARY}>
                <Download className="w-4 h-4" />
                Export Excel
              </button>
            )}
            {roleMeta.canManageStudents && (
              <button type="button" onClick={openNew} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" />
                Add Student
              </button>
            )}
          </>
        }
      />

      {/* Search & Filter Toolbar */}
      {currentUser?.role !== 'STUDENT' && (
        <div className="bg-white border border-[#E2E6ED] rounded-lg p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by register number, name, admission no., or email..."
              className={`${INPUT_CLS} pl-9`}
            />
          </div>
          <select
            aria-label="Filter year"
            value={filters.yearOfStudy}
            onChange={(e) => {
              setFilters((f) => ({ ...f, yearOfStudy: e.target.value }));
              setPage(1);
            }}
            className={SELECT_CLS}
          >
            <option value="ALL">All Years</option>
            <option value="1">I Year</option>
            <option value="2">II Year</option>
            <option value="3">III Year</option>
            <option value="4">IV Year</option>
          </select>
          <select
            aria-label="Filter section"
            value={filters.section}
            onChange={(e) => {
              setFilters((f) => ({ ...f, section: e.target.value }));
              setPage(1);
            }}
            className={SELECT_CLS}
          >
            <option value="ALL">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
          </select>
          <select
            aria-label="Filter regulation"
            value={filters.regulation}
            onChange={(e) => {
              setFilters((f) => ({ ...f, regulation: e.target.value }));
              setPage(1);
            }}
            className={SELECT_CLS}
          >
            <option value="ALL">All Regulations</option>
            <option value="R2021">R2021</option>
            <option value="R2025">R2025</option>
          </select>
        </div>
      )}

      {/* Table */}
      {sorted.length === 0 ? (
        <EmptyState
          title="No matching students found"
          description="Try clearing search filters or register a new student in the master database."
          action={
            roleMeta.canManageStudents ? (
              <button type="button" onClick={openNew} className={BTN_PRIMARY}>
                Add First Student
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">
                    <button type="button" onClick={() => toggleSort('registerNumber')} className="inline-flex items-center gap-1 cursor-pointer">
                      Register No. <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 font-medium">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 cursor-pointer">
                      Student Name <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 font-medium">
                    <button type="button" onClick={() => toggleSort('yearOfStudy')} className="inline-flex items-center gap-1 cursor-pointer">
                      Cohort <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 font-medium">Contact</th>
                  <th className="py-3 px-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort('att')} className="inline-flex items-center gap-1 cursor-pointer">
                      Attendance <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right font-medium">
                    <button type="button" onClick={() => toggleSort('cgpa')} className="inline-flex items-center gap-1 cursor-pointer">
                      CGPA <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {paginated.map(({ s, att, acad }) => (
                  <tr key={s.registerNumber} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentReg(s.registerNumber)}
                        className="font-mono text-xs font-semibold text-[#0B1F3A] hover:underline cursor-pointer"
                      >
                        {s.registerNumber}
                      </button>
                      <span className="block text-[11px] text-slate-400">{s.regulation}</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentReg(s.registerNumber)}
                        className="text-left font-medium text-slate-900 hover:text-[#0B1F3A] cursor-pointer"
                      >
                        {s.name}
                      </button>
                      <span className="block text-[11px] text-slate-500">
                        {s.gender} · {s.residence}{s.firstGraduate ? ' · First Grad' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                      Year {s.yearOfStudy} · Sem {s.semester} · Sec {s.section}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      <span className="block font-mono tabular-nums">{s.mobile}</span>
                      <span className="block text-[11px] text-slate-400 truncate max-w-[160px]">{s.email}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <AttendanceText percentage={att} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                      <span className="font-semibold text-[#0B1F3A]">{acad.cgpa.toFixed(2)}</span>
                      {acad.arrears > 0 && (
                        <span className="block text-[11px] text-red-700">{acad.arrears} arrear(s)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentReg(s.registerNumber)}
                          className="px-2.5 py-1 text-xs font-medium text-[#0B1F3A] border border-[#D4DAE3] rounded hover:bg-slate-100 cursor-pointer"
                        >
                          View
                        </button>
                        {roleMeta.canManageStudents && (
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${s.name}`}
                            className="p-1.5 text-slate-600 hover:text-[#0B1F3A] hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {roleMeta.canDeleteRecords && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete student ${s.name} (${s.registerNumber})?`)) {
                                deleteStudent(s.registerNumber);
                              }
                            }}
                            aria-label={`Delete ${s.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalItems={sorted.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      )}

      {/* Add / Edit Student Modal */}
      <Modal
        open={modalOpen}
        title={editingIsNew ? 'Register New Student' : `Edit Student · ${form.registerNumber}`}
        subtitle="Personal, academic, and additional student information"
        onClose={() => setModalOpen(false)}
      >
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5 w-fit">
          {(['personal', 'academic', 'additional'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFormTab(t)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                formTab === t ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t} Info
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {formTab === 'personal' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Register Number *</label>
                <input
                  required
                  disabled={!editingIsNew}
                  value={form.registerNumber}
                  onChange={(e) => setForm((f) => ({ ...f, registerNumber: e.target.value }))}
                  className={`${INPUT_CLS} font-mono disabled:bg-slate-100`}
                  placeholder="410126114001"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className={INPUT_CLS}
                  placeholder="Student full name"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                <input type="date" value={form.dob} onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as StudentRecord['gender'] }))} className={`${SELECT_CLS} w-full`}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
                  <input value={form.bloodGroup || ''} onChange={(e) => setForm((f) => ({ ...f, bloodGroup: e.target.value }))} className={INPUT_CLS} placeholder="O+" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number</label>
                <input value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))} className={`${INPUT_CLS} font-mono`} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email ID</label>
                <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Parent / Guardian Name</label>
                <input value={form.parentName} onChange={(e) => setForm((f) => ({ ...f, parentName: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Parent Mobile Number</label>
                <input value={form.parentMobile} onChange={(e) => setForm((f) => ({ ...f, parentMobile: e.target.value }))} className={`${INPUT_CLS} font-mono`} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Communication Address</label>
                <textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} className={INPUT_CLS} />
              </div>
            </div>
          )}

          {formTab === 'academic' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admission Number</label>
                <input value={form.admissionNumber} onChange={(e) => setForm((f) => ({ ...f, admissionNumber: e.target.value }))} className={`${INPUT_CLS} font-mono`} placeholder="ACT/ME/26/001" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admission Batch</label>
                <select value={form.batchId} onChange={(e) => setForm((f) => ({ ...f, batchId: e.target.value }))} className={`${SELECT_CLS} w-full`}>
                  {db.batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.label} ({b.regulation})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Regulation</label>
                <input value={form.regulation} onChange={(e) => setForm((f) => ({ ...f, regulation: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admission Category</label>
                <select value={form.admissionCategory} onChange={(e) => setForm((f) => ({ ...f, admissionCategory: e.target.value as StudentRecord['admissionCategory'] }))} className={`${SELECT_CLS} w-full`}>
                  <option>Counselling (GQ)</option>
                  <option>Management Quota</option>
                  <option>Lateral Entry</option>
                  <option>Sports Quota</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                  <select value={form.yearOfStudy} onChange={(e) => setForm((f) => ({ ...f, yearOfStudy: Number(e.target.value) as StudentRecord['yearOfStudy'] }))} className={`${SELECT_CLS} w-full`}>
                    {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                  <select value={form.semester} onChange={(e) => setForm((f) => ({ ...f, semester: Number(e.target.value) as StudentRecord['semester'] }))} className={`${SELECT_CLS} w-full`}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Section</label>
                  <input value={form.section} onChange={(e) => setForm((f) => ({ ...f, section: e.target.value.toUpperCase() }))} className={INPUT_CLS} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Class Advisor</label>
                <select value={form.classAdvisorId} onChange={(e) => setForm((f) => ({ ...f, classAdvisorId: e.target.value }))} className={`${SELECT_CLS} w-full`}>
                  {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Faculty Mentor</label>
                <select value={form.mentorId} onChange={(e) => setForm((f) => ({ ...f, mentorId: e.target.value }))} className={`${SELECT_CLS} w-full`}>
                  {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">10th Percentage (%)</label>
                <input type="number" step="0.1" min="0" max="100" value={form.tenthPercent} onChange={(e) => setForm((f) => ({ ...f, tenthPercent: Number(e.target.value) }))} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">12th Percentage (%)</label>
                <input type="number" step="0.1" min="0" max="100" value={form.twelfthPercent} onChange={(e) => setForm((f) => ({ ...f, twelfthPercent: Number(e.target.value) }))} className={INPUT_CLS} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Diploma Details (Lateral Entry, if applicable)</label>
                <input value={form.diplomaDetails || ''} onChange={(e) => setForm((f) => ({ ...f, diplomaDetails: e.target.value }))} className={INPUT_CLS} />
              </div>
            </div>
          )}

          {formTab === 'additional' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Residence</label>
                <select value={form.residence} onChange={(e) => setForm((f) => ({ ...f, residence: e.target.value as StudentRecord['residence'] }))} className={`${SELECT_CLS} w-full`}>
                  <option>Day Scholar</option>
                  <option>Hostel</option>
                </select>
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input id="firstGrad" type="checkbox" checked={form.firstGraduate} onChange={(e) => setForm((f) => ({ ...f, firstGraduate: e.target.checked }))} className="w-4 h-4 accent-[#0B1F3A]" />
                <label htmlFor="firstGrad" className="text-xs font-medium text-slate-700">First Graduate Status</label>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Government Scholarship Details</label>
                <input value={form.scholarshipDetails || ''} onChange={(e) => setForm((f) => ({ ...f, scholarshipDetails: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Transport Details</label>
                <input value={form.transportDetails || ''} onChange={(e) => setForm((f) => ({ ...f, transportDetails: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Technical Skills (comma-separated)</label>
                <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className={INPUT_CLS} placeholder="SolidWorks, ANSYS, Python" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Certifications (comma-separated)</label>
                <input value={certsText} onChange={(e) => setCertsText(e.target.value)} className={INPUT_CLS} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Extracurricular Activities (comma-separated)</label>
                <input value={extraText} onChange={(e) => setExtraText(e.target.value)} className={INPUT_CLS} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Achievements Summary</label>
                <input value={form.achievementsSummary || ''} onChange={(e) => setForm((f) => ({ ...f, achievementsSummary: e.target.value }))} className={INPUT_CLS} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Faculty / Student Remarks</label>
                <textarea rows={2} value={form.remarks || ''} onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))} className={INPUT_CLS} />
              </div>
            </div>
          )}

          {formError && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{formError}</p>}

          <div className="pt-4 border-t border-[#E2E6ED] flex items-center justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>{editingIsNew ? 'Save Student' : 'Update Profile'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/** Global Printable Student Profile Drawer (opened from anywhere in the portal) */
export function StudentProfileDrawer() {
  const { db, currentUser, selectedStudentReg, setSelectedStudentReg, deleteStudent } = usePortal();
  const student = db.students.find((s) => s.registerNumber === selectedStudentReg);

  if (!student || !currentUser) return null;
  const roleMeta = ROLE_META[currentUser.role];
  const att = computeStudentAttendance(student.registerNumber, db.attendanceSessions);
  const acad = computeStudentAcademics(student.registerNumber, db.marks, db.courses);
  const marks = db.marks.filter((m) => m.registerNumber === student.registerNumber);
  const mentoring = db.mentoring.filter((m) => m.registerNumber === student.registerNumber);
  const achievements = db.achievements.filter((a) => a.registerNumber === student.registerNumber);
  const placements = db.placements.filter((p) => p.registerNumber === student.registerNumber);
  const internships = db.internships.filter((i) => i.registerNumber === student.registerNumber);
  const docs = db.documents.filter((d) => d.registerNumber === student.registerNumber);
  const advisor = db.faculty.find((f) => f.id === student.classAdvisorId)?.name || '—';
  const mentor = db.faculty.find((f) => f.id === student.mentorId)?.name || '—';

  return (
    <SlideDrawer
      open={Boolean(selectedStudentReg)}
      title={student.name}
      subtitle={`${student.registerNumber} · Year ${student.yearOfStudy} · Sec ${student.section} · ${student.regulation}`}
      onClose={() => setSelectedStudentReg(null)}
      headerActions={
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-md cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Profile
        </button>
      }
    >
      <div className="space-y-6">
        {/* Print Institutional Header */}
        <div className="hidden print-only border-b-2 border-[#0B1F3A] pb-3 mb-4">
          <p className="text-lg font-bold text-[#0B1F3A]">Agni College of Technology · Department of Mechanical Engineering</p>
          <p className="text-xs text-slate-600">Student Academic Profile · {student.registerNumber} · DEMO DATA</p>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md">
            <p className="text-[11px] text-slate-500">Attendance</p>
            <p className="text-lg font-bold tabular-nums text-[#0B1F3A] mt-0.5">{att.percentage.toFixed(1)}%</p>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md">
            <p className="text-[11px] text-slate-500">CGPA</p>
            <p className="text-lg font-bold tabular-nums text-[#0B1F3A] mt-0.5">{acad.cgpa.toFixed(2)}</p>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md">
            <p className="text-[11px] text-slate-500">Active Arrears</p>
            <p className={`text-lg font-bold tabular-nums mt-0.5 ${acad.arrears > 0 ? 'text-red-700' : 'text-emerald-700'}`}>{acad.arrears}</p>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md">
            <p className="text-[11px] text-slate-500">Classification</p>
            <p className="text-sm font-semibold text-[#0B1F3A] mt-1">{acad.learnerCategory}</p>
          </div>
        </div>

        {/* Personal & Academic Grid */}
        <section>
          <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Personal & Academic Information</h3>
          <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
            {[
              ['Admission Number', student.admissionNumber],
              ['Degree Programme', student.degreeProgramme],
              ['Date of Birth / Gender', `${student.dob} · ${student.gender}`],
              ['Blood Group', student.bloodGroup || '—'],
              ['Mobile / Email', `${student.mobile} · ${student.email}`],
              ['Parent / Guardian', `${student.parentName} (${student.parentMobile})`],
              ['Class Advisor', advisor],
              ['Faculty Mentor', mentor],
              ['Admission Category', student.admissionCategory],
              ['10th / 12th %', `${student.tenthPercent}% / ${student.twelfthPercent ? `${student.twelfthPercent}%` : 'Diploma'}`],
              ['Residence', `${student.residence}${student.transportDetails ? ` · ${student.transportDetails}` : ''}`],
              ['First Graduate / Scholarship', `${student.firstGraduate ? 'Yes' : 'No'} · ${student.scholarshipDetails || 'None'}`],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 text-xs">
            <p className="text-slate-500">Address</p>
            <p className="text-slate-800 mt-0.5">{student.address}</p>
          </div>
          {student.diplomaDetails && (
            <p className="mt-2 text-xs text-slate-700"><strong>Diploma:</strong> {student.diplomaDetails}</p>
          )}
        </section>

        {/* Skills & Achievements */}
        <section>
          <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Skills, Certifications & Activities</h3>
          <div className="mt-3 space-y-2 text-xs text-slate-700">
            <p><strong>Technical Skills:</strong> {student.technicalSkills.join(' · ') || '—'}</p>
            <p><strong>Certifications:</strong> {student.certifications.join(' · ') || '—'}</p>
            <p><strong>Extracurricular:</strong> {student.extracurricular.join(' · ') || '—'}</p>
            <p><strong>Remarks:</strong> {student.remarks || '—'}</p>
          </div>
        </section>

        {/* Academic History */}
        <section>
          <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Academic Performance History</h3>
          <table className="w-full text-xs mt-2">
            <thead>
              <tr className="text-left text-slate-500 border-b border-[#E2E6ED]">
                <th className="py-1.5 font-medium">Course</th>
                <th className="py-1.5 text-right font-medium">IAT 1/2</th>
                <th className="py-1.5 text-right font-medium">Model</th>
                <th className="py-1.5 text-right font-medium">Grade</th>
                <th className="py-1.5 text-right font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5]">
              {marks.map((m) => (
                <tr key={m.id}>
                  <td className="py-1.5 font-mono text-[#0B1F3A]">{m.courseCode}</td>
                  <td className="py-1.5 text-right tabular-nums">{m.iat1} / {m.iat2}</td>
                  <td className="py-1.5 text-right tabular-nums">{m.model}</td>
                  <td className="py-1.5 text-right font-mono font-semibold">{m.universityGrade}</td>
                  <td className={`py-1.5 text-right font-medium ${m.universityResult === 'Arrear' ? 'text-red-700' : 'text-emerald-700'}`}>
                    {m.universityResult}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Placements & Internships */}
        {(placements.length > 0 || internships.length > 0) && (
          <section>
            <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Placements & Internships</h3>
            <div className="mt-2 space-y-1.5 text-xs text-slate-700">
              {placements.map((p) => (
                <p key={p.id}>
                  <strong>{p.type}:</strong> {p.companyName} — {p.jobRole} ({p.selectionStatus}{p.packageLpa ? ` · ₹${p.packageLpa} LPA` : ''})
                </p>
              ))}
              {internships.map((i) => (
                <p key={i.id}>
                  <strong>{i.kind}:</strong> {i.companyName} ({i.domain}, {i.durationWeeks} wks · {i.status})
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Achievements & Documents */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Achievements ({achievements.length})</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {achievements.length === 0 ? <li className="text-slate-400">No entries recorded.</li> : achievements.map((a) => (
                <li key={a.id}><strong>{a.title}</strong> · {a.outcome} ({a.date})</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">Documents ({docs.length})</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {docs.length === 0 ? <li className="text-slate-400">No documents uploaded.</li> : docs.filter((d) => !d.restricted || roleMeta.canManageStudents || currentUser.role === 'PLACEMENT_COORDINATOR').map((d) => (
                <li key={d.id}>{d.type} · <span className="font-mono text-[11px] text-slate-500">{d.fileName}</span></li>
              ))}
            </ul>
          </div>
        </section>

        {/* Confidential Mentoring History (RBAC restricted) */}
        {roleMeta.canViewConfidentialMentoring && (
          <section>
            <h3 className="text-sm font-bold text-[#0B1F3A] pb-2 border-b border-[#E2E6ED]">
              Confidential Mentoring History ({mentoring.length})
            </h3>
            <div className="mt-2 space-y-2.5">
              {mentoring.length === 0 ? (
                <p className="text-xs text-slate-400">No mentoring meetings logged yet.</p>
              ) : (
                mentoring.map((m) => (
                  <div key={m.id} className="p-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md text-xs space-y-1">
                    <p className="font-semibold text-[#0B1F3A]">{m.date} · {m.meetingMonth}</p>
                    <p><strong>Academic:</strong> {m.academicDifficulties}</p>
                    <p><strong>Action:</strong> {m.followUpAction}</p>
                    <p className="text-slate-600"><strong>Remarks:</strong> {m.mentorRemarks}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {roleMeta.canDeleteRecords && (
          <div className="pt-4 border-t border-[#E2E6ED] flex justify-end no-print">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Permanently delete ${student.name}?`)) deleteStudent(student.registerNumber);
              }}
              className={BTN_DANGER}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Record
            </button>
          </div>
        )}
      </div>
    </SlideDrawer>
  );
}
