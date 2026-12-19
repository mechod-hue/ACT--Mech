import React, { useState } from 'react';
import { FilePlus2, FileText, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { CourseMaterial, CourseSubject } from '../types/portal';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

export function CoursesModule() {
  const { db, currentUser, upsertCourse, addCourseMaterial, showToast } = usePortal();
  const canEdit = ['HOD', 'DEPT_ADMIN', 'FACULTY', 'CLASS_ADVISOR'].includes(currentUser!.role);
  const [selectedCode, setSelectedCode] = useState(db.courses[0]?.code || 'ME3591');

  const [matModal, setMatModal] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matType, setMatType] = useState<CourseMaterial['type']>('Lecture Notes (PDF)');
  const [matUnit, setMatUnit] = useState('Unit I');
  const [matFileName, setMatFileName] = useState('');

  const [courseModal, setCourseModal] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cCat, setCCat] = useState<CourseSubject['category']>('PCC');
  const [cCredits, setCCredits] = useState(3);
  const [cSem, setCSem] = useState(6);
  const [cFaculty, setCFaculty] = useState(db.faculty[0]?.id || 'FAC-001');
  const [cSyllabus, setCSyllabus] = useState('');

  const activeCourse = db.courses.find((c) => c.code === selectedCode) || db.courses[0];
  const faculty = db.faculty.find((f) => f.id === activeCourse?.facultyId);

  const handleAddMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse) return;
    addCourseMaterial(activeCourse.code, {
      id: `MAT-${Date.now()}`,
      title: matTitle.trim(),
      type: matType,
      unit: matUnit.trim() || 'All Units',
      fileName: matFileName.trim() || `${activeCourse.code}_material.pdf`,
      uploadedBy: currentUser?.name || 'Faculty',
      uploadedAt: new Date().toISOString().slice(0, 10),
      urlOrRef: `ACT-LMS://${activeCourse.code}/${Date.now()}`,
    });
    setMatModal(false);
    setMatTitle('');
    setMatFileName('');
  };

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    upsertCourse(
      {
        code: cCode.trim().toUpperCase(),
        title: cTitle.trim(),
        category: cCat,
        credits: cCredits,
        semester: cSem,
        regulation: 'R2021',
        facultyId: cFaculty,
        sections: ['A', 'B'],
        courseOutcomes: [
          { code: 'CO1', description: 'Explain core engineering fundamentals of the course.', bloomLevel: 'Understand' },
          { code: 'CO2', description: 'Apply analytical models to solve mechanical problems.', bloomLevel: 'Apply' },
          { code: 'CO3', description: 'Analyze system performance under operating constraints.', bloomLevel: 'Analyze' },
        ],
        posMapped: ['PO1', 'PO2', 'PO3'],
        psosMapped: ['PSO1'],
        syllabusSummary: cSyllabus || 'Five-unit syllabus per Anna University curriculum.',
        materials: [],
      },
      true
    );
    setSelectedCode(cCode.trim().toUpperCase());
    setCourseModal(false);
    setCCode('');
    setCTitle('');
    setCSyllabus('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Courses & Learning Materials"
        subtitle="Syllabi, CO/PO/PSO definitions, lecture notes, PPT decks, assignments, question banks, and recorded sessions."
        actions={
          canEdit ? (
            <button type="button" onClick={() => setCourseModal(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Add Course
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Course List Sidebar */}
        <div className="lg:col-span-4 bg-white border border-[#E2E6ED] rounded-lg overflow-hidden divide-y divide-[#EEF1F5]">
          {db.courses.map((c) => {
            const active = c.code === activeCourse?.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCode(c.code)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  active ? 'bg-[#0B1F3A] text-white' : 'hover:bg-[#F8FAFC] text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono text-xs font-bold ${active ? 'text-[#E6CB86]' : 'text-[#0B1F3A]'}`}>
                    {c.code}
                  </span>
                  <span className={`text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    Sem {c.semester} · {c.credits} cr · {c.category}
                  </span>
                </div>
                <p className="text-sm font-medium mt-0.5 truncate">{c.title}</p>
                <p className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {c.materials.length} material(s) · {c.regulation}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected Course Details */}
        {activeCourse && (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-[#E2E6ED] rounded-lg p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E2E6ED]">
                <div>
                  <p className="font-mono text-xs font-bold text-[#8C6A1D]">
                    {activeCourse.code} · {activeCourse.category} · {activeCourse.regulation}
                  </p>
                  <h2 className="text-xl font-bold text-[#0B1F3A] mt-1">{activeCourse.title}</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Faculty: <strong>{faculty?.name || 'TBA'}</strong> · Semester {activeCourse.semester} · {activeCourse.credits} Credits · Sections {activeCourse.sections.join(', ')}
                  </p>
                </div>
                {canEdit && (
                  <button type="button" onClick={() => setMatModal(true)} className={BTN_PRIMARY}>
                    <FilePlus2 className="w-4 h-4" />
                    Upload Material
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-700">
                <p><strong>Syllabus Overview:</strong> {activeCourse.syllabusSummary}</p>
                <p>
                  <strong>Mapped POs:</strong> {activeCourse.posMapped.join(', ')} ·{' '}
                  <strong>PSOs:</strong> {activeCourse.psosMapped.join(', ')}
                </p>
              </div>

              <div className="mt-5">
                <h3 className="text-sm font-bold text-[#0B1F3A] mb-2">Course Outcomes (COs)</h3>
                <div className="divide-y divide-[#EEF1F5] border border-[#E2E6ED] rounded-md">
                  {activeCourse.courseOutcomes.map((co) => (
                    <div key={co.code} className="px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#0B1F3A] mr-2">{co.code}</span>
                        <span className="text-slate-700">{co.description}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">{co.bloomLevel}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2E6ED] rounded-lg p-6">
              <h3 className="text-base font-bold text-[#0B1F3A] mb-3">
                LMS Materials Repository ({activeCourse.materials.length})
              </h3>
              {activeCourse.materials.length === 0 ? (
                <p className="text-xs text-slate-500">No learning materials uploaded yet for this course.</p>
              ) : (
                <div className="divide-y divide-[#EEF1F5]">
                  {activeCourse.materials.map((mat) => (
                    <div key={mat.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{mat.title}</p>
                          <p className="text-xs text-slate-500">
                            {mat.type} · {mat.unit} · {mat.fileName} · {mat.uploadedBy} ({mat.uploadedAt})
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => showToast(`Opened reference ${mat.fileName} (local demo repository)`, 'info')}
                        className="px-3 py-1.5 text-xs font-medium text-[#0B1F3A] border border-[#D4DAE3] rounded hover:bg-slate-50 cursor-pointer shrink-0"
                      >
                        Access File
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <Modal open={matModal} title={`Upload Material · ${activeCourse?.code}`} onClose={() => setMatModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleAddMaterial} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Material Title *</label>
            <input required value={matTitle} onChange={(e) => setMatTitle(e.target.value)} className={INPUT_CLS} placeholder="e.g. Unit 3 Heat Exchangers Lecture Deck" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Resource Type</label>
              <select value={matType} onChange={(e) => setMatType(e.target.value as CourseMaterial['type'])} className={`${SELECT_CLS} w-full`}>
                <option>Syllabus</option>
                <option>Lecture Notes (PDF)</option>
                <option>PPT Deck</option>
                <option>Assignment</option>
                <option>Question Bank</option>
                <option>Recorded Lecture</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
              <input value={matUnit} onChange={(e) => setMatUnit(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Select File (stores metadata locally)</label>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setMatFileName(file.name);
              }}
              className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-[#D4DAE3] file:bg-slate-50 file:text-xs file:font-medium cursor-pointer"
            />
            <input value={matFileName} onChange={(e) => setMatFileName(e.target.value)} placeholder="Or enter filename / link reference" className={`${INPUT_CLS} mt-2`} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMatModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Add Material</button>
          </div>
        </form>
      </Modal>

      <Modal open={courseModal} title="Add New Course" onClose={() => setCourseModal(false)} maxWidth="max-w-lg">
        <form onSubmit={handleCreateCourse} className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Course Code *</label>
            <input required value={cCode} onChange={(e) => setCCode(e.target.value)} className={`${INPUT_CLS} font-mono`} placeholder="ME3692" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <select value={cCat} onChange={(e) => setCCat(e.target.value as CourseSubject['category'])} className={`${SELECT_CLS} w-full`}>
              {['PCC', 'PEC', 'ESC', 'BSC', 'HSMC', 'OEC', 'EEC'].map((k) => <option key={k}>{k}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Course Title *</label>
            <input required value={cTitle} onChange={(e) => setCTitle(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Credits</label>
            <input type="number" min="1" max="6" value={cCredits} onChange={(e) => setCCredits(Number(e.target.value))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
            <input type="number" min="1" max="8" value={cSem} onChange={(e) => setCSem(Number(e.target.value))} className={INPUT_CLS} />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Faculty Handling</label>
            <select value={cFaculty} onChange={(e) => setCFaculty(e.target.value)} className={`${SELECT_CLS} w-full`}>
              {db.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Syllabus Summary</label>
            <textarea rows={2} value={cSyllabus} onChange={(e) => setCSyllabus(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCourseModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Course</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
