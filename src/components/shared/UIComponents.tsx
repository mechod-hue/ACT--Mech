import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getAttendanceBand } from '../../utils/analytics';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-[#E2E6ED]">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A] text-balance">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  accent = 'default',
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'default' | 'green' | 'amber' | 'red' | 'gold';
  onClick?: () => void;
}) {
  const valueColors = {
    default: 'text-[#0B1F3A]',
    green: 'text-emerald-700',
    amber: 'text-amber-700',
    red: 'text-red-700',
    gold: 'text-[#8C6A1D]',
  };
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full bg-white border border-[#E2E6ED] rounded-lg p-5 transition-colors ${
        onClick ? 'hover:border-[#0B1F3A]/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B1F3A]' : ''
      }`}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${valueColors[accent]}`}>{value}</p>
      {sublabel && <p className="mt-1.5 text-xs text-slate-500">{sublabel}</p>}
    </Wrapper>
  );
}

export function AttendanceText({ percentage }: { percentage: number }) {
  const info = getAttendanceBand(percentage);
  return (
    <span className={`font-mono text-xs font-semibold tabular-nums ${info.textClass}`}>
      {percentage.toFixed(1)}% · {info.band === 'green' ? 'Good' : info.band === 'yellow' ? 'Watch' : 'Shortage'}
    </span>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-3xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071426]/60 backdrop-blur-[2px] no-print">
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} max-h-[90vh] bg-white rounded-xl border border-[#E2E6ED] shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E6ED] bg-[#F8FAFC]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#0B1F3A]">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function SlideDrawer({
  open,
  title,
  subtitle,
  onClose,
  headerActions,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#071426]/50 backdrop-blur-[1px] print-full">
      <div className="w-full max-w-3xl h-full bg-white border-l border-[#E2E6ED] shadow-2xl flex flex-col print-full">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E2E6ED] bg-[#0B1F3A] text-white no-print">
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-300 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-md text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-6 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-[#E2E6ED] text-xs text-slate-600">
      <span className="tabular-nums">
        Showing <strong className="text-slate-900">{start}–{end}</strong> of{' '}
        <strong className="text-slate-900">{totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E6ED] bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <span className="px-2 tabular-nums font-medium text-slate-700">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E6ED] bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center bg-white border border-dashed border-slate-300 rounded-lg">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10';

export const SELECT_CLS =
  'px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-md text-slate-800 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] rounded-md hover:bg-[#16325C] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-[#D4DAE3] rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer';
