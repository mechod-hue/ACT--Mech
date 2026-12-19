import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckSquare,
  Database,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  Search,
  Settings,
  Users,
  UserCheck,
  X,
  Wrench,
} from 'lucide-react';
import { ASSETS, INSTITUTION } from '../config/assets';
import { usePortal } from '../context/PortalContext';
import { ModuleId } from '../types/portal';
import { canAccessModule, ROLE_META } from '../utils/permissions';

interface NavGroup {
  label: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'HOD Dashboard', icon: LayoutDashboard },
      { id: 'circulars', label: 'Circulars & Calendar', icon: CalendarClock },
    ],
  },
  {
    label: 'Student & Batch Masters',
    items: [
      { id: 'students', label: 'Student Master', icon: Users },
      { id: 'batches', label: 'Batches & Classes', icon: Layers },
      { id: 'faculty', label: 'Faculty Directory', icon: UserCheck },
      { id: 'bulk-import', label: 'Bulk Excel Import', icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Academics & LMS',
    items: [
      { id: 'attendance', label: 'Attendance', icon: CheckSquare },
      { id: 'academics', label: 'Academic Marks', icon: GraduationCap },
      { id: 'courses', label: 'Courses & Materials', icon: BookOpen },
      { id: 'mentoring', label: 'Student Mentoring', icon: MessageSquareHeart },
      { id: 'nba', label: 'NBA & CO-PO', icon: BarChart3 },
    ],
  },
  {
    label: 'Career & Activities',
    items: [
      { id: 'placements', label: 'Placements & Interns', icon: Briefcase },
      { id: 'projects', label: 'Projects & Research', icon: Wrench },
      { id: 'achievements', label: 'Achievements', icon: Award },
      { id: 'documents', label: 'Document Vault', icon: FolderArchive },
    ],
  },
  {
    label: 'Governance',
    items: [
      { id: 'reports', label: 'Reports & Exports', icon: FileText },
      { id: 'settings', label: 'Logs & Backup', icon: Settings },
    ],
  },
];

const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: 'Executive Dashboard',
  students: 'Student Master Database',
  batches: 'Class & Batch Management',
  faculty: 'Faculty & Access Directory',
  attendance: 'Attendance Management',
  academics: 'Academic Performance',
  mentoring: 'Student Mentoring System',
  courses: 'Courses & Learning Materials',
  nba: 'NBA Accreditation & CO-PO Attainment',
  placements: 'Placement & Internship Management',
  projects: 'Project & Research Management',
  achievements: 'Student Achievements & Activities',
  documents: 'Centralized Document Vault',
  reports: 'Institutional Report Generator',
  'bulk-import': 'Bulk Excel Import & Export',
  circulars: 'Circulars, Notices & Calendar',
  settings: 'Activity Logs, Backup & System',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    activeModule,
    setActiveModule,
    globalSearch,
    setGlobalSearch,
    logout,
    db,
    toast,
    storageMode,
    cloudLoading,
  } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!currentUser) return null;
  const roleMeta = ROLE_META[currentUser.role];

  const handleNav = (id: ModuleId) => {
    setActiveModule(id);
    setMobileOpen(false);
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim() && canAccessModule(currentUser.role, 'students')) {
      setActiveModule('students');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-slate-200">
      {/* Brand Lockup */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 rounded-full bg-white p-0.5 shrink-0 overflow-hidden">
          <img
            src={ASSETS.emblem}
            alt="ACT Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white leading-tight truncate">
            ACT Mechanical
          </p>
          <p className="text-[11px] text-[#E6CB86] truncate">
            SIS & LMS Portal
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="ml-auto lg:hidden p-1.5 text-slate-300 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
        {NAV_GROUPS.map((group) => {
          const allowed = group.items.filter((i) => canAccessModule(currentUser.role, i.id));
          if (allowed.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {allowed.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  const label =
                    item.id === 'dashboard' && currentUser.role === 'STUDENT'
                      ? 'My Dashboard'
                      : item.id === 'students' && currentUser.role === 'STUDENT'
                      ? 'My Profile'
                      : item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#16325C] text-white'
                          : 'text-slate-300 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E6CB86]' : 'text-slate-400'}`} />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Signed-in User Footer */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-md bg-white/5">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/20"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#16325C] text-[#E6CB86] flex items-center justify-center text-xs font-bold shrink-0">
              {currentUser.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{currentUser.name}</p>
            <p className="text-[11px] text-slate-300 truncate">{roleMeta.shortLabel}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[264px] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Clean, single-row, non-crowded) */}
        <header className="sticky top-0 z-30 h-15 bg-white border-b border-[#E2E6ED] px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{INSTITUTION.shortName} Mechanical</span>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-[#0B1F3A] truncate">
                  {MODULE_LABELS[activeModule]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {currentUser.role !== 'STUDENT' && (
              <form onSubmit={handleGlobalSearchSubmit} className="hidden md:flex items-center relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search reg. no. or name..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F6F9] border border-[#E2E6ED] rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0B1F3A]"
                />
              </form>
            )}
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
              <Database className="w-3.5 h-3.5 text-[#8C6A1D]" />
              <span className="font-medium text-[#8C6A1D]">{db.meta.datasetLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{cloudLoading ? 'Syncing...' : storageMode === 'firebase' ? 'Cloud Firestore' : 'Local Preview'}</span>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="px-6 py-3 border-t border-[#E2E6ED] bg-white text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>{INSTITUTION.name} · {INSTITUTION.department} · Chennai</span>
          <span>
            Dataset: {db.meta.datasetLabel} · {storageMode === 'firebase' ? 'Synced with Cloud Firestore' : 'Stored locally in browser'}
          </span>
        </footer>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 no-print">
          <div
            className={`px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium border ${
              toast.type === 'error'
                ? 'bg-red-700 text-white border-red-800'
                : toast.type === 'info'
                ? 'bg-[#0B1F3A] text-white border-[#16325C]'
                : 'bg-emerald-700 text-white border-emerald-800'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
