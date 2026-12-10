import React, { useEffect, useState } from 'react';
import { Plus, Search, AlertTriangle, Trash2, Lock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { InventoryItem, Supplier, SupplyCategory } from '../types';
import { Modal } from '../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from '../components/ui/Feedback';

const CATEGORIES: SupplyCategory[] = [
  'drinking_water',
  'food',
  'medicines',
  'first_aid_kits',
  'blankets',
  'hygiene_kits',
  'emergency_equipment',
];

export const SupplyInventoryPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Add item form
  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('drinking_water');
  const [availableQty, setAvailableQty] = useState('250');
  const [unit, setUnit] = useState('units');
  const [threshold, setThreshold] = useState('50');
  const [expiryDate, setExpiryDate] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [inv, sups] = await Promise.all([
        apiRequest<InventoryItem[]>(`/inventory?scope=${dataMode}`),
        apiRequest<Supplier[]>(`/suppliers?scope=${dataMode}`),
      ]);
      setItems(inv);
      setSuppliers(sups);
      if (sups.length > 0 && !supplierId) {
        setSupplierId(sups[0].id);
        setWarehouseId(sups[0].warehouses?.[0]?.id || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dataMode]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/inventory', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: supplierId,
          warehouse_id: warehouseId,
          product_name: productName,
          category,
          available_quantity: Number(availableQty),
          unit,
          low_stock_threshold: Number(threshold),
          expiry_date: expiryDate || null,
        }),
      });
      setModalOpen(false);
      setProductName('');
      setSuccess('Inventory item added to warehouse ledger.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add inventory');
    }
  };

  const handleAdjustStock = async (item: InventoryItem, delta: number) => {
    setError(null);
    const nextQty = Math.max(0, item.available_quantity + delta);
    try {
      await apiRequest(`/inventory/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ available_quantity: nextQty }),
      });
      setSuccess(`Updated ${item.product_name} available stock to ${nextQty}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock');
    }
  };

  const handleReserveTest = async (item: InventoryItem) => {
    setError(null);
    try {
      await apiRequest(`/inventory/${item.id}/reserve`, {
        method: 'POST',
        body: JSON.stringify({ quantity: 10 }),
      });
      setSuccess(`Atomically reserved 10 ${item.unit} of ${item.product_name}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Atomic reservation rejected');
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    setError(null);
    try {
      await apiRequest(`/inventory/${item.id}`, { method: 'DELETE' });
      setSuccess(`Removed ${item.product_name}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove inventory');
    }
  };

  const filtered = items.filter((item) => {
    const matchSearch =
      !search.trim() ||
      item.product_name.toLowerCase().includes(search.toLowerCase()) ||
      (item.warehouse_name || '').toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const lowStockCount = items.filter((i) => i.available_quantity <= i.low_stock_threshold).length;
  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Supply &amp; Inventory Ledger</h1>
          <p className="text-xs text-slate-400">
            Atomic stock tracking preventing overselling or double allocation across relief hubs.
          </p>
        </div>
        {hasPermission(user?.role, 'manage_inventory') && (
          <button onClick={() => setModalOpen(true)} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Add Inventory Item
          </button>
        )}
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            <strong>{lowStockCount} inventory SKU(s)</strong> are at or below their low-stock warning threshold.
          </span>
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="command-card p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU or warehouse..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field w-48"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No inventory records found"
          description="Add stock or change category/simulation scope filters."
        />
      ) : (
        <div className="command-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-navy-950/70 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Warehouse / Supplier</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Reserved</th>
                  <th className="px-4 py-3">Expiry</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filtered.map((item) => {
                  const isLow = item.available_quantity <= item.low_stock_threshold;
                  return (
                    <tr key={item.id} className="hover:bg-navy-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{item.product_name}</span>
                          {item.is_simulated && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                              SIM
                            </span>
                          )}
                        </div>
                        {isLow && (
                          <span className="text-[10px] text-amber-400 font-medium">
                            Low stock warning (≤ {item.low_stock_threshold})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {item.category.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-200">{item.warehouse_name || item.warehouse_id}</p>
                        <p className="text-[11px] text-slate-400">{item.supplier_name}</p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-cyan-300">
                        {item.available_quantity} {item.unit}
                      </td>
                      <td className="px-4 py-3 font-mono text-amber-300">
                        {item.reserved_quantity} {item.unit}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {item.expiry_date || 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {hasPermission(user?.role, 'manage_inventory') && (
                            <>
                              <button
                                onClick={() => handleAdjustStock(item, 50)}
                                className="rounded bg-navy-800 border border-slate-700 px-2 py-1 hover:bg-navy-700"
                              >
                                +50
                              </button>
                              <button
                                onClick={() => handleReserveTest(item)}
                                title="Atomic reserve 10 units"
                                className="rounded bg-cyan-500/15 border border-cyan-500/30 px-2 py-1 text-cyan-300 hover:bg-cyan-500/25 inline-flex items-center gap-1"
                              >
                                <Lock className="h-3 w-3" /> Reserve 10
                              </button>
                            </>
                          )}
                          {hasPermission(user?.role, 'delete_inventory') && (
                            <button
                              onClick={() => handleDelete(item)}
                              className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Supply Inventory">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Supplier</label>
              <select
                required
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  const sup = suppliers.find((s) => s.id === e.target.value);
                  setWarehouseId(sup?.warehouses?.[0]?.id || '');
                }}
                className="input-field"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Warehouse</label>
              <select
                required
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="input-field"
              >
                {(selectedSupplier?.warehouses || []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Product Name</label>
              <input
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Clean Water Pouches (Box)"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupplyCategory)}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Quantity</label>
              <input
                type="number"
                min={0}
                required
                value={availableQty}
                onChange={(e) => setAvailableQty(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Unit</label>
              <input
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Low Threshold</label>
              <input
                type="number"
                min={0}
                required
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Expiry Date (Optional)</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Inventory
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
