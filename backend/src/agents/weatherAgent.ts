import { AffectedRegion } from '../types/domain.js';
import { fetchWeatherForPoint, WeatherObservation } from '../integrations/weatherProvider.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { WeatherAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from './baseAgent.js';
import { db } from '../database/store.js';

export async function runWeatherAgent(params: {
  runId: string;
  regions: AffectedRegion[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'weather_intelligence',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const targetRegions =
        params.regions.length > 0
          ? params.regions
          : [
              {
                id: 'default',
                name: 'Hyderabad Central Sector',
                latitude: 17.385,
                longitude: 78.4867,
                radius_km: 5,
                population_affected: 0,
                severity: 'medium' as const,
                is_simulated: params.isSimulated,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
            ];

      const observations: Array<{ region: string; obs: WeatherObservation }> = [];
      for (const r of targetRegions.slice(0, 5)) {
        const obs = await fetchWeatherForPoint(r.latitude, r.longitude, params.isSimulated);
        observations.push({ region: r.name, obs });
      }

      const maxSeverity = observations.some((o) => o.obs.severity_indicator === 'severe')
        ? 'severe'
        : observations.some((o) => o.obs.severity_indicator === 'elevated')
        ? 'elevated'
        : 'normal';

      const ai = await generateStructuredAgentJson({
        agentName: 'Weather Intelligence Agent',
        systemInstruction:
          'You are the RescueGrid Weather Intelligence Agent. Analyse weather observations accurately. NEVER claim that weather confirms a road is safe or unsafe. Return strictly valid JSON.',
        prompt: JSON.stringify({ observations }),
        schema: WeatherAgentOutputSchema,
        fallback: () => ({
          overall_risk: maxSeverity,
          affected_region_assessments: observations.map((o) => ({
            region_name: o.region,
            rainfall_mm: o.obs.rain_mm,
            severity: o.obs.severity_indicator,
            impact_summary:
              o.obs.warnings[0] ||
              `Rain ${o.obs.rain_mm}mm/h, wind ${o.obs.wind_speed_kmh}km/h (${o.obs.source}). Weather telemetry does not confirm road passability.`,
          })),
          coordinator_alert_required: maxSeverity !== 'normal',
          advisory_note:
            'Weather telemetry advises elevated flood vigilance; ground road passability must be verified separately.',
        }),
      });

      if (ai.data.coordinator_alert_required) {
        await db.addNotification({
          type: 'severe_weather',
          severity: maxSeverity === 'severe' ? 'critical' : 'warning',
          title: 'Weather Intelligence Alert',
          message: `Weather Agent detected ${maxSeverity} weather indicators across ${observations.length} region(s).`,
          is_simulated: params.isSimulated,
          simulation_session_id: params.simulationSessionId ?? null,
        });
      }

      return {
        summary: `Weather Agent detected ${maxSeverity} rainfall indicators across ${observations.length} region(s).`,
        activitySeverity: maxSeverity === 'severe' ? 'warning' : 'info',
        output: {
          ...ai.data,
          provider: ai.provider,
          observations,
        },
      };
    },
  });
}
