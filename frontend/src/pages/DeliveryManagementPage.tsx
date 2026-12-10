import React, { useEffect, useState } from 'react';
import { ShieldCheck, XCircle, Send, Clock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { Delivery, DeliveryStatus } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from '../components/ui/Feedback';

export const DeliveryManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDeliveries = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<Delivery[]>(`/deliveries?scope=${dataMode}`);
      setDeliveries(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deliveries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, [dataMode]);

  const handleApprove = async (id: string) => {
    setBusyId(id);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/deliveries/${id}/approve`, { method: 'POST' });
      setSuccess('Human approval confirmed. Inventory reserved atomically and vehicle locked for dispatch.');
      await loadDeliveries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await apiRequest(`/deliveries/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Rejected by coordinator during approval review' }),
      });
      setSuccess('Proposed delivery rejected and logged to audit trail.');
      await loadDeliveries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusUpdate = async (id: string, status: DeliveryStatus) => {
    setBusyId(id);
    setError(null);
    try {
      await apiRequest(`/deliveries/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(`Delivery status transitioned to ${status.replace(/_/g, ' ')}.`);
      await loadDeliveries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const pendingApprovals = deliveries.filter(
    (d) => d.status === 'proposed' || d.status === 'awaiting_approval'
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">Delivery Management &amp; Human Approval</h1>
        <p className="text-xs text-slate-400">
          Mandatory human-in-the-loop gate before dispatch. Approval executes atomic stock reservation &amp; vehicle locking.
        </p>
      </div>

      {pendingApprovals.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            <strong>{pendingApprovals.length} proposed delivery plan(s)</strong> require authorised human approval prior to dispatch.
          </span>
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading ? (
        <LoadingState />
      ) : deliveries.length === 0 ? (
        <EmptyState
          title="No deliveries queued"
          description="Run 8-Agent Orchestration or Flood Simulation to generate proposed delivery plans."
        />
      ) : (
        <div className="space-y-4">
          {deliveries.map((d) => {
            const awaiting = d.status === 'proposed' || d.status === 'awaiting_approval';
            return (
              <div key={d.id} className="command-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Send className="h-4 w-4 text-cyan-400" />
                      <h2 className="text-sm font-bold text-white">
                        {d.origin_name} → {d.destination_name}
                      </h2>
                      {d.is_simulated && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                          SIM
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Supplier: <strong className="text-slate-200">{d.supplier_name || d.supplier_id}</strong> •
                      Vehicle: <strong className="text-cyan-300">{d.vehicle_code || 'Unassigned'}</strong> •{' '}
                      {d.distance_km} km (~{d.estimated_duration_minutes} mins) • Risk Score:{' '}
                      <strong>{d.route_risk_score}/100</strong>
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>

                {d.route_summary && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200">
                    {d.route_summary}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Cargo Manifest</p>
                    {d.items.map((it) => (
                      <div key={it.id} className="flex justify-between text-slate-200">
                        <span>{it.item_name}</span>
                        <span className="font-mono text-cyan-300">
                          {it.quantity} {it.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-400">Event Audit History</p>
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {d.event_history.map((ev, i) => (
                        <div key={i} className="text-[11px] text-slate-300 flex items-start gap-1.5">
                          <Clock className="h-3 w-3 text-slate-500 shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-cyan-300">{ev.status}</strong> ({ev.actor}): {ev.note}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-3">
                  {awaiting && hasPermission(user?.role, 'approve_dispatch') && (
                    <>
                      <button
                        disabled={busyId === d.id}
                        onClick={() => handleReject(d.id)}
                        className="btn-danger text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject Plan
                      </button>
                      <button
                        disabled={busyId === d.id}
                        onClick={() => handleApprove(d.id)}
                        className="btn-primary text-xs bg-emerald-600 hover:bg-emerald-500"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {busyId === d.id ? 'Reserving...' : 'Approve & Lock Dispatch'}
                      </button>
                    </>
                  )}

                  {!awaiting &&
                    !['delivered', 'cancelled', 'failed'].includes(d.status) &&
                    hasPermission(user?.role, 'update_delivery_status') && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">Progress Delivery:</span>
                        {(['dispatched', 'in_transit', 'delayed', 'delivered'] as DeliveryStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              disabled={busyId === d.id || d.status === st}
                              onClick={() => handleStatusUpdate(d.id, st)}
                              className="btn-secondary text-[11px] px-2.5 py-1 capitalize"
                            >
                              {st.replace(/_/g, ' ')}
                            </button>
                          )
                        )}
                      </div>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
