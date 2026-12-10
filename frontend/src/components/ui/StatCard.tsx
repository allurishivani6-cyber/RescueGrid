import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'blue';
  isSimulated?: boolean;
}

const ACCENT_MAP = {
  cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
  rose: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
  blue: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'cyan',
  isSimulated = false,
}) => {
  return (
    <div className="command-card p-4 flex flex-col justify-between gap-3 hover:border-slate-700 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-100 tabular-nums">{value}</span>
            {isSimulated && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                SIM
              </span>
            )}
          </div>
        </div>
        <div className={`rounded-lg border p-2.5 ${ACCENT_MAP[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {sublabel && <p className="text-xs text-slate-400">{sublabel}</p>}
    </div>
  );
};
