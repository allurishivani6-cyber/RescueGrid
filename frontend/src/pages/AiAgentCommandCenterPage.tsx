import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Play,
  FlaskConical,
  Pause,
  RotateCcw,
  RefreshCw,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useSimulation } from '../context/SimulationContext';
import { hasPermission } from '../lib/rbac';
import { AgentActivityMessage, AgentExecutionState } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ErrorBanner, LoadingState, SuccessBanner } from '../components/ui/Feedback';

interface AgentsStatusResponse {
  agents: AgentExecutionState[];
  activity_feed: AgentActivityMessage[];
}

export const AiAgentCommandCenterPage: React.FC = () => {
  const { user } = useAuth();
  const {
    simulation,
    dataMode,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    resetSimulation,
    busy: simBusy,
  } = useSimulation();

  const [agents, setAgents] = useState<AgentExecutionState[]>([]);
  const [feed, setFeed] = useState<AgentActivityMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAgents = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AgentsStatusResponse>('/agents/status');
      setAgents(res.agents);
      setFeed(res.activity_feed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [simulation.currentStep]);

  const handleOrchestrate = async () => {
    setRunning(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{
        runId: string;
        proposedDeliveries: unknown[];
        executiveBrief: string;
      }>('/agents/orchestrate', {
        method: 'POST',
        body: JSON.stringify({ scope: dataMode }),
      });
      setSuccess(res.executiveBrief);
      await loadAgents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Orchestration failed');
    } finally {
      setRunning(false);
    }
  };

  const handleSimAction = async (fn: () => Promise<void>, message: string) => {
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await loadAgents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation action failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">AI Agent Command Center</h1>
          <p className="text-xs text-slate-400">
            8 specialised Gemini-assisted backend agents orchestrated sequentially with Zod-validated structured outputs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPermission(user?.role, 'run_orchestration') && (
            <button onClick={handleOrchestrate} disabled={running} className="btn-primary text-xs">
              <Play className="h-3.5 w-3.5" />
              {running ? 'Orchestrating 8 Agents...' : 'Run 8-Agent Orchestration'}
            </button>
          )}
          <button onClick={loadAgents} className="btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Hackathon Flood Emergency Simulation Controls */}
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Emergency Simulation Mode</h2>
            <StatusBadge status={simulation.active ? (simulation.paused ? 'needs_attention' : 'running') : 'idle'} />
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Loads a deterministic 3-region Hyderabad flood scenario, executes all 8 agents, and queues proposed dispatches for human approval.
          </p>
        </div>

        {hasPermission(user?.role, 'run_simulation') && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              disabled={simBusy}
              onClick={() =>
                handleSimAction(
                  startSimulation,
                  'Hyderabad Flood Emergency Simulation executed across all 8 agents. Review proposed deliveries for human approval.'
                )
              }
              className="btn-primary text-xs bg-gradient-to-r from-cyan-600 to-teal-600"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              START FLOOD EMERGENCY SIMULATION
            </button>

            {simulation.active && !simulation.paused && (
              <button
                disabled={simBusy}
                onClick={() => handleSimAction(pauseSimulation, 'Simulation paused.')}
                className="btn-secondary text-xs"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
            )}

            {simulation.active && simulation.paused && (
              <button
                disabled={simBusy}
                onClick={() => handleSimAction(resumeSimulation, 'Simulation resumed.')}
                className="btn-secondary text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                Resume
              </button>
            )}

            <button
              disabled={simBusy}
              onClick={() =>
                handleSimAction(
                  resetSimulation,
                  'Simulation reset. All simulated records cleared; live operational data untouched.'
                )
              }
              className="btn-danger text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Simulation
            </button>
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && (
        <div className="space-y-2">
          <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />
          <div className="flex justify-end">
            <Link to="/deliveries" className="text-xs font-semibold text-cyan-400 hover:text-cyan-300">
              Review Proposed Deliveries &amp; Approve Dispatch →
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading agent states & execution history..." />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* 8 Agent Cards */}
          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map((ag) => (
              <div key={ag.agent_key} className="command-card p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-cyan-400 shrink-0" />
                      <h3 className="text-sm font-bold text-white">{ag.agent_name}</h3>
                    </div>
                    <StatusBadge status={ag.status} pulse={ag.status === 'running'} />
                  </div>

                  <ul className="mt-2.5 space-y-1 text-[11px] text-slate-400 list-disc pl-4">
                    {ag.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-slate-800 pt-2.5 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                      Tasks: <strong className="text-slate-200">{ag.tasks_completed}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-500" />
                      {ag.last_execution_time
                        ? new Date(ag.last_execution_time).toLocaleTimeString()
                        : 'Never'}
                    </span>
                  </div>

                  {ag.last_error && (
                    <p className="text-rose-300 bg-rose-500/10 rounded px-2 py-1">{ag.last_error}</p>
                  )}

                  {ag.history.length > 0 && (
                    <div className="rounded bg-navy-950/80 p-2 text-slate-300">
                      <span className="text-[10px] uppercase text-slate-500 block">Latest Output</span>
                      <p className="line-clamp-2">{ag.history[0].summary}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Live Backend Agent Activity Feed + Simulation History */}
          <div className="space-y-4">
            <div className="command-card p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white">Real-Time Agent Activity Feed</h2>
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {feed.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    No agent messages yet. Trigger Orchestration or Flood Simulation.
                  </p>
                ) : (
                  feed.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-slate-800 bg-navy-950/80 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-cyan-300">{m.agent_name}</span>
                        <div className="flex items-center gap-1.5">
                          {m.is_simulated && (
                            <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] text-amber-300">
                              SIM
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500">
                            {new Date(m.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                      <p className="text-slate-200">{m.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="command-card p-4 space-y-2">
              <h2 className="text-sm font-semibold text-white">Simulation History</h2>
              <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
                {simulation.history.length === 0 ? (
                  <p className="text-slate-500">No simulation sessions recorded yet.</p>
                ) : (
                  simulation.history.map((s) => (
                    <div
                      key={s.id}
                      className="rounded border border-slate-800 bg-navy-950/60 p-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-medium text-slate-200">{s.scenario_name}</p>
                        <p className="text-[10px] text-slate-400">
                          {new Date(s.started_at).toLocaleString()}
                        </p>
                      </div>
                      <StatusBadge status={s.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
