import React from 'react';
import { Loader2, AlertTriangle, Inbox, CheckCircle2, Info, X } from 'lucide-react';

export const LoadingState: React.FC<{ message?: string }> = ({
  message = 'Loading operational data...',
}) => (
  <div className="command-card p-10 flex flex-col items-center justify-center gap-3 text-center">
    <Loader2 className="h-7 w-7 text-cyan-400 animate-spin" />
    <p className="text-sm text-slate-300">{message}</p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="command-card p-10 flex flex-col items-center justify-center gap-3 text-center">
    <div className="rounded-full bg-slate-800/80 p-3 text-slate-400">
      <Inbox className="h-6 w-6" />
    </div>
    <div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-400">{description}</p>
    </div>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}> = ({ message, onRetry, onDismiss }) => (
  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3">
    <div className="flex items-center gap-2.5">
      <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
      <span>{message}</span>
    </div>
    <div className="flex items-center gap-2">
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-md bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
        >
          Retry
        </button>
      )}
      {onDismiss && (
        <button onClick={onDismiss} className="text-rose-300 hover:text-rose-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  </div>
);

export const SuccessBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-3">
    <div className="flex items-center gap-2.5">
      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button onClick={onDismiss} className="text-emerald-300 hover:text-emerald-100">
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

export const ConfigWarningBanner: React.FC<{
  title: string;
  message: string;
}> = ({ title, message }) => (
  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-3">
    <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
    <div>
      <span className="font-semibold text-amber-300">{title}: </span>
      <span>{message}</span>
    </div>
  </div>
);
