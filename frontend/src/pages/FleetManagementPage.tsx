import React, { useEffect, useState } from 'react';
import { Plus, Truck, Navigation } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { Vehicle, VehicleStatus } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from '../components/ui/Feedback';

export const FleetManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [vehicleCode, setVehicleCode] = useState('');
  const [vehicleType, setVehicleType] = useState<Vehicle['vehicle_type']>('truck');
  const [capacity, setCapacity] = useState('600');
  const [locationName, setLocationName] = useState('Uppal Staging Yard');
  const [lat, setLat] = useState('17.4018');
  const [lng, setLng] = useState('78.5602');

  const loadVehicles = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<Vehicle[]>(`/vehicles?scope=${dataMode}`);
      setVehicles(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fleet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, [dataMode]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_code: vehicleCode,
          vehicle_type: vehicleType,
          capacity_units: Number(capacity),
          current_location_name: locationName,
          latitude: Number(lat),
          longitude: Number(lng),
          is_location_simulated: true,
        }),
      });
      setModalOpen(false);
      setVehicleCode('');
      setSuccess('Vehicle added to relief fleet.');
      await loadVehicles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add vehicle');
    }
  };

  const handleStatusChange = async (id: string, status: VehicleStatus) => {
    setError(null);
    try {
      await apiRequest(`/vehicles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(`Vehicle status updated to ${status.replace(/_/g, ' ')}.`);
      await loadVehicles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update vehicle');
    }
  };

  const handleSimGpsStep = async (v: Vehicle) => {
    setError(null);
    const nextLat = Number((v.latitude + (Math.random() - 0.5) * 0.012).toFixed(5));
    const nextLng = Number((v.longitude + (Math.random() - 0.5) * 0.012).toFixed(5));
    try {
      await apiRequest(`/vehicles/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ latitude: nextLat, longitude: nextLng }),
      });
      setSuccess(`Updated simulated GPS ping for ${v.vehicle_code} (${nextLat}, ${nextLng}).`);
      await loadVehicles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update GPS');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Fleet Management</h1>
          <p className="text-xs text-slate-400">
            Track vehicle capacity, availability, single-delivery lockouts, and simulated GPS pings.
          </p>
        </div>
        {hasPermission(user?.role, 'manage_fleet') && (
          <button onClick={() => setModalOpen(true)} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading ? (
        <LoadingState />
      ) : vehicles.length === 0 ? (
        <EmptyState title="No vehicles available" description="Register a rescue vehicle to begin." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <div key={v.id} className="command-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg bg-blue-500/15 border border-blue-500/30 p-2 text-blue-300">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-white">{v.vehicle_code}</h2>
                      {v.is_simulated && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                          SIM
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 capitalize">
                      {v.vehicle_type.replace(/_/g, ' ')} • Cap: {v.capacity_units} units
                    </p>
                  </div>
                </div>
                <StatusBadge status={v.status} />
              </div>

              <div className="rounded-lg border border-slate-800 bg-navy-950/70 p-3 text-xs space-y-1">
                <p className="text-slate-200 font-medium">{v.current_location_name}</p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {v.latitude.toFixed(4)}, {v.longitude.toFixed(4)}{' '}
                  {v.is_location_simulated && '(Simulated GPS)'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Assigned Delivery:{' '}
                  <span className="text-slate-200">
                    {v.assigned_delivery_id ? v.assigned_delivery_id.slice(0, 8) + '…' : 'None'}
                  </span>
                </p>
              </div>

              {hasPermission(user?.role, 'manage_fleet') && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <select
                    aria-label={`Status for ${v.vehicle_code}`}
                    value={v.status}
                    onChange={(e) => handleStatusChange(v.id, e.target.value as VehicleStatus)}
                    className="rounded border border-slate-700 bg-navy-950 px-2 py-1 text-xs text-slate-200"
                  >
                    {['available', 'assigned', 'loading', 'in_transit', 'delayed', 'maintenance'].map(
                      (st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, ' ')}
                        </option>
                      )
                    )}
                  </select>

                  <button
                    onClick={() => handleSimGpsStep(v)}
                    className="btn-secondary text-[11px] px-2.5 py-1"
                  >
                    <Navigation className="h-3 w-3" />
                    Ping Sim GPS
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Fleet Vehicle">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Vehicle Code</label>
              <input
                required
                value={vehicleCode}
                onChange={(e) => setVehicleCode(e.target.value)}
                placeholder="RG-TRK-502"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as Vehicle['vehicle_type'])}
                className="input-field"
              >
                <option value="truck">Truck</option>
                <option value="van">Van</option>
                <option value="ambulance">Ambulance</option>
                <option value="boat">Rescue Boat</option>
                <option value="heavy_carrier">Heavy Carrier</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Payload Capacity (units)</label>
              <input
                type="number"
                min={1}
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Staging Location</label>
              <input
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="Latitude"
              className="input-field"
            />
            <input
              type="number"
              step="any"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="Longitude"
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add Vehicle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
