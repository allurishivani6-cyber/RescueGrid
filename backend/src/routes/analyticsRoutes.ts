import { Router } from 'express';
import { db } from '../database/store.js';
import { requireAuth } from '../middleware/auth.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

function parseScope(q: unknown): 'all' | 'live' | 'simulation' {
  if (q === 'live' || q === 'simulation') return q;
  return 'all';
}

analyticsRouter.get('/analytics/overview', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const [incidents, regions, requests, inventory, suppliers, vehicles, deliveries, messages] =
      await Promise.all([
        db.listIncidents(scope),
        db.listAffectedRegions(scope),
        db.listRequests(scope),
        db.listInventory(scope),
        db.listSuppliers(scope),
        db.listVehicles(scope),
        db.listDeliveries(scope),
        db.listAgentMessages(12),
      ]);

    const activeIncidents = incidents.filter((i) => i.status === 'active' || i.status === 'monitoring').length;
    const pendingRequests = requests.filter((r) => !['completed', 'cancelled'].includes(r.status)).length;
    const totalAvailableInventory = inventory.reduce((s, i) => s + i.available_quantity, 0);
    const activeSuppliers = suppliers.filter((s) => s.status !== 'unavailable').length;
    const availableVehicles = vehicles.filter((v) => v.status === 'available').length;
    const activeDeliveries = deliveries.filter((d) =>
      ['approved', 'preparing', 'dispatched', 'in_transit', 'delayed'].includes(d.status)
    ).length;
    const completedDeliveries = deliveries.filter((d) => d.status === 'delivered').length;

    const totalRequestedUnits = requests.reduce(
      (sum, r) => sum + r.items.reduce((isum, it) => isum + it.quantity_requested, 0),
      0
    );
    const totalAllocatedUnits = requests.reduce(
      (sum, r) => sum + r.items.reduce((isum, it) => isum + it.quantity_allocated, 0),
      0
    );

    const severityDistribution = ['critical', 'high', 'medium', 'low'].map((sev) => ({
      name: sev.charAt(0).toUpperCase() + sev.slice(1),
      count: requests.filter((r) => r.priority === sev).length,
    }));

    const categories = [
      'drinking_water',
      'food',
      'medicines',
      'first_aid_kits',
      'blankets',
      'hygiene_kits',
      'emergency_equipment',
    ];

    const supplyDemandAnalytics = categories.map((cat) => {
      const demand = requests.reduce(
        (s, r) =>
          s +
          r.items
            .filter((it) => it.category === cat)
            .reduce((is, it) => is + it.quantity_requested, 0),
        0
      );
      const available = inventory
        .filter((i) => i.category === cat)
        .reduce((s, i) => s + i.available_quantity, 0);
      return {
        category: cat.replace(/_/g, ' '),
        demand,
        available,
      };
    });

    const deliveryStatusSummary = [
      'awaiting_approval',
      'approved',
      'in_transit',
      'delivered',
      'delayed',
    ].map((st) => ({
      status: st.replace(/_/g, ' '),
      count: deliveries.filter((d) => d.status === st).length,
    }));

    sendSuccess(res, {
      scope,
      kpis: {
        activeIncidents,
        affectedRegions: regions.length,
        pendingRequests,
        totalAvailableInventory,
        activeSuppliers,
        availableVehicles,
        activeDeliveries,
        completedDeliveries,
        unfulfilledRequirements: Math.max(0, totalRequestedUnits - totalAllocatedUnits),
      },
      charts: {
        severityDistribution,
        supplyDemandAnalytics,
        deliveryStatusSummary,
      },
      recentActivity: messages,
      operationalSummary: `Tracking ${activeIncidents} active incident(s) across ${regions.length} region(s), with ${pendingRequests} pending request(s), ${totalAvailableInventory} available inventory units, and ${activeDeliveries} active / ${completedDeliveries} completed deliveries.`,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/analytics/reports', async (req, res, next) => {
  try {
    // Strictly separate live vs simulated unless user explicitly filters 'simulation'
    const scope = req.query.scope === 'simulation' ? 'simulation' : 'live';
    const [requests, inventory, suppliers, vehicles, deliveries, regions] = await Promise.all([
      db.listRequests(scope),
      db.listInventory(scope),
      db.listSuppliers(scope),
      db.listVehicles(scope),
      db.listDeliveries(scope),
      db.listAffectedRegions(scope),
    ]);

    const totalDeliveries = deliveries.length;
    const deliveredCount = deliveries.filter((d) => d.status === 'delivered').length;
    const completionRate =
      totalDeliveries > 0 ? Math.round((deliveredCount / totalDeliveries) * 100) : 0;

    const avgEstimatedDuration =
      totalDeliveries > 0
        ? Math.round(
            deliveries.reduce((s, d) => s + d.estimated_duration_minutes, 0) / totalDeliveries
          )
        : 0;

    const supplierPerformance = suppliers.map((s) => {
      const supDeliveries = deliveries.filter((d) => d.supplier_id === s.id);
      const stock = inventory
        .filter((i) => i.supplier_id === s.id)
        .reduce((sum, i) => sum + i.available_quantity, 0);
      return {
        id: s.id,
        name: s.name,
        capacity_score: s.fulfilment_capacity_score,
        available_stock: stock,
        assigned_deliveries: supDeliveries.length,
        completed_deliveries: supDeliveries.filter((d) => d.status === 'delivered').length,
      };
    });

    const vehicleUtilisation = vehicles.map((v) => ({
      vehicle_code: v.vehicle_code,
      vehicle_type: v.vehicle_type,
      capacity_units: v.capacity_units,
      status: v.status,
      utilised: v.status !== 'available' && v.status !== 'maintenance' ? 100 : 0,
    }));

    const regionalShortage = regions.map((reg) => {
      const regReqs = requests.filter(
        (r) => r.region_id === reg.id || r.region_name === reg.name
      );
      const requested = regReqs.reduce(
        (s, r) => s + r.items.reduce((is, it) => is + it.quantity_requested, 0),
        0
      );
      const allocated = regReqs.reduce(
        (s, r) => s + r.items.reduce((is, it) => is + it.quantity_allocated, 0),
        0
      );
      return {
        region: reg.name,
        requested,
        allocated,
        shortage: Math.max(0, requested - allocated),
      };
    });

    sendSuccess(res, {
      scope,
      isSimulatedReport: scope === 'simulation',
      summary: {
        totalRequests: requests.length,
        totalDeliveries,
        deliveredCount,
        completionRate,
        avgFulfilmentMinutes: avgEstimatedDuration,
      },
      supplierPerformance,
      vehicleUtilisation,
      regionalShortage,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/notifications', async (_req, res, next) => {
  try {
    const list = await db.listNotifications();
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

analyticsRouter.patch('/notifications/read-all', async (_req, res, next) => {
  try {
    await db.markAllNotificationsRead();
    sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    await db.markNotificationRead(req.params.id);
    sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});
