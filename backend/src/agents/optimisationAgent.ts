import {
  EmergencyRequest,
  InventoryItem,
  RoadReport,
  Supplier,
  Vehicle,
  Warehouse,
} from '../types/domain.js';
import { computeDeterministicOptimisation } from '../optimisation/allocationEngine.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { OptimisationAgentOutputSchema } from '../validators/agentSchemas.js';
import { db } from '../database/store.js';
import { runTrackedAgent } from './baseAgent.js';

export async function runOptimisationAgent(params: {
  runId: string;
  requests: EmergencyRequest[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  roadReports: RoadReport[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'resource_optimisation',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      // 1. Deterministic calculation (never fabricated by LLM)
      const calc = computeDeterministicOptimisation({
        requests: params.requests,
        inventory: params.inventory,
        suppliers: params.suppliers,
        warehouses: params.warehouses,
        vehicles: params.vehicles,
        roadReports: params.roadReports,
      });

      // 2. Gemini explains the deterministic output
      const ai = await generateStructuredAgentJson({
        agentName: 'Resource Optimisation Agent',
        systemInstruction:
          'You are the RescueGrid Resource Optimisation Agent. Explain the deterministic allocation plan clearly. Never alter or invent quantities.',
        prompt: JSON.stringify({
          totals: {
            requested: calc.total_requested_quantity,
            available: calc.total_available_quantity,
            allocated: calc.total_allocated_quantity,
            shortage: calc.total_remaining_shortage,
          },
          sample_allocations: calc.allocations.slice(0, 8),
        }),
        schema: OptimisationAgentOutputSchema,
        fallback: () => ({
          optimisation_run_id: 'pending',
          total_requested: calc.total_requested_quantity,
          total_allocated: calc.total_allocated_quantity,
          total_shortage: calc.total_remaining_shortage,
          allocation_explanation: `Deterministic engine allocated ${calc.total_allocated_quantity} of ${calc.total_requested_quantity} requested units across priority tiers and regions (${calc.total_remaining_shortage} units remaining in shortage).`,
        }),
      });

      const savedRun = await db.saveOptimisationRun({
        total_requested_quantity: calc.total_requested_quantity,
        total_available_quantity: calc.total_available_quantity,
        total_allocated_quantity: calc.total_allocated_quantity,
        total_remaining_shortage: calc.total_remaining_shortage,
        allocations: calc.allocations,
        ai_explanation: ai.data.allocation_explanation,
        is_simulated: params.isSimulated,
        simulation_session_id: params.simulationSessionId ?? null,
      });

      if (calc.total_remaining_shortage > 0) {
        await db.addNotification({
          type: 'inventory_shortage',
          severity: 'warning',
          title: 'Supply Shortage Detected',
          message: `Optimisation identified ${calc.total_remaining_shortage} unfulfilled supply units requiring additional stock or vehicle capacity.`,
          is_simulated: params.isSimulated,
          simulation_session_id: params.simulationSessionId ?? null,
        });
      }

      return {
        summary: `Optimisation Agent generated allocation plan: ${calc.total_allocated_quantity}/${calc.total_requested_quantity} units matched (${calc.total_remaining_shortage} shortage).`,
        activitySeverity: calc.total_remaining_shortage > 0 ? 'warning' : 'success',
        output: {
          optimisation_run_id: savedRun.id,
          ...calc,
          ai_explanation: ai.data.allocation_explanation,
          provider: ai.provider,
        },
      };
    },
  });
}
