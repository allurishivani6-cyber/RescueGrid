import React, { useEffect, useState } from 'react';
import { Shield, CheckCircle2, AlertTriangle, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, hasPermission } from '../lib/rbac';
import { apiRequest } from '../lib/api';

interface AuditLog {
  id: string;
  actor_email?: string;
  actor_role?: string;
  action: string;
  entity_type: string;
  details: Record<string, unknown>;
  is_simulated: boolean;
  created_at: string;
}

export const SettingsPage: React.FC = () => {
  const { user, configStatus, isDemoAuth, refreshConfigStatus } = useAuth();
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditError, setAuditError] = useState<string | null>(null);

  useEffect(() => {
    refreshConfigStatus();
    if (hasPermission(user?.role, 'approve_dispatch')) {
      apiRequest<AuditLog[]>('/auth/audit-logs')
        .then(setAuditLogs)
        .catch((err) => setAuditError(err instanceof Error ? err.message : 'Unable to load audit logs'));
    }
  }, [user?.role]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">System Settings &amp; Security Governance</h1>
        <p className="text-xs text-slate-400">
          Operator identity, external integration diagnostics, and immutable approval audit logs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="command-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400" /> Operator Identity &amp; Role
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Name</span>
              <span className="text-white font-medium">{user?.full_name}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Email</span>
              <span className="text-white">{user?.email}</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Assigned Role</span>
              <span className="text-cyan-300 font-semibold">
                {user ? ROLE_LABELS[user.role] : 'Unknown'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Auth Session Mode</span>
              <span className={isDemoAuth ? 'text-amber-300' : 'text-emerald-300'}>
                {isDemoAuth ? 'Demo Evaluation Session' : 'Supabase JWT Verified'}
              </span>
            </div>
          </div>
        </div>

        <div className="command-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Integration &amp; Credential Status</h2>
          <div className="space-y-2 text-xs">
            {[
              {
                label: 'Supabase PostgreSQL & Auth',
                ok: Boolean(configStatus?.supabaseConfigured),
                note: 'Set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY',
              },
              {
                label: 'Google Gemini API (Backend Only)',
                ok: Boolean(configStatus?.geminiConfigured),
                note: 'Set GEMINI_API_KEY in backend/.env',
              },
              {
                label: 'Open-Meteo Weather Service',
                ok: Boolean(configStatus?.openMeteoEnabled),
                note: 'Active without mandatory API key',
              },
              {
                label: 'Google Maps Platform Routing',
                ok: Boolean(configStatus?.googleMapsConfigured),
                note: 'Optional; falls back to OSRM / Haversine when unconfigured',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-800 bg-navy-950/60 p-2.5"
              >
                <div>
                  <p className="font-medium text-slate-200">{item.label}</p>
                  <p className="text-[11px] text-slate-500">{item.note}</p>
                </div>
                {item.ok ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Configured
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-medium shrink-0">
                    <AlertTriangle className="h-3.5 w-3.5" /> Fallback
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="command-card p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <FileText className="h-4 w-4 text-cyan-400" /> Audit Log Trail
        </h2>
        {auditError ? (
          <p className="text-xs text-slate-400">{auditError}</p>
        ) : auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">
            Audit logs are visible to Super Administrators and Emergency Coordinators once actions occur.
          </p>
        ) : (
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2">Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 text-slate-200">{log.actor_email || 'system'}</td>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{log.action}</td>
                    <td className="py-2 pr-3 text-slate-300">{log.entity_type}</td>
                    <td className="py-2">
                      {log.is_simulated ? (
                        <span className="text-amber-300">Simulated</span>
                      ) : (
                        <span className="text-emerald-300">Live</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
