import React from 'react';
import {
  MapContainer,
  TileLayer,
  Circle,
  CircleMarker,
  Polyline,
  Popup,
} from 'react-leaflet';
import {
  AffectedRegion,
  Delivery,
  EmergencyRequest,
  Incident,
  RoadReport,
  RouteCandidate,
  Vehicle,
  Warehouse,
} from '../../types';

export interface MapSelectedMarker {
  kind: 'incident' | 'region' | 'warehouse' | 'vehicle' | 'request' | 'road_report' | 'route';
  title: string;
  subtitle?: string;
  isSimulated?: boolean;
  details: Record<string, string | number | boolean>;
}

interface DisasterMapCanvasProps {
  incidents?: Incident[];
  regions?: AffectedRegion[];
  warehouses?: Warehouse[];
  vehicles?: Vehicle[];
  requests?: EmergencyRequest[];
  roadReports?: RoadReport[];
  deliveries?: Delivery[];
  candidateRoutes?: RouteCandidate[];
  filters?: {
    incidents: boolean;
    suppliers: boolean;
    vehicles: boolean;
    requests: boolean;
    routes: boolean;
  };
  heightClass?: string;
  onSelectMarker?: (item: MapSelectedMarker) => void;
}

const TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export const DisasterMapCanvas: React.FC<DisasterMapCanvasProps> = ({
  incidents = [],
  regions = [],
  warehouses = [],
  vehicles = [],
  requests = [],
  roadReports = [],
  deliveries = [],
  candidateRoutes = [],
  filters = { incidents: true, suppliers: true, vehicles: true, requests: true, routes: true },
  heightClass = 'h-[520px]',
  onSelectMarker,
}) => {
  const center: [number, number] = [17.385, 78.4867]; // Hyderabad command center default

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800 relative z-0`}>
      <MapContainer center={center} zoom={11} className="w-full h-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url={TILE_URL}
        />

        {/* Affected Regions */}
        {filters.incidents &&
          regions.map((reg) => (
            <Circle
              key={`reg-${reg.id}`}
              center={[reg.latitude, reg.longitude]}
              radius={reg.radius_km * 1000}
              pathOptions={{
                color: reg.severity === 'critical' ? '#f43f5e' : '#f59e0b',
                fillColor: reg.severity === 'critical' ? '#f43f5e' : '#f59e0b',
                fillOpacity: 0.14,
                weight: 1.5,
                dashArray: reg.is_simulated ? '6 4' : undefined,
              }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'region',
                    title: reg.name,
                    subtitle: `Affected Region (${reg.severity.toUpperCase()})`,
                    isSimulated: reg.is_simulated,
                    details: {
                      District: reg.district || 'Hyderabad',
                      Population: reg.population_affected.toLocaleString(),
                      Radius: `${reg.radius_km} km`,
                      WeatherRisk: reg.weather_risk_level || 'unknown',
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold">{reg.name}</p>
                  <p className="text-slate-300">
                    Pop. affected: {reg.population_affected.toLocaleString()}
                  </p>
                </div>
              </Popup>
            </Circle>
          ))}

        {/* Incidents */}
        {filters.incidents &&
          incidents.map((inc) => (
            <CircleMarker
              key={`inc-${inc.id}`}
              center={[inc.latitude, inc.longitude]}
              radius={10}
              pathOptions={{ color: '#fb7185', fillColor: '#e11d48', fillOpacity: 0.85, weight: 2 }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'incident',
                    title: inc.title,
                    subtitle: `${inc.disaster_type} • ${inc.severity.toUpperCase()}`,
                    isSimulated: inc.is_simulated,
                    details: {
                      Status: inc.status,
                      Coordinates: `${inc.latitude.toFixed(4)}, ${inc.longitude.toFixed(4)}`,
                      Description: inc.description || 'Active response incident',
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold text-rose-300">{inc.title}</p>
                  <p>{inc.disaster_type}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Warehouses / Suppliers */}
        {filters.suppliers &&
          warehouses.map((wh) => (
            <CircleMarker
              key={`wh-${wh.id}`}
              center={[wh.latitude, wh.longitude]}
              radius={8}
              pathOptions={{ color: '#22d3ee', fillColor: '#0891b2', fillOpacity: 0.9, weight: 2 }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'warehouse',
                    title: wh.name,
                    subtitle: 'Supplier Relief Warehouse',
                    isSimulated: wh.is_simulated,
                    details: {
                      Address: wh.address,
                      Capacity: `${wh.capacity_units.toLocaleString()} units`,
                      Active: wh.is_active ? 'Yes' : 'No',
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold text-cyan-300">{wh.name}</p>
                  <p>{wh.address}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Emergency Requests / Relief Destinations */}
        {filters.requests &&
          requests.map((req) => (
            <CircleMarker
              key={`req-${req.id}`}
              center={[req.latitude, req.longitude]}
              radius={7}
              pathOptions={{ color: '#fbbf24', fillColor: '#d97706', fillOpacity: 0.9, weight: 2 }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'request',
                    title: req.location_name,
                    subtitle: `Request (${req.priority.toUpperCase()}) • ${req.status.replace(/_/g, ' ')}`,
                    isSimulated: req.is_simulated,
                    details: {
                      Requester: req.requester_name,
                      Region: req.region_name || 'Unassigned',
                      LineItems: req.items
                        .map((it) => `${it.item_name}: ${it.quantity_requested} ${it.unit}`)
                        .join('; '),
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold text-amber-300">{req.location_name}</p>
                  <p>Priority: {req.priority.toUpperCase()}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Vehicles */}
        {filters.vehicles &&
          vehicles.map((veh) => (
            <CircleMarker
              key={`veh-${veh.id}`}
              center={[veh.latitude, veh.longitude]}
              radius={6}
              pathOptions={{ color: '#60a5fa', fillColor: '#2563eb', fillOpacity: 0.95, weight: 2 }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'vehicle',
                    title: `${veh.vehicle_code} (${veh.vehicle_type})`,
                    subtitle: `Fleet Status: ${veh.status.replace(/_/g, ' ')}`,
                    isSimulated: veh.is_simulated || veh.is_location_simulated,
                    details: {
                      Location: veh.current_location_name,
                      Capacity: `${veh.capacity_units} units`,
                      TelemetrySource: veh.is_location_simulated
                        ? 'Simulated GPS Staging'
                        : 'Operator Check-In',
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold text-blue-300">{veh.vehicle_code}</p>
                  <p>{veh.current_location_name}</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Road Reports / Closures */}
        {filters.routes &&
          roadReports.map((rr) => (
            <CircleMarker
              key={`road-${rr.id}`}
              center={[rr.latitude, rr.longitude]}
              radius={6}
              pathOptions={{
                color: rr.condition === 'clear' ? '#34d399' : '#f97316',
                fillColor: rr.condition === 'clear' ? '#10b981' : '#ea580c',
                fillOpacity: 0.9,
                weight: 2,
              }}
              eventHandlers={{
                click: () =>
                  onSelectMarker?.({
                    kind: 'road_report',
                    title: rr.road_name,
                    subtitle: `Road ${rr.condition.toUpperCase()} • ${
                      rr.verified ? 'Verified' : 'Unverified'
                    }`,
                    isSimulated: rr.is_simulated,
                    details: {
                      Source: rr.source,
                      Notes: rr.notes || 'None',
                      Verified: rr.verified ? 'Yes' : 'Unverified (Field Check Needed)',
                    },
                  }),
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold">{rr.road_name}</p>
                  <p>
                    {rr.condition.toUpperCase()} ({rr.verified ? 'Verified' : 'Unverified'})
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Active Delivery Routes */}
        {filters.routes &&
          deliveries
            .filter((d) => d.route_coordinates && d.route_coordinates.length >= 2)
            .map((del) => (
              <Polyline
                key={`del-route-${del.id}`}
                positions={del.route_coordinates || []}
                pathOptions={{
                  color: del.status === 'awaiting_approval' ? '#a78bfa' : '#2dd4bf',
                  weight: 3,
                  dashArray: del.status === 'awaiting_approval' ? '6 6' : undefined,
                  opacity: 0.85,
                }}
                eventHandlers={{
                  click: () =>
                    onSelectMarker?.({
                      kind: 'route',
                      title: `${del.origin_name} → ${del.destination_name}`,
                      subtitle: `Delivery (${del.status.replace(/_/g, ' ')})`,
                      isSimulated: del.is_simulated,
                      details: {
                        Distance: `${del.distance_km} km`,
                        Duration: `${del.estimated_duration_minutes} mins`,
                        RiskScore: `${del.route_risk_score}/100`,
                        Vehicle: del.vehicle_code || 'Unassigned',
                      },
                    }),
                }}
              />
            ))}

        {/* Candidate Evaluated Routes */}
        {filters.routes &&
          candidateRoutes.map((cand, idx) => (
            <Polyline
              key={`cand-${cand.route_id}`}
              positions={cand.coordinates}
              pathOptions={{
                color: idx === 0 ? '#22d3ee' : '#94a3b8',
                weight: idx === 0 ? 4 : 2.5,
                dashArray: idx === 0 ? undefined : '5 5',
                opacity: idx === 0 ? 0.95 : 0.7,
              }}
            />
          ))}
      </MapContainer>
    </div>
  );
};
