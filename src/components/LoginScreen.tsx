import React, { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import { ASSETS, INSTITUTION } from '../config/assets';
import { usePortal } from '../context/PortalContext';
import { ROLE_META } from '../utils/permissions';
import { UserRole } from '../types/portal';
import { BTN_PRIMARY, INPUT_CLS } from './shared/UIComponents';

const DEMO_ROLES: { role: UserRole; hint: string }[] = [
  { role: 'HOD', hint: 'hod.mech' },
  { role: 'DEPT_ADMIN', hint: 'admin.mech' },
  { role: 'FACULTY', hint: 'vignesh.m' },
  { role: 'CLASS_ADVISOR', hint: 'kavitha.s' },
  { role: 'PLACEMENT_COORDINATOR', hint: 'placement.mech' },
  { role: 'STUDENT', hint: '410122114001' },
];

export function LoginScreen() {
  const { loginWithCredentials, loginAsDemoRole } = usePortal();
  const [identifier, setIdentifier] = useState('hod.mech');
  const [password, setPassword] = useState('act2026');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithCredentials(identifier, password);
    if (!res.ok) setError(res.error || 'Authentication failed.');
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] grid lg:grid-cols-12 items-stretch">
      {/* Left Institutional Visual Panel */}
      <div className="relative lg:col-span-7 bg-[#0B1F3A] text-white flex flex-col justify-between overflow-hidden min-h-[320px] lg:min-h-screen">
        <img
          src={ASSETS.campusLab}
          alt="Agni College of Technology Mechanical Engineering Laboratory"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-top opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071426] via-[#0B1F3A]/80 to-[#0B1F3A]/75" />

        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-white p-1 shrink-0 shadow-md overflow-hidden">
            <img
              src={ASSETS.emblem}
              alt="ACT Mechanical Engineering Emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-[#E6CB86]">
              {INSTITUTION.name}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">{INSTITUTION.location}</p>
          </div>
        </div>

        <div className="relative z-10 p-8 lg:p-12 max-w-2xl">
          <p className="text-xs font-medium tracking-wider text-[#E6CB86]">
            {INSTITUTION.department}
          </p>
          <h1 className="mt-3 text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-balance">
            ACT – Mechanical Engineering Student Information & LMS Portal
          </h1>
          <p className="mt-4 text-sm lg:text-base text-slate-200 leading-relaxed max-w-xl">
            {INSTITUTION.tagline}
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-3 gap-6 max-w-lg">
            <div>
              <p className="text-2xl font-bold tabular-nums text-white">6</p>
              <p className="text-xs text-slate-300 mt-0.5">Role-based portals</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-white">16</p>
              <p className="text-xs text-slate-300 mt-0.5">Integrated modules</p>
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-white">NBA</p>
              <p className="text-xs text-slate-300 mt-0.5">CO-PO attainment</p>
            </div>
          </div>
          <p className="mt-6 text-xs text-slate-400">{INSTITUTION.affiliation}</p>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="pb-6 border-b border-[#E2E6ED]">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
              Portal Sign In
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in with your ACT Mechanical Engineering account credentials.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-id" className="block text-xs font-medium text-slate-700 mb-1.5">
                Username, Email, or Register Number
              </label>
              <input
                id="login-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. hod.mech or 410122114001"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="login-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="login-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={INPUT_CLS}
              />
            </div>

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {error}
              </div>
            )}

            <button type="submit" className={`${BTN_PRIMARY} w-full py-2.5`}>
              <Lock className="w-4 h-4" />
              Sign In to Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Clearly Labeled Demo Access */}
          <div className="mt-8 pt-6 border-t border-[#E2E6ED]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-slate-700">
                Quick Role Access · DEMO DATA
              </p>
              <span className="text-[11px] font-mono text-slate-500">pass: act2026</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ROLES.map(({ role, hint }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => loginAsDemoRole(role)}
                  className="text-left px-3 py-2.5 rounded-md border border-[#E2E6ED] bg-[#F8FAFC] hover:border-[#0B1F3A] hover:bg-white transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#0B1F3A] truncate">
                    {ROLE_META[role].shortLabel}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{hint}</p>
                </button>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
              Records shown after sign-in are clearly labelled demonstration entries stored in local browser storage. Never mix demo entries with live institutional records.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
