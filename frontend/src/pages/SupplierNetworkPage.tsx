import React, { useEffect, useState } from 'react';
import { Plus, Building2, Warehouse as WarehouseIcon } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { Delivery, InventoryItem, Supplier } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from '../components/ui/Feedback';

export const SupplierNetworkPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Registration state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [capacityScore, setCapacityScore] = useState('88');
  const [whName, setWhName] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whLat, setWhLat] = useState('17.4200');
  const [whLng, setWhLng] = useState('78.5200');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sups, inv, dels] = await Promise.all([
        apiRequest<Supplier[]>(`/suppliers?scope=${dataMode}`),
        apiRequest<InventoryItem[]>(`/inventory?scope=${dataMode}`),
        apiRequest<Delivery[]>(`/deliveries?scope=${dataMode}`),
      ]);
      setSuppliers(sups);
      setInventory(inv);
      setDeliveries(dels);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier network');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dataMode]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name,
          contact_email: email,
          contact_phone: phone,
          fulfilment_capacity_score: Number(capacityScore),
          warehouse: {
            name: whName,
            address: whAddress,
            latitude: Number(whLat),
            longitude: Number(whLng),
            capacity_units: 12000,
          },
        }),
      });
      setModalOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setWhName('');
      setWhAddress('');
      setSuccess('Supplier & warehouse hub registered.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register supplier');
    }
  };

  const handleFulfilmentResponse = async (deliveryId: string, action: 'accept' | 'reject') => {
    setError(null);
    try {
      if (action === 'reject') {
        await apiRequest(`/deliveries/${deliveryId}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason: 'Supplier unable to fulfil requested allocation' }),
        });
        setSuccess('Fulfilment proposal rejected.');
      } else {
        await apiRequest(`/deliveries/${deliveryId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'preparing', note: 'Supplier accepted & packing supplies' }),
        });
        setSuccess('Fulfilment status updated to Preparing.');
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Supplier Network &amp; Fulfilment</h1>
          <p className="text-xs text-slate-400">
            Compare regional suppliers by stock depth, warehouse locations, and fulfilment capacity.
          </p>
        </div>
        {hasPermission(user?.role, 'manage_suppliers') && (
          <button onClick={() => setModalOpen(true)} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Register Supplier
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading ? (
        <LoadingState />
      ) : suppliers.length === 0 ? (
        <EmptyState
          title="No suppliers registered"
          description="Register a relief supplier and warehouse location to coordinate stock."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {suppliers.map((sup) => {
            const supStock = inventory
              .filter((i) => i.supplier_id === sup.id)
              .reduce((s, i) => s + i.available_quantity, 0);
            const supDeliveries = deliveries.filter((d) => d.supplier_id === sup.id);
            return (
              <div key={sup.id} className="command-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-cyan-500/15 border border-cyan-500/30 p-2.5 text-cyan-300">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-white">{sup.name}</h2>
                        {sup.is_simulated && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                            SIM
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {sup.contact_email} • {sup.contact_phone}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={sup.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center rounded-lg border border-slate-800 bg-navy-950/70 p-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Capacity Score</span>
                    <span className="font-bold text-cyan-300">{sup.fulfilment_capacity_score}/100</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Available Stock</span>
                    <span className="font-bold text-white">{supStock.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Warehouses</span>
                    <span className="font-bold text-white">{sup.warehouses?.length || 0}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Warehouses
                  </p>
                  {(sup.warehouses || []).map((wh) => (
                    <div
                      key={wh.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800/80 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 text-slate-200">
                        <WarehouseIcon className="h-3.5 w-3.5 text-cyan-400" />
                        {wh.name}
                      </span>
                      <span className="text-slate-400">{wh.address}</span>
                    </div>
                  ))}
                </div>

                {supDeliveries.length > 0 && (
                  <div className="border-t border-slate-800 pt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Incoming Fulfilment Orders ({supDeliveries.length})
                    </p>
                    {supDeliveries.slice(0, 3).map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-navy-950/70 p-2 text-xs"
                      >
                        <div>
                          <p className="text-slate-200 font-medium">{d.destination_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {d.items.map((i) => `${i.quantity} ${i.item_name}`).join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={d.status} />
                          {d.status === 'approved' && (
                            <button
                              onClick={() => handleFulfilmentResponse(d.id, 'accept')}
                              className="rounded bg-cyan-600 px-2 py-1 text-[11px] text-white hover:bg-cyan-500"
                            >
                              Prepare
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Relief Supplier">
        <form onSubmit={handleRegister} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Organization Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Hyderabad Medical & Water Trust"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Contact Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Contact Phone</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Fulfilment Capacity Score (0-100)</label>
            <input
              type="number"
              min={0}
              max={100}
              required
              value={capacityScore}
              onChange={(e) => setCapacityScore(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-3">
            <p className="font-semibold text-cyan-300">Primary Warehouse Location</p>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Warehouse Name"
                className="input-field"
              />
              <input
                required
                value={whAddress}
                onChange={(e) => setWhAddress(e.target.value)}
                placeholder="Address"
                className="input-field"
              />
              <input
                type="number"
                step="any"
                required
                value={whLat}
                onChange={(e) => setWhLat(e.target.value)}
                placeholder="Latitude"
                className="input-field"
              />
              <input
                type="number"
                step="any"
                required
                value={whLng}
                onChange={(e) => setWhLng(e.target.value)}
                placeholder="Longitude"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Register Supplier
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
