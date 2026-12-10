import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert, Lock, Mail, UserCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { ROLE_LABELS } from '../lib/rbac';
import { isSupabaseFrontendConfigured } from '../lib/supabase';
import { ConfigWarningBanner } from '../components/ui/Feedback';

const ROLES: UserRole[] = [
  'super_admin',
  'emergency_coordinator',
  'supplier',
  'logistics_operator',
  'relief_volunteer',
];

export const LoginPage: React.FC = () => {
  const { user, signInWithSupabase, signUpWithSupabase, signInDemoRole, configStatus } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('emergency_coordinator');
  const [demoRole, setDemoRole] = useState<UserRole>('emergency_coordinator');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSupabaseAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithSupabase(email, password);
      } else {
        await signUpWithSupabase(email, password, fullName, role);
        setInfo('Account created. If email confirmation is enabled, check your inbox before signing in.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInDemoRole(demoRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left Command Info Panel */}
        <div className="glass-panel p-6 md:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">RescueGrid AI</h1>
                <p className="text-xs text-cyan-300">
                  Multi-Agent Emergency Response &amp; Supply Chain Platform
                </p>
              </div>
            </div>

            <div className="mt-8 space-y-4 text-xs text-slate-300 leading-relaxed">
              <p>
                Coordinated disaster relief platform combining 8 specialised Gemini AI agents,
                deterministic resource optimisation, route risk intelligence, and mandatory
                human-in-the-loop dispatch approval.
              </p>
              <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4 space-y-2">
                <p className="font-semibold text-slate-200">Role-Based Access Control (RLS Enforced)</p>
                <ul className="space-y-1 text-slate-400">
                  <li>• Super Administrator — Full system &amp; role governance</li>
                  <li>• Emergency Coordinator — Orchestration, optimisation &amp; dispatch approval</li>
                  <li>• Supplier — Warehouse inventory &amp; fulfilment responses</li>
                  <li>• Logistics Operator — Fleet tracking &amp; delivery updates</li>
                  <li>• Relief Volunteer — Field emergency intake &amp; status tracking</li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-6 text-[11px] text-slate-500">
            Safety invariant: AI recommendations are strictly advisory. No dispatch executes without
            authorised human confirmation.
          </p>
        </div>

        {/* Right Auth Panel */}
        <div className="command-card p-6 md:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Operator Sign In</h2>
              <div className="flex rounded-lg border border-slate-800 bg-navy-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`rounded-md px-3 py-1 font-medium ${
                    mode === 'login' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={`rounded-md px-3 py-1 font-medium ${
                    mode === 'signup' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {!isSupabaseFrontendConfigured && (
              <div className="mt-4">
                <ConfigWarningBanner
                  title="Supabase Not Configured"
                  message="VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing. Use Demo Role Sign-In below for local hackathon evaluation."
                />
              </div>
            )}

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                {info}
              </div>
            )}

            <form onSubmit={handleSupabaseAuth} className="mt-5 space-y-3.5">
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Ananya Rao"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="input-field"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coordinator@rescuegrid.org"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !isSupabaseFrontendConfigured}
                className="btn-primary w-full"
              >
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In with Supabase'
                  : 'Create Supabase Account'}
              </button>
            </form>
          </div>

          {/* Demo / Hackathon Evaluation Access (when backend is in demo fallback mode) */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-cyan-400" />
                Demo Mode Quick Access
              </span>
              <span className="text-[10px] text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded px-1.5 py-0.5">
                {configStatus?.mode === 'live' ? 'Disabled in Live Mode' : 'Available'}
              </span>
            </div>
            <div className="flex gap-2">
              <select
                value={demoRole}
                onChange={(e) => setDemoRole(e.target.value as UserRole)}
                className="input-field text-xs"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoLogin}
                className="btn-secondary shrink-0 text-xs"
              >
                Enter Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
