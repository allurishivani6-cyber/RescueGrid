import { describe, expect, it } from 'vitest';
import { computeDeterministicOptimisation } from '../src/optimisation/allocationEngine.js';
import { assessCandidateRoutes } from '../src/optimisation/routeRiskEngine.js';
import { signDemoToken, verifyDemoToken } from '../src/middleware/auth.js';
import {
  EmergencyRequest,
  InventoryItem,
  RoadReport,
  Supplier,
  Vehicle,
  Warehouse,
} from '../src/types/domain.js';

describe('RescueGrid Deterministic Core Units', () => {
  it('signs and verifies authentication tokens and rejects tampering', () => {
    const token = signDemoToken({
      id: 'user-1',
      email: 'coord@rescuegrid.org',
      full_name: 'Coord',
      role: 'emergency_coordinator',
    });

    const verified = verifyDemoToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe('emergency_coordinator');

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifyDemoToken(tampered)).toBeNull();
  });

  it('computes priority-fairness optimisation without inventing stock or exceeding vehicle capacity', () => {
    const requests: EmergencyRequest[] = [
      {
        id: 'req-low',
        requester_name: 'Ward B',
        location_name: 'Low Priority Zone',
        region_name: 'Region B',
        latitude: 17.45,
        longitude: 78.46,
        priority: 'low',
        status: 'pending',
        is_simulated: false,
        items: [
          {
            id: 'ri-1',
            request_id: 'req-low',
            category: 'drinking_water',
            item_name: 'Water',
            quantity_requested: 200,
            quantity_allocated: 0,
            unit: 'cans',
          },
        ],
        created_at: '2026-01-01T10:00:00Z',
        updated_at: '2026-01-01T10:00:00Z',
      },
      {
        id: 'req-crit',
        requester_name: 'Ward A',
        location_name: 'Critical Zone',
        region_name: 'Region A',
        latitude: 17.37,
        longitude: 78.48,
        priority: 'critical',
        status: 'pending',
        is_simulated: false,
        items: [
          {
            id: 'ri-2',
            request_id: 'req-crit',
            category: 'drinking_water',
            item_name: 'Water',
            quantity_requested: 200,
            quantity_allocated: 0,
            unit: 'cans',
          },
        ],
        created_at: '2026-01-01T10:05:00Z',
        updated_at: '2026-01-01T10:05:00Z',
      },
    ];

    const suppliers: Supplier[] = [
      {
        id: 'sup-1',
        name: 'Sup 1',
        contact_email: 's@test.org',
        contact_phone: '12345',
        status: 'active',
        fulfilment_capacity_score: 90,
        is_simulated: false,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];

    const warehouses: Warehouse[] = [
      {
        id: 'wh-1',
        supplier_id: 'sup-1',
        name: 'Depot 1',
        address: 'Hyd',
        latitude: 17.4,
        longitude: 78.5,
        capacity_units: 5000,
        is_active: true,
        is_simulated: false,
      },
    ];

    const inventory: InventoryItem[] = [
      {
        id: 'inv-1',
        supplier_id: 'sup-1',
        warehouse_id: 'wh-1',
        product_name: 'Water Cans',
        category: 'drinking_water',
        available_quantity: 250,
        reserved_quantity: 0,
        unit: 'cans',
        low_stock_threshold: 50,
        is_simulated: false,
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];

    const vehicles: Vehicle[] = [
      {
        id: 'veh-1',
        vehicle_code: 'TRK-1',
        vehicle_type: 'truck',
        capacity_units: 300,
        status: 'available',
        current_location_name: 'Depot 1',
        latitude: 17.4,
        longitude: 78.5,
        assigned_delivery_id: null,
        is_location_simulated: true,
        is_simulated: false,
        last_location_update: '2026-01-01T00:00:00Z',
      },
      {
        id: 'veh-2',
        vehicle_code: 'VAN-2',
        vehicle_type: 'van',
        capacity_units: 200,
        status: 'available',
        current_location_name: 'Depot 1',
        latitude: 17.4,
        longitude: 78.5,
        assigned_delivery_id: null,
        is_location_simulated: true,
        is_simulated: false,
        last_location_update: '2026-01-01T00:00:00Z',
      },
    ];

    const result = computeDeterministicOptimisation({
      requests,
      inventory,
      suppliers,
      warehouses,
      vehicles,
      roadReports: [],
    });

    expect(result.total_requested_quantity).toBe(400);
    expect(result.total_available_quantity).toBe(250);
    expect(result.total_allocated_quantity).toBe(250); // Never exceeds real inventory
    expect(result.total_remaining_shortage).toBe(150);

    const critAlloc = result.allocations.find((a) => a.request_id === 'req-crit');
    const lowAlloc = result.allocations.find((a) => a.request_id === 'req-low');
    expect(critAlloc?.allocated_quantity).toBe(200); // Critical fulfilled first
    expect(lowAlloc?.allocated_quantity).toBe(50); // Partial fulfilment for remaining stock
  });

  it('assesses candidate routes with risk scores and explicit uncertainty warnings', async () => {
    const roadReports: RoadReport[] = [
      {
        id: 'rr-1',
        road_name: 'Musi Low Bridge',
        latitude: 17.386,
        longitude: 78.523,
        condition: 'blocked',
        verified: true,
        source: 'Traffic Authority',
        is_simulated: false,
        reported_at: new Date().toISOString(),
      },
    ];

    const candidates = await assessCandidateRoutes({
      originLat: 17.4018,
      originLng: 78.5602,
      destLat: 17.3728,
      destLng: 78.4875,
      roadReports,
      skipExternalRouting: true,
    });

    expect(candidates.length).toBeGreaterThanOrEqual(2);
    for (const c of candidates) {
      expect(c.risk_score).toBeGreaterThanOrEqual(10);
      expect(c.risk_score).toBeLessThanOrEqual(99);
      expect(c.uncertainty_warning.toLowerCase()).toContain('uncertainty');
      expect(c.uncertainty_warning.toLowerCase()).not.toContain('route is safe');
      expect(c.uncertainty_warning.length).toBeGreaterThan(20);
    }
  });
});
