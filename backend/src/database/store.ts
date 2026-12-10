import crypto from 'crypto';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import {
  AffectedRegion,
  AgentActivityMessage,
  AgentExecutionRecord,
  AgentKey,
  AuditLogEntry,
  Delivery,
  DeliveryEvent,
  DeliveryStatus,
  EmergencyRequest,
  Incident,
  InventoryItem,
  NotificationItem,
  OptimisationRun,
  RoadReport,
  SimulationSession,
  Supplier,
  Vehicle,
  Warehouse,
} from '../types/domain.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

interface DemoMemoryState {
  incidents: Incident[];
  affectedRegions: AffectedRegion[];
  requests: EmergencyRequest[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  inventory: InventoryItem[];
  vehicles: Vehicle[];
  roadReports: RoadReport[];
  deliveries: Delivery[];
  agentExecutions: AgentExecutionRecord[];
  agentMessages: AgentActivityMessage[];
  optimisationRuns: OptimisationRun[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  simulationSessions: SimulationSession[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function createInitialMemoryState(): DemoMemoryState {
  const ts = nowIso();
  return {
    incidents: [
      {
        id: '11111111-1111-4111-8111-111111111101',
        title: 'Musi River Basin Monsoon Surge',
        disaster_type: 'Urban Flooding',
        severity: 'high',
        status: 'active',
        description:
          'Elevated river inflow requiring standby relief supplies across central Hyderabad.',
        latitude: 17.3753,
        longitude: 78.4744,
        is_simulated: false,
        simulation_session_id: null,
        created_at: ts,
        updated_at: ts,
      },
    ],
    affectedRegions: [
      {
        id: '22222222-2222-4222-8222-222222222201',
        incident_id: '11111111-1111-4111-8111-111111111101',
        name: 'Chaderghat Lowland Zone',
        district: 'Hyderabad',
        latitude: 17.3728,
        longitude: 78.4875,
        radius_km: 3.5,
        population_affected: 14500,
        severity: 'high',
        weather_risk_level: 'elevated',
        is_simulated: false,
        simulation_session_id: null,
        created_at: ts,
        updated_at: ts,
      },
    ],
    suppliers: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        name: 'Deccan Relief Logistics Hub',
        contact_email: 'dispatch@deccanrelief.org',
        contact_phone: '+91-40-5550101',
        status: 'active',
        fulfilment_capacity_score: 94,
        is_simulated: false,
        simulation_session_id: null,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        name: 'Telangana MedSupply Co-op',
        contact_email: 'ops@tgmedsupply.org',
        contact_phone: '+91-40-5550202',
        status: 'active',
        fulfilment_capacity_score: 89,
        is_simulated: false,
        simulation_session_id: null,
        created_at: ts,
        updated_at: ts,
      },
    ],
    warehouses: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        supplier_id: '33333333-3333-4333-8333-333333333301',
        name: 'Uppal Central Relief Depot',
        address: 'IDA Uppal, Hyderabad',
        latitude: 17.4018,
        longitude: 78.5602,
        capacity_units: 25000,
        is_active: true,
        is_simulated: false,
        simulation_session_id: null,
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        supplier_id: '33333333-3333-4333-8333-333333333302',
        name: 'Begumpet Medical Depot',
        address: 'Begumpet Main Rd, Hyderabad',
        latitude: 17.4447,
        longitude: 78.4664,
        capacity_units: 15000,
        is_active: true,
        is_simulated: false,
        simulation_session_id: null,
      },
    ],
    inventory: [
      {
        id: '55555555-5555-4555-8555-555555555501',
        supplier_id: '33333333-3333-4333-8333-333333333301',
        supplier_name: 'Deccan Relief Logistics Hub',
        warehouse_id: '44444444-4444-4444-8444-444444444401',
        warehouse_name: 'Uppal Central Relief Depot',
        product_name: 'Potable Water Jerrycans (20L)',
        category: 'drinking_water',
        available_quantity: 1200,
        reserved_quantity: 0,
        unit: 'cans',
        low_stock_threshold: 150,
        expiry_date: null,
        is_simulated: false,
        simulation_session_id: null,
        updated_at: ts,
      },
      {
        id: '55555555-5555-4555-8555-555555555502',
        supplier_id: '33333333-3333-4333-8333-333333333301',
        supplier_name: 'Deccan Relief Logistics Hub',
        warehouse_id: '44444444-4444-4444-8444-444444444401',
        warehouse_name: 'Uppal Central Relief Depot',
        product_name: 'Ready-to-Eat Ration Packs',
        category: 'food',
        available_quantity: 1800,
        reserved_quantity: 0,
        unit: 'packs',
        low_stock_threshold: 200,
        expiry_date: '2027-06-01',
        is_simulated: false,
        simulation_session_id: null,
        updated_at: ts,
      },
      {
        id: '55555555-5555-4555-8555-555555555503',
        supplier_id: '33333333-3333-4333-8333-333333333302',
        supplier_name: 'Telangana MedSupply Co-op',
        warehouse_id: '44444444-4444-4444-8444-444444444402',
        warehouse_name: 'Begumpet Medical Depot',
        product_name: 'Emergency ORS & Antibiotic Kits',
        category: 'medicines',
        available_quantity: 650,
        reserved_quantity: 0,
        unit: 'kits',
        low_stock_threshold: 100,
        expiry_date: '2027-03-15',
        is_simulated: false,
        simulation_session_id: null,
        updated_at: ts,
      },
      {
        id: '55555555-5555-4555-8555-555555555504',
        supplier_id: '33333333-3333-4333-8333-333333333302',
        supplier_name: 'Telangana MedSupply Co-op',
        warehouse_id: '44444444-4444-4444-8444-444444444402',
        warehouse_name: 'Begumpet Medical Depot',
        product_name: 'Trauma First-Aid Kits',
        category: 'first_aid_kits',
        available_quantity: 420,
        reserved_quantity: 0,
        unit: 'kits',
        low_stock_threshold: 75,
        expiry_date: '2028-01-01',
        is_simulated: false,
        simulation_session_id: null,
        updated_at: ts,
      },
      {
        id: '55555555-5555-4555-8555-555555555505',
        supplier_id: '33333333-3333-4333-8333-333333333301',
        supplier_name: 'Deccan Relief Logistics Hub',
        warehouse_id: '44444444-4444-4444-8444-444444444401',
        warehouse_name: 'Uppal Central Relief Depot',
        product_name: 'Thermal Relief Blankets',
        category: 'blankets',
        available_quantity: 900,
        reserved_quantity: 0,
        unit: 'units',
        low_stock_threshold: 100,
        expiry_date: null,
        is_simulated: false,
        simulation_session_id: null,
        updated_at: ts,
      },
    ],
    vehicles: [
      {
        id: '66666666-6666-4666-8666-666666666601',
        vehicle_code: 'RG-TRK-101',
        vehicle_type: 'truck',
        capacity_units: 800,
        status: 'available',
        current_location_name: 'Uppal Central Relief Depot',
        latitude: 17.4018,
        longitude: 78.5602,
        assigned_delivery_id: null,
        is_location_simulated: true,
        is_simulated: false,
        simulation_session_id: null,
        last_location_update: ts,
      },
      {
        id: '66666666-6666-4666-8666-666666666602',
        vehicle_code: 'RG-VAN-204',
        vehicle_type: 'van',
        capacity_units: 350,
        status: 'available',
        current_location_name: 'Begumpet Medical Depot',
        latitude: 17.4447,
        longitude: 78.4664,
        assigned_delivery_id: null,
        is_location_simulated: true,
        is_simulated: false,
        simulation_session_id: null,
        last_location_update: ts,
      },
      {
        id: '66666666-6666-4666-8666-666666666603',
        vehicle_code: 'RG-BOT-301',
        vehicle_type: 'boat',
        capacity_units: 250,
        status: 'available',
        current_location_name: 'Hussain Sagar Jetty Staging',
        latitude: 17.4239,
        longitude: 78.4738,
        assigned_delivery_id: null,
        is_location_simulated: true,
        is_simulated: false,
        simulation_session_id: null,
        last_location_update: ts,
      },
    ],
    roadReports: [
      {
        id: '99999999-9999-4999-8999-999999999901',
        road_name: 'Chaderghat Causeway',
        latitude: 17.3745,
        longitude: 78.4852,
        condition: 'congested',
        verified: true,
        source: 'Hyderabad Traffic Control',
        notes: 'Slow movement due to standing water; passable with caution.',
        is_simulated: false,
        simulation_session_id: null,
        reported_at: ts,
      },
    ],
    requests: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        incident_id: '11111111-1111-4111-8111-111111111101',
        region_id: '22222222-2222-4222-8222-222222222201',
        region_name: 'Chaderghat Lowland Zone',
        requester_name: 'Municipal Ward Officer',
        location_name: 'Chaderghat Relief Camp #1',
        latitude: 17.3728,
        longitude: 78.4875,
        priority: 'high',
        status: 'pending',
        notes: 'Immediate potable water and ORS packs needed for 400 displaced residents.',
        duplicate_of_id: null,
        is_simulated: false,
        simulation_session_id: null,
        items: [
          {
            id: '88888888-8888-4888-8888-888888888801',
            request_id: '77777777-7777-4777-8777-777777777701',
            category: 'drinking_water',
            item_name: 'Potable Water Jerrycans (20L)',
            quantity_requested: 240,
            quantity_allocated: 0,
            unit: 'cans',
          },
          {
            id: '88888888-8888-4888-8888-888888888802',
            request_id: '77777777-7777-4777-8777-777777777701',
            category: 'medicines',
            item_name: 'Emergency ORS & Antibiotic Kits',
            quantity_requested: 80,
            quantity_allocated: 0,
            unit: 'kits',
          },
        ],
        created_at: ts,
        updated_at: ts,
      },
    ],
    deliveries: [],
    agentExecutions: [],
    agentMessages: [],
    optimisationRuns: [],
    notifications: [
      {
        id: crypto.randomUUID(),
        type: 'system_ready',
        severity: 'info',
        title: 'RescueGrid AI Command Online',
        message:
          'Multi-agent emergency response platform initialized. Human approval enforced before dispatch.',
        read: false,
        is_simulated: false,
        simulation_session_id: null,
        created_at: ts,
      },
    ],
    auditLogs: [],
    simulationSessions: [],
  };
}

let memory: DemoMemoryState = createInitialMemoryState();

export function resetDemoMemoryForTests(): void {
  memory = createInitialMemoryState();
}

function filterSim<T extends { is_simulated: boolean }>(rows: T[], scope: 'all' | 'live' | 'simulation'): T[] {
  if (scope === 'live') return rows.filter((r) => !r.is_simulated);
  if (scope === 'simulation') return rows.filter((r) => r.is_simulated);
  return rows;
}

export const db = {
  // ---------- INCIDENTS & REGIONS ----------
  async listIncidents(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<Incident[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin.from('incidents').select('*').order('created_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Incident[];
    }
    return filterSim(memory.incidents, scope);
  },

  async createIncident(input: Omit<Incident, 'id' | 'created_at' | 'updated_at'>): Promise<Incident> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.from('incidents').insert(input).select().single();
      if (error) throw error;
      return data as Incident;
    }
    const ts = nowIso();
    const row: Incident = { ...input, id: crypto.randomUUID(), created_at: ts, updated_at: ts };
    memory.incidents.unshift(row);
    return row;
  },

  async listAffectedRegions(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<AffectedRegion[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('affected_regions')
        .select('*')
        .order('created_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as AffectedRegion[];
    }
    return filterSim(memory.affectedRegions, scope);
  },

  async createAffectedRegion(
    input: Omit<AffectedRegion, 'id' | 'created_at' | 'updated_at'>
  ): Promise<AffectedRegion> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('affected_regions')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data as AffectedRegion;
    }
    const ts = nowIso();
    const row: AffectedRegion = { ...input, id: crypto.randomUUID(), created_at: ts, updated_at: ts };
    memory.affectedRegions.unshift(row);
    return row;
  },

  // ---------- EMERGENCY REQUESTS ----------
  async listRequests(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<EmergencyRequest[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('emergency_requests')
        .select('*, items:request_items(*)')
        .order('created_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as EmergencyRequest[];
    }
    return filterSim(memory.requests, scope);
  },

  async getRequestById(id: string): Promise<EmergencyRequest | null> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('emergency_requests')
        .select('*, items:request_items(*)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return (data as EmergencyRequest) || null;
    }
    return memory.requests.find((r) => r.id === id) || null;
  },

  async createRequest(
    input: Omit<EmergencyRequest, 'id' | 'created_at' | 'updated_at' | 'items'> & {
      items: Array<{
        category: EmergencyRequest['items'][number]['category'];
        item_name: string;
        quantity_requested: number;
        unit: string;
      }>;
    }
  ): Promise<EmergencyRequest> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { items, ...reqRow } = input;
      const { data: created, error } = await supabaseAdmin
        .from('emergency_requests')
        .insert(reqRow)
        .select()
        .single();
      if (error) throw error;

      const itemsToInsert = items.map((it) => ({
        request_id: created.id,
        category: it.category,
        item_name: it.item_name,
        quantity_requested: it.quantity_requested,
        quantity_allocated: 0,
        unit: it.unit,
      }));
      const { data: insertedItems, error: itemErr } = await supabaseAdmin
        .from('request_items')
        .insert(itemsToInsert)
        .select();
      if (itemErr) throw itemErr;

      return { ...(created as EmergencyRequest), items: insertedItems as EmergencyRequest['items'] };
    }

    const ts = nowIso();
    const requestId = crypto.randomUUID();
    const row: EmergencyRequest = {
      ...input,
      id: requestId,
      items: input.items.map((it) => ({
        id: crypto.randomUUID(),
        request_id: requestId,
        category: it.category,
        item_name: it.item_name,
        quantity_requested: it.quantity_requested,
        quantity_allocated: 0,
        unit: it.unit,
      })),
      created_at: ts,
      updated_at: ts,
    };
    memory.requests.unshift(row);
    return row;
  },

  async updateRequest(
    id: string,
    patch: Partial<Pick<EmergencyRequest, 'priority' | 'status' | 'notes' | 'location_name'>>
  ): Promise<EmergencyRequest> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('emergency_requests')
        .update(patch)
        .eq('id', id)
        .select('*, items:request_items(*)')
        .single();
      if (error) throw new NotFoundError('Emergency request not found');
      return data as EmergencyRequest;
    }
    const idx = memory.requests.findIndex((r) => r.id === id);
    if (idx === -1) throw new NotFoundError('Emergency request not found');
    memory.requests[idx] = { ...memory.requests[idx], ...patch, updated_at: nowIso() };
    return memory.requests[idx];
  },

  // ---------- SUPPLIERS & WAREHOUSES ----------
  async listSuppliers(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<
    Array<Supplier & { warehouses: Warehouse[] }>
  > {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('suppliers')
        .select('*, warehouses(*)')
        .order('created_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Array<Supplier & { warehouses: Warehouse[] }>;
    }
    return filterSim(memory.suppliers, scope).map((s) => ({
      ...s,
      warehouses: memory.warehouses.filter((w) => w.supplier_id === s.id),
    }));
  },

  async listWarehouses(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<Warehouse[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin.from('warehouses').select('*');
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Warehouse[];
    }
    return filterSim(memory.warehouses, scope);
  },

  async createSupplier(
    input: Omit<Supplier, 'id' | 'created_at' | 'updated_at'>,
    warehouse?: Omit<Warehouse, 'id' | 'supplier_id' | 'is_active' | 'is_simulated' | 'simulation_session_id'>
  ): Promise<Supplier & { warehouses: Warehouse[] }> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data: supplier, error } = await supabaseAdmin
        .from('suppliers')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      let warehouses: Warehouse[] = [];
      if (warehouse) {
        const { data: wh, error: whErr } = await supabaseAdmin
          .from('warehouses')
          .insert({
            ...warehouse,
            supplier_id: supplier.id,
            is_active: true,
            is_simulated: input.is_simulated,
            simulation_session_id: input.simulation_session_id ?? null,
          })
          .select()
          .single();
        if (whErr) throw whErr;
        warehouses = [wh as Warehouse];
      }
      return { ...(supplier as Supplier), warehouses };
    }

    const ts = nowIso();
    const supplier: Supplier = { ...input, id: crypto.randomUUID(), created_at: ts, updated_at: ts };
    memory.suppliers.unshift(supplier);
    const warehouses: Warehouse[] = [];
    if (warehouse) {
      const wh: Warehouse = {
        ...warehouse,
        id: crypto.randomUUID(),
        supplier_id: supplier.id,
        is_active: true,
        is_simulated: input.is_simulated,
        simulation_session_id: input.simulation_session_id ?? null,
      };
      memory.warehouses.push(wh);
      warehouses.push(wh);
    }
    return { ...supplier, warehouses };
  },

  async addWarehouse(
    supplierId: string,
    warehouse: Omit<Warehouse, 'id' | 'supplier_id' | 'is_active' | 'is_simulated' | 'simulation_session_id'>
  ): Promise<Warehouse> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('warehouses')
        .insert({ ...warehouse, supplier_id: supplierId, is_active: true })
        .select()
        .single();
      if (error) throw error;
      return data as Warehouse;
    }
    const supplier = memory.suppliers.find((s) => s.id === supplierId);
    if (!supplier) throw new NotFoundError('Supplier not found');
    const wh: Warehouse = {
      ...warehouse,
      id: crypto.randomUUID(),
      supplier_id: supplierId,
      is_active: true,
      is_simulated: supplier.is_simulated,
      simulation_session_id: supplier.simulation_session_id ?? null,
    };
    memory.warehouses.push(wh);
    return wh;
  },

  // ---------- INVENTORY (WITH ATOMIC RESERVATION) ----------
  async listInventory(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<InventoryItem[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('inventory_items')
        .select('*, suppliers(name), warehouses(name)')
        .order('updated_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []).map((row: Record<string, unknown>) => ({
        ...(row as unknown as InventoryItem),
        supplier_name: (row.suppliers as { name?: string } | null)?.name,
        warehouse_name: (row.warehouses as { name?: string } | null)?.name,
      }));
    }
    return filterSim(memory.inventory, scope).map((item) => ({
      ...item,
      supplier_name:
        item.supplier_name || memory.suppliers.find((s) => s.id === item.supplier_id)?.name,
      warehouse_name:
        item.warehouse_name || memory.warehouses.find((w) => w.id === item.warehouse_id)?.name,
    }));
  },

  async createInventoryItem(
    input: Omit<InventoryItem, 'id' | 'reserved_quantity' | 'updated_at'>
  ): Promise<InventoryItem> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { supplier_name: _sn, warehouse_name: _wn, ...dbRow } = input;
      const { data, error } = await supabaseAdmin
        .from('inventory_items')
        .insert({ ...dbRow, reserved_quantity: 0 })
        .select()
        .single();
      if (error) throw error;
      return data as InventoryItem;
    }
    const row: InventoryItem = {
      ...input,
      id: crypto.randomUUID(),
      reserved_quantity: 0,
      supplier_name: memory.suppliers.find((s) => s.id === input.supplier_id)?.name,
      warehouse_name: memory.warehouses.find((w) => w.id === input.warehouse_id)?.name,
      updated_at: nowIso(),
    };
    memory.inventory.unshift(row);
    return row;
  },

  async updateInventoryItem(
    id: string,
    patch: Partial<Pick<InventoryItem, 'product_name' | 'available_quantity' | 'low_stock_threshold' | 'expiry_date'>>
  ): Promise<InventoryItem> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('inventory_items')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new NotFoundError('Inventory item not found');
      return data as InventoryItem;
    }
    const idx = memory.inventory.findIndex((i) => i.id === id);
    if (idx === -1) throw new NotFoundError('Inventory item not found');
    memory.inventory[idx] = { ...memory.inventory[idx], ...patch, updated_at: nowIso() };
    return memory.inventory[idx];
  },

  async deleteInventoryItem(id: string): Promise<void> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { error } = await supabaseAdmin.from('inventory_items').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    const idx = memory.inventory.findIndex((i) => i.id === id);
    if (idx === -1) throw new NotFoundError('Inventory item not found');
    memory.inventory.splice(idx, 1);
  },

  async reserveInventoryAtomic(inventoryItemId: string, quantity: number): Promise<InventoryItem> {
    if (quantity <= 0) throw new BadRequestError('Reservation quantity must be positive');

    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.rpc('reserve_inventory_atomic', {
        p_inventory_item_id: inventoryItemId,
        p_quantity: quantity,
      });
      if (error) {
        if (error.message.includes('Insufficient')) throw new ConflictError(error.message);
        throw new BadRequestError(error.message);
      }
      return data as InventoryItem;
    }

    const idx = memory.inventory.findIndex((i) => i.id === inventoryItemId);
    if (idx === -1) throw new NotFoundError('Inventory item not found');
    const item = memory.inventory[idx];
    if (item.available_quantity < quantity) {
      throw new ConflictError(
        `Insufficient available inventory for ${item.product_name} (available: ${item.available_quantity}, requested: ${quantity})`
      );
    }
    item.available_quantity -= quantity;
    item.reserved_quantity += quantity;
    item.updated_at = nowIso();
    return { ...item };
  },

  async releaseInventoryAtomic(inventoryItemId: string, quantity: number): Promise<InventoryItem> {
    if (quantity <= 0) throw new BadRequestError('Release quantity must be positive');

    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.rpc('release_inventory_atomic', {
        p_inventory_item_id: inventoryItemId,
        p_quantity: quantity,
      });
      if (error) throw new BadRequestError(error.message);
      return data as InventoryItem;
    }

    const idx = memory.inventory.findIndex((i) => i.id === inventoryItemId);
    if (idx === -1) throw new NotFoundError('Inventory item not found');
    const item = memory.inventory[idx];
    const release = Math.min(quantity, item.reserved_quantity);
    item.available_quantity += release;
    item.reserved_quantity -= release;
    item.updated_at = nowIso();
    return { ...item };
  },

  // ---------- FLEET / VEHICLES ----------
  async listVehicles(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<Vehicle[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin.from('vehicles').select('*').order('vehicle_code', { ascending: true });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as Vehicle[];
    }
    return filterSim(memory.vehicles, scope);
  },

  async createVehicle(
    input: Omit<Vehicle, 'id' | 'status' | 'assigned_delivery_id' | 'last_location_update'>
  ): Promise<Vehicle> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('vehicles')
        .insert({ ...input, status: 'available' })
        .select()
        .single();
      if (error) throw error;
      return data as Vehicle;
    }
    if (memory.vehicles.some((v) => v.vehicle_code === input.vehicle_code)) {
      throw new ConflictError(`Vehicle code ${input.vehicle_code} already exists`);
    }
    const row: Vehicle = {
      ...input,
      id: crypto.randomUUID(),
      status: 'available',
      assigned_delivery_id: null,
      last_location_update: nowIso(),
    };
    memory.vehicles.push(row);
    return row;
  },

  async updateVehicle(
    id: string,
    patch: Partial<
      Pick<Vehicle, 'status' | 'current_location_name' | 'latitude' | 'longitude' | 'capacity_units'>
    >
  ): Promise<Vehicle> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('vehicles')
        .update({ ...patch, last_location_update: nowIso() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw new NotFoundError('Vehicle not found');
      return data as Vehicle;
    }
    const idx = memory.vehicles.findIndex((v) => v.id === id);
    if (idx === -1) throw new NotFoundError('Vehicle not found');
    memory.vehicles[idx] = {
      ...memory.vehicles[idx],
      ...patch,
      last_location_update: nowIso(),
    };
    return memory.vehicles[idx];
  },

  async assignVehicleAtomic(vehicleId: string, deliveryId: string): Promise<Vehicle> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.rpc('assign_vehicle_atomic', {
        p_vehicle_id: vehicleId,
        p_delivery_id: deliveryId,
      });
      if (error) {
        if (error.message.includes('already assigned')) throw new ConflictError(error.message);
        throw new BadRequestError(error.message);
      }
      return data as Vehicle;
    }

    const idx = memory.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx === -1) throw new NotFoundError('Vehicle not found');
    const v = memory.vehicles[idx];
    if (v.status !== 'available' || v.assigned_delivery_id !== null) {
      throw new ConflictError(`Vehicle ${v.vehicle_code} is already assigned or unavailable`);
    }
    v.status = 'assigned';
    v.assigned_delivery_id = deliveryId;
    v.last_location_update = nowIso();
    return { ...v };
  },

  // ---------- ROAD REPORTS ----------
  async listRoadReports(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<RoadReport[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('road_reports')
        .select('*')
        .order('reported_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as RoadReport[];
    }
    return filterSim(memory.roadReports, scope);
  },

  async createRoadReport(input: Omit<RoadReport, 'id' | 'reported_at'>): Promise<RoadReport> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('road_reports')
        .insert({ ...input, reported_at: nowIso() })
        .select()
        .single();
      if (error) throw error;
      return data as RoadReport;
    }
    const row: RoadReport = { ...input, id: crypto.randomUUID(), reported_at: nowIso() };
    memory.roadReports.unshift(row);
    return row;
  },

  // ---------- DELIVERIES ----------
  async listDeliveries(scope: 'all' | 'live' | 'simulation' = 'all'): Promise<Delivery[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      let q = supabaseAdmin
        .from('deliveries')
        .select('*, items:delivery_items(*), suppliers(name), vehicles!deliveries_vehicle_id_fkey(vehicle_code)')
        .order('created_at', { ascending: false });
      if (scope === 'live') q = q.eq('is_simulated', false);
      if (scope === 'simulation') q = q.eq('is_simulated', true);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []).map((row: Record<string, unknown>) => ({
        ...(row as unknown as Delivery),
        supplier_name: (row.suppliers as { name?: string } | null)?.name,
        vehicle_code: (row.vehicles as { vehicle_code?: string } | null)?.vehicle_code,
      }));
    }
    return filterSim(memory.deliveries, scope).map((d) => ({
      ...d,
      supplier_name:
        d.supplier_name || memory.suppliers.find((s) => s.id === d.supplier_id)?.name,
      vehicle_code:
        d.vehicle_code || memory.vehicles.find((v) => v.id === d.vehicle_id)?.vehicle_code,
    }));
  },

  async createDelivery(
    input: Omit<Delivery, 'id' | 'created_at' | 'updated_at' | 'items'> & {
      items: Array<Omit<Delivery['items'][number], 'id' | 'delivery_id'>>;
    }
  ): Promise<Delivery> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { items, supplier_name: _sn, vehicle_code: _vc, ...deliveryRow } = input;
      const { data: created, error } = await supabaseAdmin
        .from('deliveries')
        .insert(deliveryRow)
        .select()
        .single();
      if (error) throw error;

      const itemsToInsert = items.map((it) => ({ ...it, delivery_id: created.id }));
      const { data: insertedItems, error: itemErr } = await supabaseAdmin
        .from('delivery_items')
        .insert(itemsToInsert)
        .select();
      if (itemErr) throw itemErr;

      return {
        ...(created as Delivery),
        supplier_name: _sn,
        vehicle_code: _vc,
        items: insertedItems as Delivery['items'],
      };
    }

    const ts = nowIso();
    const deliveryId = crypto.randomUUID();
    const row: Delivery = {
      ...input,
      id: deliveryId,
      items: input.items.map((it) => ({ ...it, id: crypto.randomUUID(), delivery_id: deliveryId })),
      created_at: ts,
      updated_at: ts,
    };
    memory.deliveries.unshift(row);
    return row;
  },

  async approveDeliveryAtomic(
    deliveryId: string,
    approverId: string,
    approverEmail: string
  ): Promise<Delivery> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.rpc('approve_delivery_atomic', {
        p_delivery_id: deliveryId,
        p_approver_id: approverId,
        p_approver_email: approverEmail,
      });
      if (error) {
        if (error.message.includes('Insufficient') || error.message.includes('already assigned')) {
          throw new ConflictError(error.message);
        }
        throw new BadRequestError(error.message);
      }
      const list = await this.listDeliveries('all');
      return list.find((d) => d.id === (data as Delivery).id) || (data as Delivery);
    }

    const idx = memory.deliveries.findIndex((d) => d.id === deliveryId);
    if (idx === -1) throw new NotFoundError('Delivery not found');
    const del = memory.deliveries[idx];
    if (del.status !== 'proposed' && del.status !== 'awaiting_approval') {
      throw new ConflictError(`Delivery cannot be approved while in status '${del.status}'`);
    }

    // Validate & reserve inventory atomically (rollback on error)
    const reservedPairs: Array<{ id: string; qty: number }> = [];
    try {
      for (const item of del.items) {
        if (item.inventory_item_id) {
          await this.reserveInventoryAtomic(item.inventory_item_id, item.quantity);
          reservedPairs.push({ id: item.inventory_item_id, qty: item.quantity });
        }
      }
      if (del.vehicle_id) {
        await this.assignVehicleAtomic(del.vehicle_id, del.id);
      }
    } catch (err) {
      for (const pair of reservedPairs) {
        await this.releaseInventoryAtomic(pair.id, pair.qty);
      }
      throw err;
    }

    const event: DeliveryEvent = {
      timestamp: nowIso(),
      status: 'approved',
      actor: approverEmail,
      note: 'Human dispatch approval confirmed; inventory reserved and vehicle locked.',
    };
    del.status = 'approved';
    del.approved_by = approverId;
    del.approved_at = event.timestamp;
    del.event_history = [...del.event_history, event];
    del.updated_at = event.timestamp;

    const reqIdx = memory.requests.findIndex((r) => r.id === del.request_id);
    if (reqIdx !== -1) {
      memory.requests[reqIdx].status = 'approved';
      memory.requests[reqIdx].updated_at = event.timestamp;
    }

    return { ...del };
  },

  async updateDeliveryStatus(
    deliveryId: string,
    status: DeliveryStatus,
    actorEmail: string,
    note?: string
  ): Promise<Delivery> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('deliveries')
        .select('*, items:delivery_items(*)')
        .eq('id', deliveryId)
        .single();
      if (fetchErr || !existing) throw new NotFoundError('Delivery not found');

      if (
        (existing.status === 'proposed' || existing.status === 'awaiting_approval') &&
        ['preparing', 'dispatched', 'in_transit', 'delivered'].includes(status)
      ) {
        throw new ConflictError(
          'Human approval is mandatory before preparing or dispatching a delivery'
        );
      }

      const event: DeliveryEvent = {
        timestamp: nowIso(),
        status,
        actor: actorEmail,
        note: note || `Delivery transitioned to ${status}`,
      };
      const updatedHistory = [...((existing.event_history as DeliveryEvent[]) || []), event];

      const { data: updated, error } = await supabaseAdmin
        .from('deliveries')
        .update({ status, event_history: updatedHistory })
        .eq('id', deliveryId)
        .select('*, items:delivery_items(*)')
        .single();
      if (error) throw error;

      // Sync vehicle & request status
      if (existing.vehicle_id) {
        if (status === 'delivered' || status === 'cancelled' || status === 'failed') {
          await supabaseAdmin
            .from('vehicles')
            .update({ status: 'available', assigned_delivery_id: null })
            .eq('id', existing.vehicle_id);
        } else if (status === 'in_transit' || status === 'dispatched') {
          await supabaseAdmin
            .from('vehicles')
            .update({ status: 'in_transit' })
            .eq('id', existing.vehicle_id);
        } else if (status === 'delayed') {
          await supabaseAdmin
            .from('vehicles')
            .update({ status: 'delayed' })
            .eq('id', existing.vehicle_id);
        }
      }

      if (status === 'delivered') {
        await supabaseAdmin
          .from('emergency_requests')
          .update({ status: 'completed' })
          .eq('id', existing.request_id);
      } else if (status === 'in_transit' || status === 'dispatched') {
        await supabaseAdmin
          .from('emergency_requests')
          .update({ status: 'in_transit' })
          .eq('id', existing.request_id);
      }

      return updated as Delivery;
    }

    const idx = memory.deliveries.findIndex((d) => d.id === deliveryId);
    if (idx === -1) throw new NotFoundError('Delivery not found');
    const del = memory.deliveries[idx];

    if (
      (del.status === 'proposed' || del.status === 'awaiting_approval') &&
      ['preparing', 'dispatched', 'in_transit', 'delivered'].includes(status)
    ) {
      throw new ConflictError(
        'Human approval is mandatory before preparing or dispatching a delivery'
      );
    }

    const ts = nowIso();
    del.status = status;
    del.event_history = [
      ...del.event_history,
      { timestamp: ts, status, actor: actorEmail, note: note || `Delivery transitioned to ${status}` },
    ];
    del.updated_at = ts;

    if (del.vehicle_id) {
      const vIdx = memory.vehicles.findIndex((v) => v.id === del.vehicle_id);
      if (vIdx !== -1) {
        if (status === 'delivered' || status === 'cancelled' || status === 'failed') {
          memory.vehicles[vIdx].status = 'available';
          memory.vehicles[vIdx].assigned_delivery_id = null;
        } else if (status === 'dispatched' || status === 'in_transit') {
          memory.vehicles[vIdx].status = 'in_transit';
        } else if (status === 'delayed') {
          memory.vehicles[vIdx].status = 'delayed';
        } else if (status === 'preparing') {
          memory.vehicles[vIdx].status = 'loading';
        }
      }
    }

    const reqIdx = memory.requests.findIndex((r) => r.id === del.request_id);
    if (reqIdx !== -1) {
      if (status === 'delivered') memory.requests[reqIdx].status = 'completed';
      else if (status === 'in_transit' || status === 'dispatched')
        memory.requests[reqIdx].status = 'in_transit';
    }

    return { ...del };
  },

  // ---------- AGENTS, OPTIMISATION, NOTIFICATIONS, AUDIT ----------
  async recordAgentExecution(record: Omit<AgentExecutionRecord, 'id' | 'created_at'>): Promise<AgentExecutionRecord> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('agent_executions')
        .insert({
          run_id: record.run_id,
          agent_key: record.agent_key,
          agent_name: record.agent_name,
          status: record.status,
          output_payload: { ...record.output_payload, summary: record.summary },
          error_message: record.error_message ?? null,
          duration_ms: record.duration_ms,
          is_simulated: record.is_simulated,
        })
        .select()
        .single();
      if (error) throw error;
      return {
        ...(data as unknown as AgentExecutionRecord),
        summary: record.summary,
      };
    }
    const row: AgentExecutionRecord = { ...record, id: crypto.randomUUID(), created_at: nowIso() };
    memory.agentExecutions.unshift(row);
    return row;
  },

  async listAgentExecutions(limit = 100): Promise<AgentExecutionRecord[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('agent_executions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        run_id: String(r.run_id),
        agent_key: r.agent_key as AgentKey,
        agent_name: String(r.agent_name),
        status: r.status as AgentExecutionRecord['status'],
        summary:
          String((r.output_payload as Record<string, unknown> | null)?.summary || 'Execution completed'),
        output_payload: (r.output_payload as Record<string, unknown>) || {},
        error_message: r.error_message as string | null,
        duration_ms: Number(r.duration_ms || 0),
        is_simulated: Boolean(r.is_simulated),
        created_at: String(r.created_at),
      }));
    }
    return memory.agentExecutions.slice(0, limit);
  },

  async addAgentMessage(
    msg: Omit<AgentActivityMessage, 'id' | 'created_at'>
  ): Promise<AgentActivityMessage> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('agent_messages')
        .insert(msg)
        .select()
        .single();
      if (error) throw error;
      return data as AgentActivityMessage;
    }
    const row: AgentActivityMessage = { ...msg, id: crypto.randomUUID(), created_at: nowIso() };
    memory.agentMessages.unshift(row);
    return row;
  },

  async listAgentMessages(limit = 100): Promise<AgentActivityMessage[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('agent_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []) as AgentActivityMessage[];
    }
    return memory.agentMessages.slice(0, limit);
  },

  async saveOptimisationRun(run: Omit<OptimisationRun, 'id' | 'created_at'>): Promise<OptimisationRun> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { allocations, ...runRow } = run;
      const { data: created, error } = await supabaseAdmin
        .from('optimisation_runs')
        .insert(runRow)
        .select()
        .single();
      if (error) throw error;

      if (allocations.length > 0) {
        const rows = allocations.map((a) => ({
          optimisation_run_id: created.id,
          request_id: a.request_id,
          supplier_id: a.supplier_id ?? null,
          warehouse_id: a.warehouse_id ?? null,
          inventory_item_id: a.inventory_item_id ?? null,
          vehicle_id: a.vehicle_id ?? null,
          category: a.category,
          item_name: a.item_name,
          requested_quantity: a.requested_quantity,
          allocated_quantity: a.allocated_quantity,
          remaining_shortage: a.remaining_shortage,
          distance_km: a.distance_km,
          route_risk_score: a.route_risk_score,
          explanation: a.explanation,
        }));
        const { error: allocErr } = await supabaseAdmin.from('allocation_items').insert(rows);
        if (allocErr) throw allocErr;
      }
      return { ...(created as OptimisationRun), allocations };
    }
    const row: OptimisationRun = { ...run, id: crypto.randomUUID(), created_at: nowIso() };
    memory.optimisationRuns.unshift(row);
    return row;
  },

  async listOptimisationRuns(): Promise<OptimisationRun[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('optimisation_runs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data || []).map((r) => ({ ...(r as OptimisationRun), allocations: [] }));
    }
    return memory.optimisationRuns;
  },

  async addNotification(
    input: Omit<NotificationItem, 'id' | 'read' | 'created_at'>
  ): Promise<NotificationItem> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('notifications')
        .insert({ ...input, read: false })
        .select()
        .single();
      if (error) throw error;
      return data as NotificationItem;
    }
    const row: NotificationItem = {
      ...input,
      id: crypto.randomUUID(),
      read: false,
      created_at: nowIso(),
    };
    memory.notifications.unshift(row);
    return row;
  },

  async listNotifications(): Promise<NotificationItem[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data || []) as NotificationItem[];
    }
    return memory.notifications;
  },

  async markNotificationRead(id: string): Promise<void> {
    if (env.supabaseConfigured && supabaseAdmin) {
      await supabaseAdmin.from('notifications').update({ read: true }).eq('id', id);
      return;
    }
    const n = memory.notifications.find((item) => item.id === id);
    if (n) n.read = true;
  },

  async markAllNotificationsRead(): Promise<void> {
    if (env.supabaseConfigured && supabaseAdmin) {
      await supabaseAdmin.from('notifications').update({ read: true }).eq('read', false);
      return;
    }
    memory.notifications.forEach((n) => {
      n.read = true;
    });
  },

  async addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'created_at'>): Promise<AuditLogEntry> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin.from('audit_logs').insert(entry).select().single();
      if (error) throw error;
      return data as AuditLogEntry;
    }
    const row: AuditLogEntry = { ...entry, id: crypto.randomUUID(), created_at: nowIso() };
    memory.auditLogs.unshift(row);
    return row;
  },

  async listAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []) as AuditLogEntry[];
    }
    return memory.auditLogs.slice(0, limit);
  },

  // ---------- SIMULATION SESSIONS ----------
  async createSimulationSession(
    session: Omit<SimulationSession, 'id' | 'started_at'>
  ): Promise<SimulationSession> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('simulation_sessions')
        .insert(session)
        .select()
        .single();
      if (error) throw error;
      return data as SimulationSession;
    }
    const row: SimulationSession = { ...session, id: crypto.randomUUID(), started_at: nowIso() };
    memory.simulationSessions.unshift(row);
    return row;
  },

  async updateSimulationSession(id: string, patch: Partial<SimulationSession>): Promise<SimulationSession | null> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('simulation_sessions')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) return null;
      return data as SimulationSession;
    }
    const idx = memory.simulationSessions.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    memory.simulationSessions[idx] = { ...memory.simulationSessions[idx], ...patch };
    return memory.simulationSessions[idx];
  },

  async listSimulationSessions(): Promise<SimulationSession[]> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from('simulation_sessions')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(25);
      if (error) throw error;
      return (data || []) as SimulationSession[];
    }
    return memory.simulationSessions;
  },

  async clearSimulatedData(): Promise<void> {
    if (env.supabaseConfigured && supabaseAdmin) {
      const tables = [
        'deliveries',
        'optimisation_runs',
        'agent_messages',
        'agent_executions',
        'notifications',
        'road_reports',
        'vehicles',
        'inventory_items',
        'warehouses',
        'suppliers',
        'emergency_requests',
        'affected_regions',
        'incidents',
      ];
      for (const table of tables) {
        await supabaseAdmin.from(table).delete().eq('is_simulated', true);
      }
      await supabaseAdmin
        .from('simulation_sessions')
        .update({ status: 'reset', ended_at: nowIso() })
        .in('status', ['running', 'paused']);
      return;
    }

    memory.deliveries = memory.deliveries.filter((d) => !d.is_simulated);
    memory.optimisationRuns = memory.optimisationRuns.filter((o) => !o.is_simulated);
    memory.agentMessages = memory.agentMessages.filter((m) => !m.is_simulated);
    memory.agentExecutions = memory.agentExecutions.filter((e) => !e.is_simulated);
    memory.notifications = memory.notifications.filter((n) => !n.is_simulated);
    memory.roadReports = memory.roadReports.filter((r) => !r.is_simulated);
    memory.vehicles = memory.vehicles.filter((v) => !v.is_simulated);
    memory.inventory = memory.inventory.filter((i) => !i.is_simulated);
    memory.warehouses = memory.warehouses.filter((w) => !w.is_simulated);
    memory.suppliers = memory.suppliers.filter((s) => !s.is_simulated);
    memory.requests = memory.requests.filter((r) => !r.is_simulated);
    memory.affectedRegions = memory.affectedRegions.filter((r) => !r.is_simulated);
    memory.incidents = memory.incidents.filter((i) => !i.is_simulated);
    memory.simulationSessions = memory.simulationSessions.map((s) =>
      s.status === 'running' || s.status === 'paused'
        ? { ...s, status: 'reset', ended_at: nowIso() }
        : s
    );
  },
};
