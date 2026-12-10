import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import { EmergencyRequest, PriorityLevel, RequestStatus, SupplyCategory } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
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

const PRIORITIES: PriorityLevel[] = ['critical', 'high', 'medium', 'low'];

export const EmergencyRequestsPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode } = useSimulation();
  const [searchParams] = useSearchParams();
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [requesterName, setRequesterName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [regionName, setRegionName] = useState('Hyderabad Central');
  const [latitude, setLatitude] = useState('17.3850');
  const [longitude, setLongitude] = useState('78.4867');
  const [priority, setPriority] = useState<PriorityLevel>('high');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('drinking_water');
  const [itemName, setItemName] = useState('Potable Water Jerrycans (20L)');
  const [qty, setQty] = useState('150');
  const [unit, setUnit] = useState('cans');
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<EmergencyRequest[]>(`/requests?scope=${dataMode}`);
      setRequests(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load emergency requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [dataMode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await apiRequest<EmergencyRequest>('/requests', {
        method: 'POST',
        body: JSON.stringify({
          requester_name: requesterName,
          location_name: locationName,
          region_name: regionName,
          latitude: Number(latitude),
          longitude: Number(longitude),
          priority,
          notes,
          items: [
            {
              category,
              item_name: itemName,
              quantity_requested: Number(qty),
              unit,
            },
          ],
        }),
      });
      setCreateOpen(false);
      setRequesterName('');
      setLocationName('');
      setNotes('');
      setSuccess(
        created.duplicate_of_id
          ? `Request logged at ${created.location_name}, but flagged as a potential duplicate of an existing active request.`
          : `Emergency request logged for ${created.location_name}.`
      );
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create emergency request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: RequestStatus) => {
    setError(null);
    try {
      await apiRequest(`/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(`Request status updated to ${status.replace(/_/g, ' ')}.`);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update request status');
    }
  };

  const filtered = requests.filter((r) => {
    const matchesSearch =
      !search.trim() ||
      r.location_name.toLowerCase().includes(search.toLowerCase()) ||
      r.requester_name.toLowerCase().includes(search.toLowerCase()) ||
      (r.region_name || '').toLowerCase().includes(search.toLowerCase());
    const matchesPriority = priorityFilter === 'all' || r.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Emergency Supply Requests</h1>
          <p className="text-xs text-slate-400">
            Field intake, priority triage, duplicate detection, and fulfilment tracking.
          </p>
        </div>
        {hasPermission(user?.role, 'create_request') && (
          <button onClick={() => setCreateOpen(true)} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            New Emergency Request
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* Filters */}
      <div className="command-card p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by location, region, or requester..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="input-field w-44"
        >
          <option value="all">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No emergency requests match your filter"
          description="Create a new request or adjust the search/simulation data scope."
        />
      ) : (
        <div className="command-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-navy-950/70 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Location &amp; Region</th>
                  <th className="px-4 py-3">Requester</th>
                  <th className="px-4 py-3">Requested Supplies</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-navy-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{req.location_name}</span>
                        {req.is_simulated && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300 border border-amber-500/30">
                            SIM
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {req.region_name || 'General Sector'} ({req.latitude.toFixed(3)},{' '}
                        {req.longitude.toFixed(3)})
                      </p>
                      {req.duplicate_of_id && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300">
                          <AlertTriangle className="h-3 w-3" /> Potential Duplicate Flagged
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{req.requester_name}</td>
                    <td className="px-4 py-3 space-y-1">
                      {req.items.map((it) => (
                        <div key={it.id} className="text-slate-200">
                          <span className="font-medium">{it.item_name}</span>:{' '}
                          <span className="font-mono text-cyan-300">
                            {it.quantity_requested} {it.unit}
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-4 py-3">
                      {hasPermission(user?.role, 'edit_request') ? (
                        <select
                          aria-label={`Update status for ${req.location_name}`}
                          value={req.status}
                          onChange={(e) =>
                            handleStatusChange(req.id, e.target.value as RequestStatus)
                          }
                          className="rounded border border-slate-700 bg-navy-950 px-2 py-1 text-xs text-slate-200"
                        >
                          {[
                            'pending',
                            'analysing',
                            'approved',
                            'assigned',
                            'in_transit',
                            'partially_fulfilled',
                            'completed',
                            'cancelled',
                          ].map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-500">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log New Emergency Supply Request"
        subtitle="Automatically checks proximity for duplicate requests."
      >
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Requester Name</label>
              <input
                required
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Relief Camp Coordinator"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="input-field"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Camp / Delivery Location</label>
              <input
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Moosarambagh Community Shelter"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Affected Region</label>
              <input
                required
                value={regionName}
                onChange={(e) => setRegionName(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Supply Category</label>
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
            <div>
              <label className="block text-slate-300 mb-1">Item Name</label>
              <input
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Quantity Requested</label>
              <input
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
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
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Field Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Create Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
