import { z } from 'zod';

export const SupplyCategorySchema = z.enum([
  'drinking_water',
  'food',
  'medicines',
  'first_aid_kits',
  'blankets',
  'hygiene_kits',
  'emergency_equipment',
]);

export const PrioritySchema = z.enum(['critical', 'high', 'medium', 'low']);

export const RoleSchema = z.enum([
  'super_admin',
  'emergency_coordinator',
  'supplier',
  'logistics_operator',
  'relief_volunteer',
]);

export const DemoLoginSchema = z.object({
  role: RoleSchema,
  full_name: z.string().min(2).max(80).optional(),
});

export const CreateIncidentSchema = z.object({
  title: z.string().min(3).max(160),
  disaster_type: z.string().min(2).max(80),
  severity: PrioritySchema,
  description: z.string().max(1000).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  is_simulated: z.boolean().optional().default(false),
});

export const CreateRequestSchema = z.object({
  incident_id: z.string().uuid().optional().nullable(),
  region_id: z.string().uuid().optional().nullable(),
  region_name: z.string().min(2).max(120).optional(),
  requester_name: z.string().min(2).max(120),
  location_name: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  priority: PrioritySchema,
  notes: z.string().max(1000).optional(),
  is_simulated: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        category: SupplyCategorySchema,
        item_name: z.string().min(2).max(120),
        quantity_requested: z.number().int().positive().max(1000000),
        unit: z.string().min(1).max(30).default('units'),
      })
    )
    .min(1),
});

export const UpdateRequestSchema = z.object({
  priority: PrioritySchema.optional(),
  status: z
    .enum([
      'pending',
      'analysing',
      'approved',
      'assigned',
      'in_transit',
      'partially_fulfilled',
      'completed',
      'cancelled',
    ])
    .optional(),
  notes: z.string().max(1000).optional(),
  location_name: z.string().min(2).max(160).optional(),
});

export const CreateInventorySchema = z.object({
  supplier_id: z.string().min(1),
  warehouse_id: z.string().min(1),
  product_name: z.string().min(2).max(160),
  category: SupplyCategorySchema,
  available_quantity: z.number().int().min(0).max(10000000),
  unit: z.string().min(1).max(30).default('units'),
  low_stock_threshold: z.number().int().min(0).default(50),
  expiry_date: z.string().optional().nullable(),
  is_simulated: z.boolean().optional().default(false),
});

export const UpdateInventorySchema = z.object({
  product_name: z.string().min(2).max(160).optional(),
  available_quantity: z.number().int().min(0).max(10000000).optional(),
  low_stock_threshold: z.number().int().min(0).optional(),
  expiry_date: z.string().optional().nullable(),
});

export const ReserveInventorySchema = z.object({
  quantity: z.number().int().positive(),
});

export const CreateSupplierSchema = z.object({
  name: z.string().min(2).max(160),
  contact_email: z.string().email(),
  contact_phone: z.string().min(5).max(30),
  fulfilment_capacity_score: z.number().int().min(0).max(100).default(85),
  warehouse: z
    .object({
      name: z.string().min(2).max(160),
      address: z.string().min(2).max(240),
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      capacity_units: z.number().int().positive().default(10000),
    })
    .optional(),
});

export const CreateWarehouseSchema = z.object({
  name: z.string().min(2).max(160),
  address: z.string().min(2).max(240),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  capacity_units: z.number().int().positive().default(10000),
});

export const CreateVehicleSchema = z.object({
  vehicle_code: z.string().min(3).max(40),
  vehicle_type: z.enum(['truck', 'van', 'ambulance', 'boat', 'heavy_carrier']),
  capacity_units: z.number().int().positive().max(100000),
  current_location_name: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  is_location_simulated: z.boolean().optional().default(true),
});

export const UpdateVehicleSchema = z.object({
  status: z
    .enum(['available', 'assigned', 'loading', 'in_transit', 'delayed', 'maintenance'])
    .optional(),
  current_location_name: z.string().min(2).max(160).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  capacity_units: z.number().int().positive().optional(),
});

export const EvaluateRouteSchema = z.object({
  origin_lat: z.number().min(-90).max(90),
  origin_lng: z.number().min(-180).max(180),
  destination_lat: z.number().min(-90).max(90),
  destination_lng: z.number().min(-180).max(180),
  origin_label: z.string().optional(),
  destination_label: z.string().optional(),
  include_simulated: z.boolean().optional().default(true),
});

export const CreateRoadReportSchema = z.object({
  road_name: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  condition: z.enum(['flooded', 'blocked', 'damaged', 'congested', 'clear']),
  verified: z.boolean().default(false),
  source: z.string().min(2).max(80).default('manual_report'),
  notes: z.string().max(500).optional(),
  is_simulated: z.boolean().optional().default(false),
});

export const UpdateDeliveryStatusSchema = z.object({
  status: z.enum([
    'preparing',
    'dispatched',
    'in_transit',
    'delivered',
    'delayed',
    'failed',
    'cancelled',
  ]),
  note: z.string().max(500).optional(),
});
