import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { CircularNotice } from '../types/portal';
import { ROLE_META } from '../utils/permissions';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLS, Modal, PageHeader, SELECT_CLS } from './shared/UIComponents';

export function CircularsCalendarModule() {
  const { db, currentUser, addCircular, deleteCircular } = usePortal();
  const roleMeta = ROLE_META[currentUser!.role];
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CircularNotice['type']>('Circular');
  const [priority, setPriority] = useState<CircularNotice['priority']>('Normal');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [content, setContent] = useState('');

  const notices = db.circulars.filter(
    (c) => c.audience === 'ALL' || c.audience.includes(currentUser!.role)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addCircular({
      id: `CIR-${Date.now()}`,
      title: title.trim(),
      type,
      date,
      audience: 'ALL',
      priority,
      content: content.trim(),
      issuedBy: currentUser?.name || 'Department Office',
      createdAt: new Date().toISOString(),
    });
    setModalOpen(false);
    setTitle('');
    setContent('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Circulars, Announcements & Academic Calendar"
        subtitle="Departmental notices, examination schedules, parent review reminders, and faculty communication."
        actions={
          roleMeta.canManageCirculars ? (
            <button type="button" onClick={() => setModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Publish Notice
            </button>
          ) : undefined
        }
      />

      <div className="space-y-3">
        {notices.map((n) => (
          <div key={n.id} className="bg-white border border-[#E2E6ED] rounded-lg p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={`text-xs font-semibold ${n.priority === 'Urgent' ? 'text-red-700' : n.priority === 'Important' ? 'text-[#8C6A1D]' : 'text-slate-500'}`}>
                  {n.type} · {n.priority} · {n.date}
                </p>
                <h2 className="text-base font-bold text-[#0B1F3A] mt-1">{n.title}</h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{n.content}</p>
                <p className="text-xs text-slate-400 mt-3">Issued by {n.issuedBy}</p>
              </div>
              {roleMeta.canManageCirculars && (
                <button
                  type="button"
                  onClick={() => deleteCircular(n.id)}
                  aria-label="Delete circular"
                  className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} title="Publish Circular / Notice" onClose={() => setModalOpen(false)} maxWidth="max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as CircularNotice['type'])} className={`${SELECT_CLS} w-full`}>
                <option>Circular</option>
                <option>Announcement</option>
                <option>Academic Calendar</option>
                <option>Faculty Comm</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as CircularNotice['priority'])} className={`${SELECT_CLS} w-full`}>
                <option>Normal</option>
                <option>Important</option>
                <option>Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
            <textarea required rows={4} value={content} onChange={(e) => setContent(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>Cancel</button>
            <button type="submit" className={BTN_PRIMARY}>Publish</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
