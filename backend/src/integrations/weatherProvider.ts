import { env } from '../config/env.js';

export interface WeatherObservation {
  latitude: number;
  longitude: number;
  source: 'open_meteo' | 'simulated_fallback';
  temperature_c: number;
  precipitation_mm: number;
  rain_mm: number;
  wind_speed_kmh: number;
  weather_code: number;
  severity_indicator: 'normal' | 'elevated' | 'severe';
  warnings: string[];
  fetched_at: string;
}

export async function fetchWeatherForPoint(
  latitude: number,
  longitude: number,
  preferSimulated = false
): Promise<WeatherObservation> {
  const fetchedAt = new Date().toISOString();

  if (!preferSimulated) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        latitude
      )}&longitude=${encodeURIComponent(
        longitude
      )}&current=temperature_2m,precipitation,rain,weather_code,wind_speed_10m&timezone=auto`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as {
          current?: {
            temperature_2m?: number;
            precipitation?: number;
            rain?: number;
            wind_speed_10m?: number;
            weather_code?: number;
          };
        };
        const cur = json.current || {};
        const precipitation = Number(cur.precipitation ?? 0);
        const rain = Number(cur.rain ?? precipitation);
        const wind = Number(cur.wind_speed_10m ?? 0);
        const code = Number(cur.weather_code ?? 0);
        const warnings: string[] = [];

        let severity: 'normal' | 'elevated' | 'severe' = 'normal';
        if (rain >= 15 || wind >= 45 || code >= 95) {
          severity = 'severe';
          warnings.push(`Severe weather alert: rain ${rain}mm/h, wind ${wind}km/h (Open-Meteo).`);
        } else if (rain >= 4 || wind >= 25 || code >= 61) {
          severity = 'elevated';
          warnings.push(`Elevated rainfall/wind indicators: ${rain}mm/h (Open-Meteo).`);
        }

        return {
          latitude,
          longitude,
          source: 'open_meteo',
          temperature_c: Number(cur.temperature_2m ?? 28),
          precipitation_mm: precipitation,
          rain_mm: rain,
          wind_speed_kmh: wind,
          weather_code: code,
          severity_indicator: severity,
          warnings,
          fetched_at: fetchedAt,
        };
      }
    } catch {
      clearTimeout(timeout);
      // Graceful fallback below if offline/blocked/timeout
    }
  }

  // Deterministic labelled simulation/fallback observation (Hyderabad monsoon flood profile)
  const isFloodHotspot = latitude >= 17.34 && latitude <= 17.45 && longitude >= 78.42 && longitude <= 78.55;
  const rain = isFloodHotspot ? 28.4 : 11.2;
  const wind = isFloodHotspot ? 38 : 22;
  return {
    latitude,
    longitude,
    source: 'simulated_fallback',
    temperature_c: 26.5,
    precipitation_mm: rain,
    rain_mm: rain,
    wind_speed_kmh: wind,
    weather_code: isFloodHotspot ? 95 : 63,
    severity_indicator: isFloodHotspot ? 'severe' : 'elevated',
    warnings: [
      isFloodHotspot
        ? `Simulated monsoon cloudburst observation: ${rain}mm/h rainfall (Open-Meteo unavailable or simulation mode active).`
        : `Simulated rainfall observation: ${rain}mm/h.`,
    ],
    fetched_at: fetchedAt,
  };
}

export function getWeatherProviderInfo() {
  return {
    primary: 'Open-Meteo (No API key required)',
    geminiConfigured: env.geminiConfigured,
  };
}
