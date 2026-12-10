import React, { useEffect, useState } from 'react';
import { RefreshCw, Layers, MapPin, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import {
  AffectedRegion,
  Delivery,
  EmergencyRequest,
  Incident,
  RoadReport,
  Supplier,
  Vehicle,
  Warehouse,
} from '../types';
import {
  DisasterMapCanvas,
  MapSelectedMarker,
} from '../components/map/DisasterMapCanvas';
import { ErrorBanner, LoadingState } from '../components/ui/Feedback';
import { StatusBadge } from '../components/ui/StatusBadge';

export const LiveDisasterMapPage: React.FC = () => {
  const { dataMode } = useSimulation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [regions, setRegions] = useState<AffectedRegion[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [roadReports, setRoadReports] = useState<RoadReport[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [selected, setSelected] = useState<MapSelectedMarker | null>(null);

  const [filters, setFilters] = useState({
    incidents: true,
    suppliers: true,
    vehicles: true,
    requests: true,
    routes: true,
  });

  const loadMapData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [incData, supList, vehList, reqList, rrList, delList] = await Promise.all([
        apiRequest<{ incidents: Incident[]; regions: AffectedRegion[] }>(
          `/incidents?scope=${dataMode}`
        ),
        apiRequest<Supplier[]>(`/suppliers?scope=${dataMode}`),
        apiRequest<Vehicle[]>(`/vehicles?scope=${dataMode}`),
        apiRequest<EmergencyRequest[]>(`/requests?scope=${dataMode}`),
        apiRequest<RoadReport[]>(`/road-reports?scope=${dataMode}`),
        apiRequest<Delivery[]>(`/deliveries?scope=${dataMode}`),
      ]);

      setIncidents(incData.incidents);
      setRegions(incData.regions);
      setWarehouses(supList.flatMap((s) => s.warehouses || []));
      setVehicles(vehList);
      setRequests(reqList);
      setRoadReports(rrList);
      setDeliveries(delList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load disaster map telemetry');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMapData();
    const timer = setInterval(loadMapData, 20000);
    return () => clearInterval(timer);
  }, [dataMode]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Live Disaster &amp; Logistics Map</h1>
          <p className="text-xs text-slate-400">
            Geospatial situational awareness across incidents, relief hubs, simulated GPS fleet, and hazard reports.
          </p>
        </div>
        <button onClick={loadMapData} className="btn-secondary text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Telemetry
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadMapData} />}

      {/* Layer Filters */}
      <div className="command-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-slate-400 mr-1">
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            Layers:
          </span>
          {(
            [
              ['incidents', 'Incidents & Zones', 'bg-rose-500'],
              ['suppliers', 'Warehouses', 'bg-cyan-500'],
              ['requests', 'Requests', 'bg-amber-500'],
              ['vehicles', 'Fleet (Sim GPS)', 'bg-blue-500'],
              ['routes', 'Routes & Hazards', 'bg-teal-400'],
            ] as const
          ).map(([key, label, dot]) => (
            <button
              key={key}
              onClick={() => setFilters((f) => ({ ...f, [key]: !f[key] }))}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-colors ${
                filters[key]
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-slate-100'
                  : 'border-slate-800 bg-navy-950 text-slate-500'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${dot}`} />
              {label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-amber-300 flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5" />
          Simulated GPS &amp; manual road reports are explicitly labelled.
        </span>
      </div>

      {loading ? (
        <LoadingState message="Rendering geospatial layers..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3">
            <DisasterMapCanvas
              incidents={incidents}
              regions={regions}
              warehouses={warehouses}
              vehicles={vehicles}
              requests={requests}
              roadReports={roadReports}
              deliveries={deliveries}
              filters={filters}
              heightClass="h-[560px]"
              onSelectMarker={setSelected}
            />
          </div>

          {/* Marker Inspector Panel */}
          <div className="command-card p-4 flex flex-col justify-between space-y-4">
            {selected ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">
                      {selected.kind.replace(/_/g, ' ')}
                    </span>
                    <h2 className="text-sm font-bold text-white mt-0.5">{selected.title}</h2>
                    {selected.subtitle && (
                      <p className="text-xs text-slate-400 mt-0.5">{selected.subtitle}</p>
                    )}
                  </div>
                  {selected.isSimulated && <StatusBadge status="simulated" />}
                </div>
                <div className="border-t border-slate-800 pt-3 space-y-2">
                  {Object.entries(selected.details).map(([k, v]) => (
                    <div key={k} className="text-xs">
                      <span className="text-slate-500 block">{k}</span>
                      <span className="text-slate-200 font-medium">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-12 text-slate-400 space-y-2">
                <MapPin className="h-7 w-7 text-cyan-400/70" />
                <p className="text-xs font-medium text-slate-200">Select Any Map Marker</p>
                <p className="text-[11px] text-slate-500">
                  Click an incident zone, warehouse, request pin, vehicle, or route polyline to inspect telemetry.
                </p>
              </div>
            )}

            <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Incidents / Zones</span>
                <span className="text-slate-200 font-semibold">
                  {incidents.length} / {regions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Warehouses</span>
                <span className="text-slate-200 font-semibold">{warehouses.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Active Requests</span>
                <span className="text-slate-200 font-semibold">{requests.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Tracked Fleet</span>
                <span className="text-slate-200 font-semibold">{vehicles.length}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
