import React, { useState } from 'react';
import { Edit3, KeyRound, Plus, Trash2 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { FacultyMember, UserRole } from '../types/portal';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

const ROLES: UserRole[] = ['HOD', 'DEPT_ADMIN', 'FACULTY', 'CLASS_ADVISOR', 'PLACEMENT_COORDINATOR', 'STUDENT'];

export function FacultyModule() {
  const { db, currentUser, upsertFaculty, deleteFaculty, upsertUserAccount } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [tab, setTab] = useState<'faculty' | 'accounts'>('faculty');
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<FacultyMember>({
    id: '',
    employeeCode: '',
    name: '',
    designation: 'Assistant Professor',
    qualification: 'M.E.',
    specialization: '',
    email: '',
    mobile: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    experienceYears: 5,
    assignedCourses: [],
    advisorFor: '',
    mentorCount: 0,
    role: 'FACULTY',
    status: 'Active',
    createdAt: '',
    updatedAt: '',
  });
  const [coursesText, setCoursesText] = useState('');

  const [acctModal, setAcctModal] = useState(false);
  const [acctUsername, setAcctUsername] = useState('');
  const [acctName, setAcctName] = useState('');
  const [acctEmail, setAcctEmail] = useState('');
  const [acctRole, setAcctRole] = useState<UserRole>('FACULTY');
  const [acctPass, setAcctPass] = useState('act2026');

  const openNew = () => {
    setForm({
      id: `FAC-${String(db.faculty.length + 1).padStart(3, '0')}`,
      employeeCode: `ACTME0${db.faculty.length + 1}`,
      name: '',
      designation: 'Assistant Professor',
      qualification: 'M.E.',
      specialization: '',
      email: '',
      mobile: '',
      joiningDate: new Date().toISOString().slice(0, 10),
      experienceYears: 4,
      assignedCourses: [],
      advisorFor: '',
      mentorCount: 0,
      role: 'FACULTY',
      status: 'Active',
      createdAt: '',
      updatedAt: '',
    });
    setCoursesText('');
    setIsNew(true);
    setModalOpen(true);
  };

  const openEdit = (f: FacultyMember) => {
    setForm({ ...f });
    setCoursesText(f.assignedCourses.join(', '));
    setIsNew(false);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    upsertFaculty(
      { ...form, assignedCourses: coursesText.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean) },
      isNew
    );
    setModalOpen(false);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    upsertUserAccount({
      id: `USR-${Date.now()}`,
      username: acctUsername.trim(),
      email: acctEmail.trim(),
      name: acctName.trim(),
      role: acctRole,
      designation: ROLE_META[acctRole].label,
      passwordHash: acctPass,
      active: true,
    });
    setAcctModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Faculty Directory & RBAC Accounts"
        subtitle="Mechanical Engineering faculty profiles, subject assignments, mentoring load, and role-based login accounts."
        actions={
          roleMeta.canManageFaculty ? (
            <>
              <button type="button" onClick={() => setAcctModal(true)} className={BTN_SECONDARY}>
                <KeyRound className="w-4 h-4" />
                Provision Login
              </button>
              <button type="button" onClick={openNew} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" />
                Add Faculty
              </button>
            </>
          ) : undefined
        }
      />

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('faculty')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'faculty' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Faculty Members ({db.faculty.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('accounts')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'accounts' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          User Login Accounts ({db.users.length})
        </button>
      </div>

      {tab === 'faculty' ? (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Faculty</th>
                  <th className="py-3 px-3 font-medium">Designation & Qual.</th>
                  <th className="py-3 px-3 font-medium">Specialization</th>
                  <th className="py-3 px-3 font-medium">Courses</th>
                  <th className="py-3 px-3 font-medium">Advisor / Role</th>
                  <th className="py-3 px-3 text-right font-medium">Exp.</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {db.faculty.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {f.avatarUrl ? (
                          <img src={f.avatarUrl} alt={f.name} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E2E6ED]" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#0B1F3A] text-[#E6CB86] flex items-center justify-center text-xs font-bold shrink-0">
                            {f.name.replace(/^(Dr\.|Prof\.|Mr\.|Ms\.)\s*/i, '').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900 text-xs">{f.name}</p>
                          <p className="text-[11px] font-mono text-slate-500">{f.employeeCode} · {f.mobile}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="text-slate-800">{f.designation}</p>
                      <p className="text-[11px] text-slate-500">{f.qualification}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 max-w-[200px]">{f.specialization}</td>
                    <td className="py-3 px-3 text-xs font-mono text-[#0B1F3A]">
                      {f.assignedCourses.length > 0 ? f.assignedCourses.join(', ') : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      <p>{f.advisorFor || '—'}</p>
                      <p className="text-[11px] text-slate-500">{ROLE_META[f.role].shortLabel}</p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums">{f.experienceYears} yrs</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {roleMeta.canManageFaculty && (
                        <div className="inline-flex gap-1">
                          <button type="button" onClick={() => openEdit(f)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" aria-label={`Edit ${f.name}`}>
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {f.role !== 'HOD' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Remove faculty ${f.name}?`)) deleteFaculty(f.id);
                              }}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                              aria-label={`Delete ${f.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E6ED] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E6ED] text-left text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium">Username</th>
                  <th className="py-3 px-4 font-medium">Name & Designation</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Assigned Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {db.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A]">{u.username}</td>
                    <td className="py-2.5 px-4 text-xs">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">{u.designation}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-2.5 px-4 text-xs font-medium text-[#0B1F3A]">{ROLE_META[u.role].label}</td>
                    <td className="py-2.5 px-4 text-xs text-emerald-700 font-medium">{u.active ? 'Active' : 'Disabled'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Faculty Edit Modal */}
      <Modal open={modalOpen} title={isNew ? 'Add Faculty Member' : `Edit ${form.name}`} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Employee Code *</label>
            <input required value={form.employeeCode} onChange={(e) => setForm((f) => ({ ...f, employeeCode: e.target.value }))} className={`${INPUT_CLS} font-mono`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
            <input value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Qualification</label>
            <input value={form.qualification} onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mobile</label>
            <input value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))} className={`${INPUT_CLS} font-mono`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">System Role</label>
            <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))} className={`${SELECT_CLS} w-full`}>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Experience (Years)</label>
            <input type="number" min="0" value={form.experienceYears} onChange={(e) => setForm((f) => ({ ...f, experienceYears: Number(e.target.value) }))} className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
            <input value={form.specialization} onChange={(e) => setForm((f) => ({ ...f, specialization: e.target.value }))} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Courses (comma-separated)</label>
            <input value={coursesText} onChange={(e) => setCoursesText(e.target.value)} className={INPUT_CLS} placeholder="ME3391, ME3591" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Advisor For</label>
            <input value={form.advisorFor || ''} onChange={(e) => setForm((f) => ({ ...f, advisorFor: e.target.value }))} className={INPUT_CLS} placeholder="III Year - A" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#E2E6ED]">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Save Faculty</button>
          </div>
        </form>
      </Modal>

      {/* Provision Login Modal */}
      <Modal open={acctModal} title="Provision RBAC Login Account" onClose={() => setAcctModal(false)} maxWidth="max-w-md">
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Username / Register No.</label>
            <input required value={acctUsername} onChange={(e) => setAcctUsername(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input required value={acctName} onChange={(e) => setAcctName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input required type="email" value={acctEmail} onChange={(e) => setAcctEmail(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
            <select value={acctRole} onChange={(e) => setAcctRole(e.target.value as UserRole)} className={`${SELECT_CLS} w-full`}>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Temporary Password</label>
            <input required value={acctPass} onChange={(e) => setAcctPass(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAcctModal(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Create Account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
