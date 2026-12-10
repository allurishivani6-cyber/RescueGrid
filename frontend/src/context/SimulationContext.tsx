import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export interface SimulationSessionState {
  active: boolean;
  paused: boolean;
  sessionId: string | null;
  scenarioName: string | null;
  startedAt: string | null;
  currentStep: number;
  totalSteps: number;
  history: Array<{
    id: string;
    scenario_name: string;
    status: string;
    started_at: string;
    ended_at?: string | null;
    summary?: string | null;
  }>;
}

interface SimulationContextValue {
  simulation: SimulationSessionState;
  dataMode: 'all' | 'live' | 'simulation';
  setDataMode: (mode: 'all' | 'live' | 'simulation') => void;
  refreshSimulation: () => Promise<void>;
  startSimulation: () => Promise<void>;
  pauseSimulation: () => Promise<void>;
  resumeSimulation: () => Promise<void>;
  resetSimulation: () => Promise<void>;
  busy: boolean;
  error: string | null;
}

const DEFAULT_SIM: SimulationSessionState = {
  active: false,
  paused: false,
  sessionId: null,
  scenarioName: null,
  startedAt: null,
  currentStep: 0,
  totalSteps: 8,
  history: [],
};

const SimulationContext = createContext<SimulationContextValue | undefined>(undefined);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [simulation, setSimulation] = useState<SimulationSessionState>(DEFAULT_SIM);
  const [dataMode, setDataMode] = useState<'all' | 'live' | 'simulation'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshSimulation = async () => {
    try {
      const state = await apiRequest<SimulationSessionState>('/simulation/status');
      setSimulation(state);
    } catch {
      // ignore initial unauthenticated load
    }
  };

  useEffect(() => {
    refreshSimulation();
  }, []);

  const startSimulation = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await apiRequest<SimulationSessionState>('/simulation/start', {
        method: 'POST',
      });
      setSimulation(state);
      setDataMode('simulation');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start simulation');
      throw err;
    } finally {
      setBusy(false);
    }
  };

  const pauseSimulation = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await apiRequest<SimulationSessionState>('/simulation/pause', {
        method: 'POST',
      });
      setSimulation(state);
    } finally {
      setBusy(false);
    }
  };

  const resumeSimulation = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await apiRequest<SimulationSessionState>('/simulation/resume', {
        method: 'POST',
      });
      setSimulation(state);
    } finally {
      setBusy(false);
    }
  };

  const resetSimulation = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await apiRequest<SimulationSessionState>('/simulation/reset', {
        method: 'POST',
      });
      setSimulation(state);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SimulationContext.Provider
      value={{
        simulation,
        dataMode,
        setDataMode,
        refreshSimulation,
        startSimulation,
        pauseSimulation,
        resumeSimulation,
        resetSimulation,
        busy,
        error,
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used inside SimulationProvider');
  return ctx;
}
