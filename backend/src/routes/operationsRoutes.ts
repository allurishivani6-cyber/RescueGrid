import { Router } from 'express';
import { db } from '../database/store.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import {
  CreateIncidentSchema,
  CreateInventorySchema,
  CreateRequestSchema,
  CreateRoadReportSchema,
  CreateSupplierSchema,
  CreateVehicleSchema,
  CreateWarehouseSchema,
  ReserveInventorySchema,
  UpdateDeliveryStatusSchema,
  UpdateInventorySchema,
  UpdateRequestSchema,
  UpdateVehicleSchema,
} from '../validators/schemas.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { haversineKm } from '../utils/geo.js';
import { ConflictError } from '../utils/errors.js';

export const operationsRouter = Router();

operationsRouter.use(requireAuth);

function parseScope(q: unknown): 'all' | 'live' | 'simulation' {
  if (q === 'live' || q === 'simulation') return q;
  return 'all';
}

// ---------- INCIDENTS & REGIONS ----------
operationsRouter.get('/incidents', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const [incidents, regions] = await Promise.all([
      db.listIncidents(scope),
      db.listAffectedRegions(scope),
    ]);
    sendSuccess(res, { incidents, regions });
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/incidents',
  requireRoles('super_admin', 'emergency_coordinator'),
  validateBody(CreateIncidentSchema),
  async (req, res, next) => {
    try {
      const incident = await db.createIncident({
        ...req.body,
        status: 'active',
        simulation_session_id: null,
      });
      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'INCIDENT_CREATED',
        entity_type: 'incident',
        entity_id: incident.id,
        details: { title: incident.title, severity: incident.severity },
        is_simulated: incident.is_simulated,
      });
      sendSuccess(res, incident, 201);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- EMERGENCY REQUESTS ----------
operationsRouter.get('/requests', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const list = await db.listRequests(scope);
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/requests',
  requireRoles('super_admin', 'emergency_coordinator', 'relief_volunteer'),
  validateBody(CreateRequestSchema),
  async (req, res, next) => {
    try {
      const existing = await db.listRequests(req.body.is_simulated ? 'simulation' : 'live');
      const potentialDup = existing.find(
        (r) =>
          !['completed', 'cancelled'].includes(r.status) &&
          haversineKm(r.latitude, r.longitude, req.body.latitude, req.body.longitude) <= 0.4 &&
          r.items.some((it) =>
            req.body.items.some((ni: { category: string }) => ni.category === it.category)
          )
      );

      const created = await db.createRequest({
        ...req.body,
        status: 'pending',
        duplicate_of_id: potentialDup?.id ?? null,
        simulation_session_id: null,
      });

      await db.addNotification({
        type: 'new_request',
        severity: created.priority === 'critical' ? 'critical' : 'info',
        title: `New ${created.priority.toUpperCase()} Emergency Request`,
        message: `${created.location_name}: ${created.items.length} supply line(s) requested.${
          potentialDup ? ' Flagged as potential duplicate.' : ''
        }`,
        is_simulated: created.is_simulated,
        simulation_session_id: null,
      });

      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'REQUEST_CREATED',
        entity_type: 'emergency_request',
        entity_id: created.id,
        details: { location: created.location_name, duplicate_of_id: created.duplicate_of_id },
        is_simulated: created.is_simulated,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/requests/:id',
  requireRoles('super_admin', 'emergency_coordinator'),
  validateBody(UpdateRequestSchema),
  async (req, res, next) => {
    try {
      const updated = await db.updateRequest(String(req.params.id), req.body);
      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'REQUEST_UPDATED',
        entity_type: 'emergency_request',
        entity_id: updated.id,
        details: req.body,
        is_simulated: updated.is_simulated,
      });
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- INVENTORY ----------
operationsRouter.get('/inventory', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const items = await db.listInventory(scope);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/inventory',
  requireRoles('super_admin', 'emergency_coordinator', 'supplier'),
  validateBody(CreateInventorySchema),
  async (req, res, next) => {
    try {
      const item = await db.createInventoryItem({
        ...req.body,
        simulation_session_id: null,
      });
      if (item.available_quantity <= item.low_stock_threshold) {
        await db.addNotification({
          type: 'low_stock',
          severity: 'warning',
          title: 'Low Inventory Warning',
          message: `${item.product_name} added at ${item.available_quantity} ${item.unit} (below threshold ${item.low_stock_threshold}).`,
          is_simulated: item.is_simulated,
          simulation_session_id: null,
        });
      }
      sendSuccess(res, item, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/inventory/:id',
  requireRoles('super_admin', 'emergency_coordinator', 'supplier'),
  validateBody(UpdateInventorySchema),
  async (req, res, next) => {
    try {
      const updated = await db.updateInventoryItem(String(req.params.id), req.body);
      if (updated.available_quantity <= updated.low_stock_threshold) {
        await db.addNotification({
          type: 'low_stock',
          severity: 'warning',
          title: 'Low Stock Alert',
          message: `${updated.product_name} dropped to ${updated.available_quantity} ${updated.unit}.`,
          is_simulated: updated.is_simulated,
          simulation_session_id: null,
        });
      }
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.delete(
  '/inventory/:id',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      await db.deleteInventoryItem(String(req.params.id));
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/inventory/:id/reserve',
  requireRoles('super_admin', 'emergency_coordinator'),
  validateBody(ReserveInventorySchema),
  async (req, res, next) => {
    try {
      const updated = await db.reserveInventoryAtomic(String(req.params.id), req.body.quantity);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/inventory/:id/release',
  requireRoles('super_admin', 'emergency_coordinator'),
  validateBody(ReserveInventorySchema),
  async (req, res, next) => {
    try {
      const updated = await db.releaseInventoryAtomic(String(req.params.id), req.body.quantity);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- SUPPLIERS & WAREHOUSES ----------
operationsRouter.get('/suppliers', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const list = await db.listSuppliers(scope);
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/suppliers',
  requireRoles('super_admin', 'emergency_coordinator', 'supplier'),
  validateBody(CreateSupplierSchema),
  async (req, res, next) => {
    try {
      const { warehouse, ...supplierData } = req.body;
      const created = await db.createSupplier(
        {
          ...supplierData,
          status: 'active',
          is_simulated: false,
          simulation_session_id: null,
        },
        warehouse
      );
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/suppliers/:id/warehouses',
  requireRoles('super_admin', 'emergency_coordinator', 'supplier'),
  validateBody(CreateWarehouseSchema),
  async (req, res, next) => {
    try {
      const wh = await db.addWarehouse(String(req.params.id), req.body);
      sendSuccess(res, wh, 201);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- FLEET VEHICLES ----------
operationsRouter.get('/vehicles', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const list = await db.listVehicles(scope);
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/vehicles',
  requireRoles('super_admin', 'emergency_coordinator', 'logistics_operator'),
  validateBody(CreateVehicleSchema),
  async (req, res, next) => {
    try {
      const created = await db.createVehicle({
        ...req.body,
        is_simulated: false,
        simulation_session_id: null,
      });
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/vehicles/:id',
  requireRoles('super_admin', 'emergency_coordinator', 'logistics_operator'),
  validateBody(UpdateVehicleSchema),
  async (req, res, next) => {
    try {
      const updated = await db.updateVehicle(String(req.params.id), req.body);
      if (updated.status === 'delayed') {
        await db.addNotification({
          type: 'vehicle_delay',
          severity: 'warning',
          title: 'Vehicle Delay Reported',
          message: `Vehicle ${updated.vehicle_code} marked delayed near ${updated.current_location_name}.`,
          is_simulated: updated.is_simulated,
          simulation_session_id: null,
        });
      }
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- ROAD REPORTS ----------
operationsRouter.get('/road-reports', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const list = await db.listRoadReports(scope);
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/road-reports',
  requireRoles('super_admin', 'emergency_coordinator', 'logistics_operator', 'relief_volunteer'),
  validateBody(CreateRoadReportSchema),
  async (req, res, next) => {
    try {
      const created = await db.createRoadReport({
        ...req.body,
        simulation_session_id: null,
      });
      if (created.condition === 'blocked' || created.condition === 'flooded') {
        await db.addNotification({
          type: 'route_warning',
          severity: created.verified ? 'critical' : 'warning',
          title: `Road Hazard: ${created.road_name}`,
          message: `${created.verified ? 'Verified' : 'Unverified'} ${created.condition} report submitted (${created.source}).`,
          is_simulated: created.is_simulated,
          simulation_session_id: null,
        });
      }
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

// ---------- DELIVERIES & HUMAN APPROVAL ----------
operationsRouter.get('/deliveries', async (req, res, next) => {
  try {
    const scope = parseScope(req.query.scope);
    const list = await db.listDeliveries(scope);
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/deliveries/:id/approve',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      const approved = await db.approveDeliveryAtomic(
        String(req.params.id),
        req.user!.id,
        req.user!.email
      );

      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'DELIVERY_HUMAN_APPROVED',
        entity_type: 'delivery',
        entity_id: approved.id,
        details: {
          destination: approved.destination_name,
          vehicle_id: approved.vehicle_id,
          items_count: approved.items.length,
        },
        is_simulated: approved.is_simulated,
      });

      await db.addNotification({
        type: 'delivery_approved',
        severity: 'success',
        title: 'Dispatch Plan Approved',
        message: `Delivery to ${approved.destination_name} approved by ${req.user!.email}. Inventory reserved atomically.`,
        is_simulated: approved.is_simulated,
        simulation_session_id: approved.simulation_session_id ?? null,
      });

      sendSuccess(res, approved);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/deliveries/:id/reject',
  requireRoles('super_admin', 'emergency_coordinator', 'supplier'),
  async (req, res, next) => {
    try {
      const rejected = await db.updateDeliveryStatus(
        String(req.params.id),
        'cancelled',
        req.user!.email,
        req.body?.reason || 'Rejected before dispatch approval'
      );
      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'DELIVERY_REJECTED',
        entity_type: 'delivery',
        entity_id: rejected.id,
        details: { reason: req.body?.reason || 'Rejected' },
        is_simulated: rejected.is_simulated,
      });
      sendSuccess(res, rejected);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/deliveries/:id/status',
  requireRoles('super_admin', 'emergency_coordinator', 'logistics_operator'),
  validateBody(UpdateDeliveryStatusSchema),
  async (req, res, next) => {
    try {
      const updated = await db.updateDeliveryStatus(
        String(req.params.id),
        req.body.status,
        req.user!.email,
        req.body.note
      );

      if (updated.status === 'delivered') {
        await db.addNotification({
          type: 'delivery_completed',
          severity: 'success',
          title: 'Delivery Completed',
          message: `Relief supplies delivered to ${updated.destination_name}.`,
          is_simulated: updated.is_simulated,
          simulation_session_id: updated.simulation_session_id ?? null,
        });
      }

      await db.addAuditLog({
        actor_id: req.user?.id,
        actor_email: req.user?.email,
        actor_role: req.user?.role,
        action: 'DELIVERY_STATUS_UPDATED',
        entity_type: 'delivery',
        entity_id: updated.id,
        details: { status: updated.status, note: req.body.note },
        is_simulated: updated.is_simulated,
      });

      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/deliveries/:id/assign-vehicle',
  requireRoles('super_admin', 'emergency_coordinator', 'logistics_operator'),
  async (req, res, next) => {
    try {
      const { vehicle_id } = req.body as { vehicle_id?: string };
      if (!vehicle_id) throw new ConflictError('vehicle_id is required');
      const vehicle = await db.assignVehicleAtomic(vehicle_id, String(req.params.id));
      sendSuccess(res, vehicle);
    } catch (err) {
      next(err);
    }
  }
);
