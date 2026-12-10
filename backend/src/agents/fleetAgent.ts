import { Vehicle } from '../types/domain.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { FleetAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from './baseAgent.js';

export async function runFleetAgent(params: {
  runId: string;
  vehicles: Vehicle[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'fleet_management',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const available = params.vehicles.filter(
        (v) => v.status === 'available' && !v.assigned_delivery_id
      );
      const totalCap = available.reduce((sum, v) => sum + v.capacity_units, 0);
      const simulatedGpsCount = available.filter((v) => v.is_location_simulated).length;

      const ai = await generateStructuredAgentJson({
        agentName: 'Fleet Management Agent',
        systemInstruction:
          'You are the RescueGrid Fleet Management Agent. Only list vehicles currently in available status without an assigned delivery. Clearly note when GPS coordinates are simulated.',
        prompt: JSON.stringify({
          available_vehicles: available.map((v) => ({
            id: v.id,
            code: v.vehicle_code,
            type: v.vehicle_type,
            capacity: v.capacity_units,
            location: v.current_location_name,
          })),
          total_capacity: totalCap,
        }),
        schema: FleetAgentOutputSchema,
        fallback: () => ({
          available_vehicles_count: available.length,
          total_available_capacity: totalCap,
          recommended_vehicle_ids: available.map((v) => v.id),
          telemetry_notice:
            simulatedGpsCount > 0
              ? `${simulatedGpsCount} vehicle(s) using simulated staging GPS positions for demonstration.`
              : 'Fleet positions verified from operator check-ins.',
        }),
      });

      return {
        summary: `Fleet Agent identified ${available.length} available vehicle(s) with ${totalCap} total payload capacity.`,
        activitySeverity: available.length === 0 ? 'warning' : 'info',
        output: {
          ...ai.data,
          provider: ai.provider,
        },
      };
    },
  });
}
