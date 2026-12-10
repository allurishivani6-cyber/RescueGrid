import { Delivery, RoadReport } from '../types/domain.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { MonitoringAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from './baseAgent.js';

export async function runMonitoringAgent(params: {
  runId: string;
  deliveries: Delivery[];
  roadReports: RoadReport[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'delivery_monitoring',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const activeDeliveries = params.deliveries.filter(
        (d) => !['delivered', 'cancelled', 'failed'].includes(d.status)
      );
      const delayed = activeDeliveries.filter((d) => d.status === 'delayed');
      const severeBlocked = params.roadReports.some(
        (r) => r.verified && (r.condition === 'blocked' || r.condition === 'flooded')
      );
      const reassess = delayed.length > 0 || (activeDeliveries.length > 0 && severeBlocked);

      const ai = await generateStructuredAgentJson({
        agentName: 'Delivery Monitoring Agent',
        systemInstruction:
          'You are the RescueGrid Delivery Monitoring Agent. Report delivery tracking status and recommend reassessment if delays or verified hazards exist.',
        prompt: JSON.stringify({
          active_deliveries_count: activeDeliveries.length,
          delayed_count: delayed.length,
          severe_verified_road_hazards: severeBlocked,
        }),
        schema: MonitoringAgentOutputSchema,
        fallback: () => ({
          monitored_deliveries_count: activeDeliveries.length,
          delayed_deliveries_count: delayed.length,
          reassessment_recommended: reassess,
          monitoring_summary:
            activeDeliveries.length === 0
              ? 'Delivery Monitoring standing by for approved dispatches.'
              : `Monitoring ${activeDeliveries.length} delivery task(s); ${delayed.length} delayed.`,
        }),
      });

      return {
        summary: `Monitoring Agent tracking ${activeDeliveries.length} active/pending delivery record(s) (${delayed.length} delayed).`,
        activitySeverity: delayed.length > 0 ? 'warning' : 'info',
        output: {
          ...ai.data,
          provider: ai.provider,
        },
      };
    },
  });
}
