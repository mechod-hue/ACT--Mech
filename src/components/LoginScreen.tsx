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
  const { loginWithGoogle, loginWithCredentials, loginAsDemoRole } = usePortal();
  const [identifier, setIdentifier] = useState('hod.mech');
  const [password, setPassword] = useState('act2026');
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    if (!res.ok) setError(res.error || 'Google sign-in failed.');
    setGoogleLoading(false);
  };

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
              <p className="text-2xl font-bold tabular-nums text-white">Cloud</p>
              <p className="text-xs text-slate-300 mt-0.5">Firestore & Auth</p>
            </div>
          </div>
          <p className="mt-6 text-xs text-slate-400">{INSTITUTION.affiliation}</p>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="pb-5 border-b border-[#E2E6ED]">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
              Portal Sign In
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in with Google to connect to live Cloud Firestore storage.
            </p>
          </div>

          {/* Primary Firebase Google Auth */}
          <div className="mt-6">
            <button
              type="button"
              disabled={googleLoading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] bg-white border-2 border-[#0B1F3A] rounded-md hover:bg-[#F4F6F9] transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              {googleLoading ? 'Connecting to Google...' : 'Sign in with Google'}
            </button>
            <p className="mt-2 text-[11px] text-slate-500 text-center">
              HOD account: <span className="font-mono">mechod@act.edu.in</span>
            </p>
          </div>

          {error && (
            <div className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          {/* Divider */}
          <div className="my-6 flex items-center gap-3 text-[11px] text-slate-400">
            <div className="h-px flex-1 bg-[#E2E6ED]" />
            <span>Or offline local preview</span>
            <div className="h-px flex-1 bg-[#E2E6ED]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="login-id" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Demo Username
                </label>
                <input
                  id="login-id"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={`${INPUT_CLS} text-xs py-1.5`}
                />
              </div>
              <div>
                <label htmlFor="login-pw" className="block text-[11px] font-medium text-slate-600 mb-1">
                  Password
                </label>
                <input
                  id="login-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${INPUT_CLS} text-xs py-1.5`}
                />
              </div>
            </div>
            <button type="submit" className={`${BTN_PRIMARY} w-full py-2 text-xs`}>
              <Lock className="w-3.5 h-3.5" />
              Open Local Demo Preview
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Clearly Labeled Demo Role Switcher */}
          <div className="mt-5 pt-4 border-t border-[#E2E6ED]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="text-[11px] font-semibold text-slate-700">
                Quick Role Preview · DEMO DATA
              </p>
              <span className="text-[11px] font-mono text-slate-400">localStorage</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ROLES.map(({ role, hint }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => loginAsDemoRole(role)}
                  className="text-left px-2.5 py-2 rounded-md border border-[#E2E6ED] bg-[#F8FAFC] hover:border-[#0B1F3A] hover:bg-white transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#0B1F3A] truncate">
                    {ROLE_META[role].shortLabel}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 truncate">{hint}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
