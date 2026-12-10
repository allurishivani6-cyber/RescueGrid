import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  // Priorities / Severities
  critical: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  medium: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  low: 'bg-slate-500/15 text-slate-300 border-slate-500/40',

  // General / Active / Available
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  available: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  approved: 'bg-teal-500/15 text-teal-300 border-teal-500/40',
  clear: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',

  // In Progress / Running / Transit
  running: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  in_transit: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  dispatched: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  analysing: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  assigned: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
  preparing: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
  loading: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
  monitoring: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',

  // Attention / Waiting / Delayed
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  proposed: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
  awaiting_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  waiting_for_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  needs_attention: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  partially_fulfilled: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  delayed: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  limited: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  flooded: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  congested: 'bg-amber-500/15 text-amber-300 border-amber-500/40',

  // Failed / Cancelled / Blocked
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  cancelled: 'bg-slate-600/20 text-slate-400 border-slate-600/40',
  blocked: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  damaged: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  unavailable: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  maintenance: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  idle: 'bg-slate-600/20 text-slate-300 border-slate-600/40',
  contained: 'bg-teal-500/15 text-teal-300 border-teal-500/40',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
};

interface StatusBadgeProps {
  status: string;
  pulse?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, pulse = false, className = '' }) => {
  const normalized = status.toLowerCase();
  const style = STATUS_STYLES[normalized] || 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${style} ${className}`}
    >
      {pulse && (
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      )}
      {label}
    </span>
  );
};
