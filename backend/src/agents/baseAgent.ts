import { AgentKey, AgentStatus } from '../types/domain.js';
import { db } from '../database/store.js';

export interface AgentMetadata {
  agent_key: AgentKey;
  agent_name: string;
  responsibilities: string[];
}

export const AGENT_REGISTRY: AgentMetadata[] = [
  {
    agent_key: 'weather_intelligence',
    agent_name: 'Weather Intelligence Agent',
    responsibilities: [
      'Retrieve weather observations via Open-Meteo',
      'Monitor rainfall and severe weather indicators',
      'Generate structured regional weather risk assessments',
      'Notify coordinator when conditions escalate (never certifies road safety)',
    ],
  },
  {
    agent_key: 'emergency_demand',
    agent_name: 'Emergency Demand Agent',
    responsibilities: [
      'Analyse emergency supply requests across 7 categories',
      'Determine urgency via configurable priority rules',
      'Detect duplicate requests within proximity and time window',
      'Aggregate regional demand and forecast follow-on needs',
    ],
  },
  {
    agent_key: 'supplier_intelligence',
    agent_name: 'Supplier Intelligence Agent',
    responsibilities: [
      'Search registered regional suppliers and warehouses',
      'Check available vs reserved stock quantities',
      'Identify low stock and shortage risks',
      'Prevent allocation beyond verified available inventory',
    ],
  },
  {
    agent_key: 'fleet_management',
    agent_name: 'Fleet Management Agent',
    responsibilities: [
      'Retrieve available delivery vehicles and capacities',
      'Track simulated or reported vehicle GPS coordinates',
      'Match vehicles with delivery payload requirements',
      'Prevent double assignment across active deliveries',
    ],
  },
  {
    agent_key: 'route_intelligence',
    agent_name: 'Route Intelligence Agent',
    responsibilities: [
      'Evaluate candidate warehouse-to-destination corridors',
      'Cross-check verified and unverified road hazard reports',
      'Calculate transparent route risk scores with uncertainty warnings',
      'Recommend lower-risk alternatives without guaranteeing road safety',
    ],
  },
  {
    agent_key: 'resource_optimisation',
    agent_name: 'Resource Optimisation Agent',
    responsibilities: [
      'Execute deterministic priority + fairness allocation engine',
      'Minimise distance and route risk while respecting capacity limits',
      'Support partial fulfilment when supply is constrained',
      'Use Gemini to explain deterministic allocation decisions',
    ],
  },
  {
    agent_key: 'delivery_monitoring',
    agent_name: 'Delivery Monitoring Agent',
    responsibilities: [
      'Monitor active and approved deliveries in real time',
      'Detect delayed deliveries or route condition shifts',
      'Trigger operational alerts on anomalies',
      'Recommend plan reassessment when conditions change',
    ],
  },
  {
    agent_key: 'central_coordination',
    agent_name: 'Central AI Coordination Agent',
    responsibilities: [
      'Orchestrate all 7 specialised agents in structured sequence',
      'Detect conflicts across weather, road, fleet, and stock reports',
      'Consolidate recommendations into a unified delivery plan',
      'Submit proposed dispatches for mandatory human approval',
    ],
  },
];

export async function runTrackedAgent<T extends Record<string, unknown>>(params: {
  runId: string;
  agentKey: AgentKey;
  isSimulated: boolean;
  simulationSessionId?: string | null;
  execute: () => Promise<{
    summary: string;
    output: T;
    status?: AgentStatus;
    activitySeverity?: 'info' | 'warning' | 'error' | 'success';
  }>;
}): Promise<T> {
  const meta = AGENT_REGISTRY.find((a) => a.agent_key === params.agentKey)!;
  const start = Date.now();
  try {
    const res = await params.execute();
    const duration = Date.now() - start;
    await db.recordAgentExecution({
      run_id: params.runId,
      agent_key: params.agentKey,
      agent_name: meta.agent_name,
      status: res.status ?? 'completed',
      summary: res.summary,
      output_payload: res.output,
      duration_ms: duration,
      is_simulated: params.isSimulated,
    });
    await db.addAgentMessage({
      run_id: params.runId,
      agent_key: params.agentKey,
      agent_name: meta.agent_name,
      severity: res.activitySeverity ?? 'info',
      message: res.summary,
      is_simulated: params.isSimulated,
      simulation_session_id: params.simulationSessionId ?? null,
    });
    return res.output;
  } catch (err) {
    const duration = Date.now() - start;
    const msg = err instanceof Error ? err.message : 'Agent execution error';
    await db.recordAgentExecution({
      run_id: params.runId,
      agent_key: params.agentKey,
      agent_name: meta.agent_name,
      status: 'failed',
      summary: `${meta.agent_name} failed: ${msg}`,
      output_payload: {},
      error_message: msg,
      duration_ms: duration,
      is_simulated: params.isSimulated,
    });
    await db.addAgentMessage({
      run_id: params.runId,
      agent_key: params.agentKey,
      agent_name: meta.agent_name,
      severity: 'error',
      message: `${meta.agent_name} encountered an error: ${msg}`,
      is_simulated: params.isSimulated,
      simulation_session_id: params.simulationSessionId ?? null,
    });
    throw err;
  }
}
