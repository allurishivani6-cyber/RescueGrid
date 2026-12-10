import crypto from 'crypto';
import { RoadReport, RouteCandidate } from '../types/domain.js';
import { fetchCandidateGeometries } from '../integrations/routingProvider.js';
import { fetchWeatherForPoint, WeatherObservation } from '../integrations/weatherProvider.js';
import { pointToSegmentDistanceKm } from '../utils/geo.js';

export interface RouteAssessmentInput {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  roadReports: RoadReport[];
  weather?: WeatherObservation;
  skipExternalRouting?: boolean;
}

export async function assessCandidateRoutes(
  input: RouteAssessmentInput
): Promise<RouteCandidate[]> {
  const geometries = await fetchCandidateGeometries(
    input.originLat,
    input.originLng,
    input.destLat,
    input.destLng,
    input.skipExternalRouting
  );

  const weather =
    input.weather ||
    (await fetchWeatherForPoint(input.destLat, input.destLng, Boolean(input.skipExternalRouting)));

  const nowMs = Date.now();

  const candidates: RouteCandidate[] = geometries.map((geo) => {
    let riskScore = 18; // Baseline urban disaster uncertainty
    const riskFactors: string[] = [];
    const weatherWarnings: string[] = [...weather.warnings];
    const roadClosures: string[] = [];

    // Weather contribution
    if (weather.severity_indicator === 'severe') {
      riskScore += 28;
      riskFactors.push(`Severe destination weather (${weather.rain_mm}mm/h rainfall).`);
    } else if (weather.severity_indicator === 'elevated') {
      riskScore += 14;
      riskFactors.push(`Elevated weather risk (${weather.rain_mm}mm/h rainfall).`);
    }

    // Check road reports near any segment of the route
    let nearbyReportsCount = 0;
    let staleReportsCount = 0;
    let unverifiedHazardCount = 0;

    for (const report of input.roadReports) {
      let minSegmentDist = Infinity;
      for (let i = 0; i < geo.coordinates.length - 1; i++) {
        const [aLat, aLng] = geo.coordinates[i];
        const [bLat, bLng] = geo.coordinates[i + 1];
        const d = pointToSegmentDistanceKm(report.latitude, report.longitude, aLat, aLng, bLat, bLng);
        if (d < minSegmentDist) minSegmentDist = d;
      }

      if (minSegmentDist <= 2.5) {
        nearbyReportsCount++;
        const ageHours = (nowMs - new Date(report.reported_at).getTime()) / (1000 * 60 * 60);
        if (ageHours > 6) staleReportsCount++;

        if (report.condition === 'blocked') {
          const penalty = report.verified ? 42 : 24;
          riskScore += penalty;
          roadClosures.push(
            `${report.road_name} (${report.verified ? 'Verified Blocked' : 'Unverified Closure Report'})`
          );
          riskFactors.push(
            `${report.verified ? 'Verified' : 'Unverified'} road blockage near ${report.road_name}.`
          );
          if (!report.verified) unverifiedHazardCount++;
        } else if (report.condition === 'flooded' || report.condition === 'damaged') {
          const penalty = report.verified ? 30 : 18;
          riskScore += penalty;
          riskFactors.push(
            `${report.verified ? 'Verified' : 'Unverified'} ${report.condition} surface at ${report.road_name}.`
          );
          if (!report.verified) unverifiedHazardCount++;
        } else if (report.condition === 'congested') {
          riskScore += 10;
          riskFactors.push(`Traffic congestion reported at ${report.road_name}.`);
        }
      }
    }

    // Missing or stale road intelligence increases uncertainty (never claims "safe")
    let uncertaintyLevel: 'low' | 'moderate' | 'high' = 'moderate';
    if (geo.provider === 'haversine_fallback' || nearbyReportsCount === 0 || staleReportsCount > 0) {
      riskScore += 10;
      uncertaintyLevel = 'high';
    } else if (unverifiedHazardCount > 0) {
      uncertaintyLevel = 'high';
    } else if (nearbyReportsCount > 0 && staleReportsCount === 0 && weather.source === 'open_meteo') {
      uncertaintyLevel = 'low';
    }

    const clampedRisk = Math.min(99, Math.max(10, Math.round(riskScore)));

    const uncertaintyWarning =
      uncertaintyLevel === 'high'
        ? 'HIGH UNCERTAINTY: Live road-condition telemetry is incomplete, unverified, or using fallback estimation. Verify with field authorities before dispatch; do not treat low risk scores as guaranteed safety.'
        : uncertaintyLevel === 'moderate'
        ? 'MODERATE UNCERTAINTY: Partial weather/road reports available. Field verification required; route cannot be guaranteed safe.'
        : 'ADVISORY NOTICE: Recent hazard reports considered, but conditions change rapidly during floods. Confirm road passability before dispatch.';

    if (riskFactors.length === 0) {
      riskFactors.push('No direct road blockages reported along corridor, but live telemetry is limited.');
    }

    return {
      route_id: crypto.randomUUID(),
      label: geo.label,
      provider: geo.provider,
      distance_km: geo.distance_km,
      duration_minutes: geo.duration_minutes,
      risk_score: clampedRisk,
      uncertainty_level: uncertaintyLevel,
      uncertainty_warning: uncertaintyWarning,
      risk_factors: riskFactors,
      weather_warnings: weatherWarnings,
      road_closures_detected: roadClosures,
      coordinates: geo.coordinates,
    };
  });

  // Sort lowest risk first, breaking ties by duration
  return candidates.sort((a, b) => a.risk_score - b.risk_score || a.duration_minutes - b.duration_minutes);
}
