import React, { useEffect, useState } from 'react';
import { Sliders, Play, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { OptimisationRunResult } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ErrorBanner, LoadingState, EmptyState } from '../components/ui/Feedback';

export const ResourceOptimisationPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [runs, setRuns] = useState<OptimisationRunResult[]>([]);
  const [activeRun, setActiveRun] = useState<OptimisationRunResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRuns = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<OptimisationRunResult[]>('/optimisation/runs');
      setRuns(list);
      if (!activeRun && list.length > 0) setActiveRun(list[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load optimisation runs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRuns();
  }, []);

  const handleRunOptimisation = async () => {
    setRunning(true);
    setError(null);
    try {
      const result = await apiRequest<OptimisationRunResult>('/optimisation/run', {
        method: 'POST',
        body: JSON.stringify({ scope: dataMode }),
      });
      setActiveRun(result);
      setRuns((prev) => [result, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optimisation failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Resource Optimisation Engine</h1>
          <p className="text-xs text-slate-400">
            Deterministic priority-fairness allocation across regions, stock limits, vehicle capacities, and route risk.
          </p>
        </div>

        {hasPermission(user?.role, 'run_optimisation') && (
          <button onClick={handleRunOptimisation} disabled={running} className="btn-primary text-xs">
            <Play className="h-3.5 w-3.5" />
            {running ? 'Calculating Plan...' : 'Run Deterministic Optimisation'}
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingState />
      ) : !activeRun ? (
        <EmptyState
          title="No optimisation run yet"
          description="Click Run Deterministic Optimisation to compute explainable supply & fleet allocations."
        />
      ) : (
        <div className="space-y-4">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Total Requested</p>
              <p className="mt-1 text-2xl font-bold text-white">
                {activeRun.total_requested_quantity.toLocaleString()}
              </p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Total Available</p>
              <p className="mt-1 text-2xl font-bold text-cyan-300">
                {activeRun.total_available_quantity.toLocaleString()}
              </p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Allocated Quantity</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">
                {activeRun.total_allocated_quantity.toLocaleString()}
              </p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Remaining Shortage</p>
              <p className="mt-1 text-2xl font-bold text-rose-300">
                {activeRun.total_remaining_shortage.toLocaleString()}
              </p>
            </div>
          </div>

          {activeRun.ai_explanation && (
            <div className="glass-panel p-4 flex items-start gap-3 text-xs text-slate-200">
              <Sliders className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-cyan-300">Optimisation Explanation</p>
                <p className="mt-1">{activeRun.ai_explanation}</p>
              </div>
            </div>
          )}

          {/* Allocation Matrix */}
          <div className="command-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Allocation Breakdown</h2>
              <span className="text-xs text-slate-400">
                {activeRun.allocations?.length || 0} line decisions
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-navy-950/70 text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">Destination / Priority</th>
                    <th className="px-4 py-3">Supply Item</th>
                    <th className="px-4 py-3">Requested</th>
                    <th className="px-4 py-3">Allocated</th>
                    <th className="px-4 py-3">Shortage</th>
                    <th className="px-4 py-3">Supplier / Vehicle</th>
                    <th className="px-4 py-3">Explainability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(activeRun.allocations || []).map((a, idx) => (
                    <tr key={idx} className="hover:bg-navy-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{a.region_name}</p>
                        <div className="mt-1">
                          <StatusBadge status={a.priority} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-200">{a.item_name}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{a.requested_quantity}</td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-300">
                        {a.allocated_quantity}
                      </td>
                      <td className="px-4 py-3 font-mono text-rose-300">
                        {a.remaining_shortage > 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> {a.remaining_shortage}
                          </span>
                        ) : (
                          <span className="text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> 0
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-200">{a.supplier_name || 'Unmatched'}</p>
                        <p className="text-[11px] text-cyan-400">
                          {a.vehicle_code || 'No vehicle'} • {a.distance_km} km
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-300 max-w-xs">
                        {a.explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {runs.length > 1 && (
            <div className="command-card p-4">
              <h3 className="text-xs font-semibold text-slate-300 mb-2">Previous Runs</h3>
              <div className="flex flex-wrap gap-2">
                {runs.slice(0, 6).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setActiveRun(r)}
                    className={`rounded-lg border px-3 py-1.5 text-xs ${
                      activeRun.id === r.id
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-navy-950 text-slate-400'
                    }`}
                  >
                    {new Date(r.created_at).toLocaleTimeString()} ({r.total_allocated_quantity}/
                    {r.total_requested_quantity})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
