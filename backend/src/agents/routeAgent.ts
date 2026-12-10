import { EmergencyRequest, RoadReport, RouteCandidate, Warehouse } from '../types/domain.js';
import { assessCandidateRoutes } from '../optimisation/routeRiskEngine.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { RouteAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from './baseAgent.js';

export async function runRouteAgent(params: {
  runId: string;
  warehouses: Warehouse[];
  requests: EmergencyRequest[];
  roadReports: RoadReport[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'route_intelligence',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const activeReqs = params.requests
        .filter((r) => !['completed', 'cancelled'].includes(r.status))
        .slice(0, 4);
      const primaryWh = params.warehouses[0];

      const corridorMap: Record<string, RouteCandidate[]> = {};
      let highestRisk = 0;

      if (primaryWh) {
        for (const req of activeReqs) {
          const candidates = await assessCandidateRoutes({
            originLat: primaryWh.latitude,
            originLng: primaryWh.longitude,
            destLat: req.latitude,
            destLng: req.longitude,
            roadReports: params.roadReports,
            skipExternalRouting: params.isSimulated,
          });
          corridorMap[req.id] = candidates;
          for (const c of candidates) {
            if (c.risk_score > highestRisk) highestRisk = c.risk_score;
          }
        }
      }

      const unverifiedHazards = params.roadReports.filter(
        (r) => !r.verified && r.condition !== 'clear'
      ).length;

      const ai = await generateStructuredAgentJson({
        agentName: 'Route Intelligence Agent',
        systemInstruction:
          'You are the RescueGrid Route Intelligence Agent. NEVER declare a route guaranteed safe. Always include explicit uncertainty warnings where road data is incomplete or unverified.',
        prompt: JSON.stringify({
          corridors_evaluated: Object.keys(corridorMap).length,
          highest_risk_score: highestRisk,
          unverified_hazards_flagged: unverifiedHazards,
          road_reports: params.roadReports.map((r) => ({
            road: r.road_name,
            condition: r.condition,
            verified: r.verified,
          })),
        }),
        schema: RouteAgentOutputSchema,
        fallback: () => ({
          evaluated_corridors_count: Object.keys(corridorMap).length,
          highest_risk_score: highestRisk,
          unverified_hazards_flagged: unverifiedHazards,
          safety_disclaimer:
            'Route risk scores are advisory estimates. No route is guaranteed safe without field authority confirmation.',
          summary: `Evaluated ${Object.keys(corridorMap).length} delivery corridor(s). Highest risk score ${highestRisk}/100; ${unverifiedHazards} unverified hazard report(s) flagged.`,
        }),
      });

      return {
        summary:
          unverifiedHazards > 0
            ? `Route Agent flagged ${unverifiedHazards} unverified hazard report(s) and scored corridors up to ${highestRisk}/100 risk.`
            : `Route Agent evaluated ${Object.keys(corridorMap).length} corridor(s) (max risk ${highestRisk}/100; uncertainty caveats attached).`,
        activitySeverity: unverifiedHazards > 0 || highestRisk >= 70 ? 'warning' : 'info',
        output: {
          ...ai.data,
          corridorMap,
          provider: ai.provider,
        },
      };
    },
  });
}
