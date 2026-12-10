import {
  EmergencyRequest,
  InventoryItem,
  OptimisationAllocation,
  PriorityLevel,
  RoadReport,
  Supplier,
  Vehicle,
  Warehouse,
} from '../types/domain.js';
import { haversineKm } from '../utils/geo.js';
import { pointToSegmentDistanceKm } from '../utils/geo.js';

export interface OptimisationInput {
  requests: EmergencyRequest[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  roadReports: RoadReport[];
}

export interface DeterministicOptimisationOutput {
  total_requested_quantity: number;
  total_available_quantity: number;
  total_allocated_quantity: number;
  total_remaining_shortage: number;
  allocations: OptimisationAllocation[];
}

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function estimateSegmentRisk(
  wLat: number,
  wLng: number,
  rLat: number,
  rLng: number,
  roadReports: RoadReport[]
): number {
  let risk = 20;
  for (const report of roadReports) {
    const dist = pointToSegmentDistanceKm(report.latitude, report.longitude, wLat, wLng, rLat, rLng);
    if (dist <= 2.5) {
      if (report.condition === 'blocked') risk += report.verified ? 45 : 22;
      else if (report.condition === 'flooded' || report.condition === 'damaged')
        risk += report.verified ? 30 : 15;
      else if (report.condition === 'congested') risk += 8;
    }
  }
  return Math.min(98, risk);
}

/**
 * Deterministic multi-request allocation engine.
 * - Strictly respects actual available_quantity and vehicle capacity_units (never invents supply/fleet).
 * - Prevents double allocation via working stock/vehicle clones.
 * - Balances priority urgency with regional fairness via round-robin pass across regions per priority tier.
 */
export function computeDeterministicOptimisation(
  input: OptimisationInput
): DeterministicOptimisationOutput {
  const activeRequests = input.requests.filter(
    (r) => !['completed', 'cancelled'].includes(r.status) && !r.duplicate_of_id
  );

  // Clone working inventory & vehicle state so we never mutate or double-allocate
  const stockPool = new Map<string, number>();
  for (const item of input.inventory) {
    const supplier = input.suppliers.find((s) => s.id === item.supplier_id);
    if (supplier && supplier.status === 'unavailable') continue;
    stockPool.set(item.id, Math.max(0, item.available_quantity));
  }

  const availableVehicles = input.vehicles
    .filter((v) => v.status === 'available' && !v.assigned_delivery_id)
    .map((v) => ({ ...v, remainingCapacity: v.capacity_units, reservedForRequest: null as string | null }));

  const totalAvailableQuantity = Array.from(stockPool.values()).reduce((sum, q) => sum + q, 0);

  // Order requests by priority tier, then oldest first, interleaving distinct regions for fairness
  const sortedByTier = [...activeRequests].sort((a, b) => {
    const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (pDiff !== 0) return pDiff;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  // Fair round-robin ordering across regions within the same priority tier
  const orderedRequests: EmergencyRequest[] = [];
  const tiers: PriorityLevel[] = ['critical', 'high', 'medium', 'low'];
  for (const tier of tiers) {
    const tierReqs = sortedByTier.filter((r) => r.priority === tier);
    const byRegion = new Map<string, EmergencyRequest[]>();
    for (const r of tierReqs) {
      const key = r.region_id || r.region_name || r.location_name;
      const list = byRegion.get(key) || [];
      list.push(r);
      byRegion.set(key, list);
    }
    let added = true;
    while (added) {
      added = false;
      for (const [, list] of byRegion) {
        const next = list.shift();
        if (next) {
          orderedRequests.push(next);
          added = true;
        }
      }
    }
  }

  const allocations: OptimisationAllocation[] = [];
  let totalRequested = 0;
  let totalAllocated = 0;

  for (const req of orderedRequests) {
    // Select or reuse one vehicle per request to avoid splitting 1 vehicle across unrelated requests
    let assignedVehicle = availableVehicles.find((v) => v.reservedForRequest === req.id);

    for (const reqItem of req.items) {
      const remainingNeed = Math.max(0, reqItem.quantity_requested - reqItem.quantity_allocated);
      if (remainingNeed === 0) continue;
      totalRequested += remainingNeed;

      // Find candidate inventory items matching category
      const candidates = input.inventory
        .filter((inv) => inv.category === reqItem.category && (stockPool.get(inv.id) ?? 0) > 0)
        .map((inv) => {
          const wh = input.warehouses.find((w) => w.id === inv.warehouse_id);
          const sup = input.suppliers.find((s) => s.id === inv.supplier_id);
          const distKm = wh
            ? haversineKm(wh.latitude, wh.longitude, req.latitude, req.longitude)
            : 25;
          const risk = wh
            ? estimateSegmentRisk(wh.latitude, wh.longitude, req.latitude, req.longitude, input.roadReports)
            : 50;
          const supScore = sup?.fulfilment_capacity_score ?? 75;
          // Lower score is better: distance + route risk penalty - supplier reliability bonus
          const compositeScore = distKm * 1.8 + risk * 0.7 - supScore * 0.15;
          return { inv, wh, sup, distKm, risk, compositeScore };
        })
        .sort((a, b) => a.compositeScore - b.compositeScore);

      let needed = remainingNeed;

      if (candidates.length === 0) {
        allocations.push({
          request_id: req.id,
          region_name: req.region_name || req.location_name,
          priority: req.priority,
          category: reqItem.category,
          item_name: reqItem.item_name,
          requested_quantity: remainingNeed,
          allocated_quantity: 0,
          remaining_shortage: remainingNeed,
          supplier_id: null,
          supplier_name: null,
          warehouse_id: null,
          warehouse_name: null,
          inventory_item_id: null,
          vehicle_id: null,
          vehicle_code: null,
          distance_km: 0,
          route_risk_score: 50,
          explanation: `Shortage: No available ${reqItem.category.replace(/_/g, ' ')} inventory in active regional warehouses.`,
        });
        continue;
      }

      for (const cand of candidates) {
        if (needed <= 0) break;
        const availableStock = stockPool.get(cand.inv.id) ?? 0;
        if (availableStock <= 0) continue;

        if (!assignedVehicle) {
          // Pick best available vehicle closest to warehouse with capacity
          const freeVehicles = availableVehicles
            .filter((v) => v.reservedForRequest === null && v.remainingCapacity > 0)
            .sort((a, b) => {
              const dA = cand.wh
                ? haversineKm(a.latitude, a.longitude, cand.wh.latitude, cand.wh.longitude)
                : 10;
              const dB = cand.wh
                ? haversineKm(b.latitude, b.longitude, cand.wh.latitude, cand.wh.longitude)
                : 10;
              return dA - dB || b.remainingCapacity - a.remainingCapacity;
            });
          if (freeVehicles.length > 0) {
            assignedVehicle = freeVehicles[0];
            assignedVehicle.reservedForRequest = req.id;
          }
        }

        const vehicleCap = assignedVehicle ? assignedVehicle.remainingCapacity : 0;
        if (vehicleCap <= 0) {
          break;
        }

        const allocQty = Math.min(needed, availableStock, vehicleCap);
        if (allocQty <= 0) continue;

        stockPool.set(cand.inv.id, availableStock - allocQty);
        if (assignedVehicle) assignedVehicle.remainingCapacity -= allocQty;
        needed -= allocQty;
        totalAllocated += allocQty;

        allocations.push({
          request_id: req.id,
          region_name: req.region_name || req.location_name,
          priority: req.priority,
          category: reqItem.category,
          item_name: cand.inv.product_name,
          requested_quantity: remainingNeed,
          allocated_quantity: allocQty,
          remaining_shortage: needed,
          supplier_id: cand.inv.supplier_id,
          supplier_name: cand.sup?.name || cand.inv.supplier_name || 'Regional Supplier',
          warehouse_id: cand.inv.warehouse_id,
          warehouse_name: cand.wh?.name || cand.inv.warehouse_name || 'Warehouse',
          inventory_item_id: cand.inv.id,
          vehicle_id: assignedVehicle?.id ?? null,
          vehicle_code: assignedVehicle?.vehicle_code ?? null,
          distance_km: cand.distKm,
          route_risk_score: cand.risk,
          explanation: `Allocated ${allocQty} ${cand.inv.unit} from ${
            cand.wh?.name || 'depot'
          } (${cand.distKm} km, route risk ${cand.risk}/100) using ${
            assignedVehicle?.vehicle_code || 'unassigned vehicle'
          } for ${req.priority.toUpperCase()} priority request.`,
        });
      }

      if (needed > 0 && needed === remainingNeed) {
        allocations.push({
          request_id: req.id,
          region_name: req.region_name || req.location_name,
          priority: req.priority,
          category: reqItem.category,
          item_name: reqItem.item_name,
          requested_quantity: remainingNeed,
          allocated_quantity: 0,
          remaining_shortage: remainingNeed,
          supplier_id: null,
          supplier_name: null,
          warehouse_id: null,
          warehouse_name: null,
          inventory_item_id: null,
          vehicle_id: null,
          vehicle_code: null,
          distance_km: 0,
          route_risk_score: 50,
          explanation: `Unfulfilled (${remainingNeed} ${reqItem.unit}): No available vehicle capacity remaining to transport supplies.`,
        });
      }
    }
  }

  return {
    total_requested_quantity: totalRequested,
    total_available_quantity: totalAvailableQuantity,
    total_allocated_quantity: totalAllocated,
    total_remaining_shortage: Math.max(0, totalRequested - totalAllocated),
    allocations,
  };
}
