import React, { useEffect, useState } from 'react';
import { Route as RouteIcon, AlertTriangle, CloudRain, Plus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import {
  EmergencyRequest,
  RoadReport,
  RouteCandidate,
  Supplier,
  Warehouse,
} from '../types';
import { DisasterMapCanvas } from '../components/map/DisasterMapCanvas';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ErrorBanner, LoadingState, SuccessBanner } from '../components/ui/Feedback';

interface RouteEvaluationResponse {
  weather: {
    source: string;
    rain_mm: number;
    wind_speed_kmh: number;
    severity_indicator: string;
    warnings: string[];
  };
  candidates: RouteCandidate[];
}

export const SmartRoutePlanningPage: React.FC = () => {
  const { dataMode } = useSimulation();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [roadReports, setRoadReports] = useState<RoadReport[]>([]);
  const [selectedWhId, setSelectedWhId] = useState('');
  const [selectedReqId, setSelectedReqId] = useState('');
  const [evaluation, setEvaluation] = useState<RouteEvaluationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Road hazard report modal
  const [hazardOpen, setHazardOpen] = useState(false);
  const [roadName, setRoadName] = useState('');
  const [hazLat, setHazLat] = useState('17.376');
  const [hazLng, setHazLng] = useState('78.490');
  const [condition, setCondition] = useState<RoadReport['condition']>('flooded');
  const [verified, setVerified] = useState(false);
  const [hazNotes, setHazNotes] = useState('');

  const loadInputs = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sups, reqs, reports] = await Promise.all([
        apiRequest<Supplier[]>(`/suppliers?scope=${dataMode}`),
        apiRequest<EmergencyRequest[]>(`/requests?scope=${dataMode}`),
        apiRequest<RoadReport[]>(`/road-reports?scope=${dataMode}`),
      ]);
      const whs = sups.flatMap((s) => s.warehouses || []);
      setWarehouses(whs);
      setRequests(reqs);
      setRoadReports(reports);
      if (whs.length > 0 && !selectedWhId) setSelectedWhId(whs[0].id);
      if (reqs.length > 0 && !selectedReqId) setSelectedReqId(reqs[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load route planning data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInputs();
  }, [dataMode]);

  const handleEvaluate = async () => {
    const wh = warehouses.find((w) => w.id === selectedWhId);
    const req = requests.find((r) => r.id === selectedReqId);
    if (!wh || !req) {
      setError('Please select both a starting warehouse and a destination request.');
      return;
    }

    setEvaluating(true);
    setError(null);
    try {
      const res = await apiRequest<RouteEvaluationResponse>('/routes/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          origin_lat: wh.latitude,
          origin_lng: wh.longitude,
          destination_lat: req.latitude,
          destination_lng: req.longitude,
          origin_label: wh.name,
          destination_label: req.location_name,
          include_simulated: dataMode !== 'live',
        }),
      });
      setEvaluation(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Route assessment failed');
    } finally {
      setEvaluating(false);
    }
  };

  const handleReportHazard = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/road-reports', {
        method: 'POST',
        body: JSON.stringify({
          road_name: roadName,
          latitude: Number(hazLat),
          longitude: Number(hazLng),
          condition,
          verified,
          notes: hazNotes,
          source: verified ? 'Authority Field Verification' : 'Manual Unverified Report',
        }),
      });
      setHazardOpen(false);
      setRoadName('');
      setHazNotes('');
      setSuccess('Road condition report logged and factored into risk scoring.');
      await loadInputs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log road report');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Smart Route Planning &amp; Risk Intelligence</h1>
          <p className="text-xs text-slate-400">
            Explainable candidate route risk scoring with Open-Meteo weather, road hazards, and explicit uncertainty indicators.
          </p>
        </div>
        <button onClick={() => setHazardOpen(true)} className="btn-secondary text-xs">
          <Plus className="h-4 w-4" />
          Report Road Hazard
        </button>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <div className="command-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Starting Warehouse</label>
              <select
                value={selectedWhId}
                onChange={(e) => setSelectedWhId(e.target.value)}
                className="input-field"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Destination Request</label>
              <select
                value={selectedReqId}
                onChange={(e) => setSelectedReqId(e.target.value)}
                className="input-field"
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.location_name} ({r.priority.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <button onClick={handleEvaluate} disabled={evaluating} className="btn-primary">
              <RouteIcon className="h-4 w-4" />
              {evaluating ? 'Evaluating Corridors...' : 'Evaluate Candidate Routes'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <DisasterMapCanvas
                warehouses={warehouses}
                requests={requests}
                roadReports={roadReports}
                candidateRoutes={evaluation?.candidates || []}
                heightClass="h-[460px]"
              />
            </div>

            <div className="space-y-3">
              {evaluation?.weather && (
                <div className="command-card p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                      <CloudRain className="h-4 w-4" /> Destination Weather
                    </span>
                    <StatusBadge status={evaluation.weather.severity_indicator === 'severe' ? 'critical' : evaluation.weather.severity_indicator === 'elevated' ? 'high' : 'active'} />
                  </div>
                  <p className="text-slate-300">
                    Rainfall: <strong>{evaluation.weather.rain_mm} mm/h</strong> • Wind:{' '}
                    <strong>{evaluation.weather.wind_speed_kmh} km/h</strong> ({evaluation.weather.source})
                  </p>
                  <p className="text-[11px] text-amber-300">
                    Note: Weather observations do not confirm road passability.
                  </p>
                </div>
              )}

              <div className="command-card p-4 space-y-3 max-h-[380px] overflow-y-auto">
                <h2 className="text-sm font-semibold text-white">
                  Candidate Routes ({evaluation?.candidates.length || 0})
                </h2>

                {!evaluation ? (
                  <p className="text-xs text-slate-400">
                    Select a warehouse and destination, then click Evaluate Candidate Routes.
                  </p>
                ) : (
                  evaluation.candidates.map((c, idx) => (
                    <div
                      key={c.route_id}
                      className="rounded-lg border border-slate-800 bg-navy-950/80 p-3 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-white">
                            {idx === 0 ? 'Recommended: ' : 'Alternative: '}
                            {c.label}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {c.distance_km} km • ~{c.duration_minutes} mins • Provider: {c.provider}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            c.risk_score >= 65
                              ? 'bg-rose-500/20 text-rose-300'
                              : c.risk_score >= 40
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          Risk {c.risk_score}/100
                        </span>
                      </div>

                      <div className="rounded bg-amber-500/10 border border-amber-500/30 p-2 text-[11px] text-amber-200 flex items-start gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{c.uncertainty_warning}</span>
                      </div>

                      <ul className="space-y-0.5 text-[11px] text-slate-300 list-disc pl-4">
                        {c.risk_factors.map((rf, i) => (
                          <li key={i}>{rf}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <Modal open={hazardOpen} onClose={() => setHazardOpen(false)} title="Submit Road Condition Report">
        <form onSubmit={handleReportHazard} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Road / Bridge / Junction Name</label>
            <input
              required
              value={roadName}
              onChange={(e) => setRoadName(e.target.value)}
              placeholder="Moosarambagh Bridge"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              required
              value={hazLat}
              onChange={(e) => setHazLat(e.target.value)}
              placeholder="Latitude"
              className="input-field"
            />
            <input
              type="number"
              step="any"
              required
              value={hazLng}
              onChange={(e) => setHazLng(e.target.value)}
              placeholder="Longitude"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 items-center">
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as RoadReport['condition'])}
              className="input-field"
            >
              <option value="flooded">Flooded</option>
              <option value="blocked">Blocked</option>
              <option value="damaged">Damaged</option>
              <option value="congested">Congested</option>
              <option value="clear">Clear</option>
            </select>
            <label className="flex items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
              />
              Verified by Authority
            </label>
          </div>
          <textarea
            rows={2}
            value={hazNotes}
            onChange={(e) => setHazNotes(e.target.value)}
            placeholder="Observations..."
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHazardOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Log Road Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
