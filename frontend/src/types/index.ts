export type UserRole =
  | 'super_admin'
  | 'emergency_coordinator'
  | 'supplier'
  | 'logistics_operator'
  | 'relief_volunteer';

export type SupplyCategory =
  | 'drinking_water'
  | 'food'
  | 'medicines'
  | 'first_aid_kits'
  | 'blankets'
  | 'hygiene_kits'
  | 'emergency_equipment';

export type PriorityLevel = 'critical' | 'high' | 'medium' | 'low';

export type RequestStatus =
  | 'pending'
  | 'analysing'
  | 'approved'
  | 'assigned'
  | 'in_transit'
  | 'partially_fulfilled'
  | 'completed'
  | 'cancelled';

export type VehicleStatus =
  | 'available'
  | 'assigned'
  | 'loading'
  | 'in_transit'
  | 'delayed'
  | 'maintenance';

export type DeliveryStatus =
  | 'proposed'
  | 'awaiting_approval'
  | 'approved'
  | 'preparing'
  | 'dispatched'
  | 'in_transit'
  | 'delivered'
  | 'delayed'
  | 'failed'
  | 'cancelled';

export type AgentStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'waiting_for_approval'
  | 'needs_attention'
  | 'failed';

export type AgentKey =
  | 'weather_intelligence'
  | 'emergency_demand'
  | 'supplier_intelligence'
  | 'fleet_management'
  | 'route_intelligence'
  | 'resource_optimisation'
  | 'delivery_monitoring'
  | 'central_coordination';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization?: string | null;
  phone?: string | null;
  supplier_id?: string | null;
  created_at?: string;
}

export interface Incident {
  id: string;
  title: string;
  disaster_type: string;
  severity: PriorityLevel;
  status: 'active' | 'monitoring' | 'contained' | 'resolved';
  description?: string;
  latitude: number;
  longitude: number;
  is_simulated: boolean;
  simulation_session_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AffectedRegion {
  id: string;
  incident_id?: string | null;
  name: string;
  district?: string;
  latitude: number;
  longitude: number;
  radius_km: number;
  population_affected: number;
  severity: PriorityLevel;
  weather_risk_level?: string;
  is_simulated: boolean;
  simulation_session_id?: string | null;
  created_at: string;
}

export interface RequestItem {
  id: string;
  request_id: string;
  category: SupplyCategory;
  item_name: string;
  quantity_requested: number;
  quantity_allocated: number;
  unit: string;
}

export interface EmergencyRequest {
  id: string;
  incident_id?: string | null;
  region_id?: string | null;
  region_name?: string;
  requester_name: string;
  location_name: string;
  latitude: number;
  longitude: number;
  priority: PriorityLevel;
  status: RequestStatus;
  notes?: string | null;
  duplicate_of_id?: string | null;
  is_simulated: boolean;
  simulation_session_id?: string | null;
  items: RequestItem[];
  created_at: string;
  updated_at: string;
}

export interface Warehouse {
  id: string;
  supplier_id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  capacity_units: number;
  is_active: boolean;
  is_simulated: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contact_email: string;
  contact_phone: string;
  status: 'active' | 'limited' | 'unavailable';
  fulfilment_capacity_score: number;
  is_simulated: boolean;
  warehouses?: Warehouse[];
  created_at: string;
}

export interface InventoryItem {
  id: string;
  supplier_id: string;
  supplier_name?: string;
  warehouse_id: string;
  warehouse_name?: string;
  product_name: string;
  category: SupplyCategory;
  available_quantity: number;
  reserved_quantity: number;
  unit: string;
  low_stock_threshold: number;
  expiry_date?: string | null;
  is_simulated: boolean;
  updated_at: string;
}

export interface Vehicle {
  id: string;
  vehicle_code: string;
  vehicle_type: 'truck' | 'van' | 'ambulance' | 'boat' | 'heavy_carrier';
  capacity_units: number;
  status: VehicleStatus;
  current_location_name: string;
  latitude: number;
  longitude: number;
  assigned_delivery_id?: string | null;
  is_location_simulated: boolean;
  is_simulated: boolean;
  last_location_update: string;
}

export interface RoadReport {
  id: string;
  road_name: string;
  latitude: number;
  longitude: number;
  condition: 'flooded' | 'blocked' | 'damaged' | 'congested' | 'clear';
  verified: boolean;
  source: string;
  notes?: string;
  is_simulated: boolean;
  reported_at: string;
}

export interface RouteCandidate {
  route_id: string;
  label: string;
  provider: 'google_maps' | 'osrm' | 'haversine_fallback';
  distance_km: number;
  duration_minutes: number;
  risk_score: number;
  uncertainty_level: 'low' | 'moderate' | 'high';
  uncertainty_warning: string;
  risk_factors: string[];
  weather_warnings: string[];
  road_closures_detected: string[];
  coordinates: [number, number][];
}

export interface DeliveryEvent {
  timestamp: string;
  status: DeliveryStatus;
  actor: string;
  note: string;
}

export interface DeliveryItem {
  id: string;
  delivery_id: string;
  inventory_item_id?: string | null;
  category: SupplyCategory;
  item_name: string;
  quantity: number;
  unit: string;
}

export interface Delivery {
  id: string;
  request_id: string;
  supplier_id: string;
  supplier_name?: string;
  warehouse_id: string;
  origin_name: string;
  origin_lat: number;
  origin_lng: number;
  destination_name: string;
  destination_lat: number;
  destination_lng: number;
  vehicle_id?: string | null;
  vehicle_code?: string | null;
  status: DeliveryStatus;
  route_risk_score: number;
  estimated_duration_minutes: number;
  distance_km: number;
  route_summary?: string | null;
  route_coordinates?: [number, number][];
  requires_approval: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  is_simulated: boolean;
  simulation_session_id?: string | null;
  items: DeliveryItem[];
  event_history: DeliveryEvent[];
  created_at: string;
  updated_at: string;
}

export interface AgentExecutionState {
  agent_key: AgentKey;
  agent_name: string;
  status: AgentStatus;
  responsibilities: string[];
  last_execution_time?: string | null;
  latest_result?: Record<string, unknown> | null;
  tasks_completed: number;
  last_error?: string | null;
  history: Array<{
    id: string;
    run_id: string;
    status: AgentStatus;
    summary: string;
    executed_at: string;
    duration_ms?: number;
  }>;
}

export interface AgentActivityMessage {
  id: string;
  run_id: string;
  agent_key: AgentKey;
  agent_name: string;
  severity: 'info' | 'warning' | 'error' | 'success';
  message: string;
  is_simulated: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  read: boolean;
  is_simulated: boolean;
  created_at: string;
}

export interface OptimisationAllocation {
  request_id: string;
  region_name: string;
  priority: PriorityLevel;
  category: SupplyCategory;
  item_name: string;
  requested_quantity: number;
  allocated_quantity: number;
  remaining_shortage: number;
  supplier_id?: string | null;
  supplier_name?: string | null;
  warehouse_id?: string | null;
  warehouse_name?: string | null;
  inventory_item_id?: string | null;
  vehicle_id?: string | null;
  vehicle_code?: string | null;
  distance_km: number;
  route_risk_score: number;
  explanation: string;
}

export interface OptimisationRunResult {
  id: string;
  total_requested_quantity: number;
  total_available_quantity: number;
  total_allocated_quantity: number;
  total_remaining_shortage: number;
  allocations: OptimisationAllocation[];
  ai_explanation?: string | null;
  is_simulated: boolean;
  created_at: string;
}

export interface SystemConfigStatus {
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  googleMapsConfigured: boolean;
  openMeteoEnabled: boolean;
  mode: 'live' | 'demo_fallback';
}
