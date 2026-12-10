-- RescueGrid AI - Initial PostgreSQL Schema
-- Creates all 20 required tables with UUID PKs, FKs, constraints, timestamps, and indexes.

create extension if not exists "pgcrypto";

-- Helper function to auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'relief_volunteer'
    check (role in ('super_admin', 'emergency_coordinator', 'supplier', 'logistics_operator', 'relief_volunteer')),
  organization text,
  phone text,
  supplier_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. simulation_sessions
create table if not exists public.simulation_sessions (
  id uuid primary key default gen_random_uuid(),
  scenario_name text not null,
  status text not null default 'running' check (status in ('running', 'paused', 'completed', 'reset')),
  current_step integer not null default 0,
  total_steps integer not null default 8,
  started_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. incidents
create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  disaster_type text not null,
  severity text not null check (severity in ('critical', 'high', 'medium', 'low')),
  status text not null default 'active' check (status in ('active', 'monitoring', 'contained', 'resolved')),
  description text,
  latitude double precision not null,
  longitude double precision not null,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. affected_regions
create table if not exists public.affected_regions (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid references public.incidents(id) on delete cascade,
  name text not null,
  district text,
  latitude double precision not null,
  longitude double precision not null,
  radius_km double precision not null default 5 check (radius_km > 0),
  population_affected integer not null default 0 check (population_affected >= 0),
  severity text not null check (severity in ('critical', 'high', 'medium', 'low')),
  weather_risk_level text default 'unknown',
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. emergency_requests
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid references public.incidents(id) on delete set null,
  region_id uuid references public.affected_regions(id) on delete set null,
  region_name text,
  requester_name text not null,
  location_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  priority text not null check (priority in ('critical', 'high', 'medium', 'low')),
  status text not null default 'pending'
    check (status in ('pending', 'analysing', 'approved', 'assigned', 'in_transit', 'partially_fulfilled', 'completed', 'cancelled')),
  notes text,
  duplicate_of_id uuid references public.emergency_requests(id) on delete set null,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. request_items
create table if not exists public.request_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  category text not null
    check (category in ('drinking_water', 'food', 'medicines', 'first_aid_kits', 'blankets', 'hygiene_kits', 'emergency_equipment')),
  item_name text not null,
  quantity_requested integer not null check (quantity_requested > 0),
  quantity_allocated integer not null default 0 check (quantity_allocated >= 0),
  unit text not null default 'units',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. suppliers
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_email text not null,
  contact_phone text not null,
  status text not null default 'active' check (status in ('active', 'limited', 'unavailable')),
  fulfilment_capacity_score integer not null default 85 check (fulfilment_capacity_score between 0 and 100),
  owner_profile_id uuid references public.profiles(id) on delete set null,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, is_simulated)
);

-- Link profiles.supplier_id after suppliers table exists
alter table public.profiles
  add constraint profiles_supplier_fk foreign key (supplier_id) references public.suppliers(id) on delete set null;

-- 8. warehouses
create table if not exists public.warehouses (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  name text not null,
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  capacity_units integer not null default 10000 check (capacity_units > 0),
  is_active boolean not null default true,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. inventory_items
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  warehouse_id uuid not null references public.warehouses(id) on delete cascade,
  product_name text not null,
  category text not null
    check (category in ('drinking_water', 'food', 'medicines', 'first_aid_kits', 'blankets', 'hygiene_kits', 'emergency_equipment')),
  available_quantity integer not null default 0 check (available_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  unit text not null default 'units',
  low_stock_threshold integer not null default 50 check (low_stock_threshold >= 0),
  expiry_date date,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (warehouse_id, product_name)
);

-- 10. vehicles
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  vehicle_code text not null unique,
  vehicle_type text not null check (vehicle_type in ('truck', 'van', 'ambulance', 'boat', 'heavy_carrier')),
  capacity_units integer not null check (capacity_units > 0),
  status text not null default 'available'
    check (status in ('available', 'assigned', 'loading', 'in_transit', 'delayed', 'maintenance')),
  current_location_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  assigned_delivery_id uuid,
  is_location_simulated boolean not null default true,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  last_location_update timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. deliveries
create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  origin_name text not null,
  origin_lat double precision not null,
  origin_lng double precision not null,
  destination_name text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  status text not null default 'proposed'
    check (status in ('proposed', 'awaiting_approval', 'approved', 'preparing', 'dispatched', 'in_transit', 'delivered', 'delayed', 'failed', 'cancelled')),
  route_risk_score double precision not null default 50 check (route_risk_score between 0 and 100),
  estimated_duration_minutes integer not null default 30 check (estimated_duration_minutes >= 0),
  distance_km double precision not null default 0 check (distance_km >= 0),
  route_summary text,
  route_coordinates jsonb not null default '[]'::jsonb,
  requires_approval boolean not null default true,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  event_history jsonb not null default '[]'::jsonb,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vehicles
  add constraint vehicles_delivery_fk foreign key (assigned_delivery_id) references public.deliveries(id) on delete set null;

-- 12. delivery_items
create table if not exists public.delivery_items (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.deliveries(id) on delete cascade,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  category text not null
    check (category in ('drinking_water', 'food', 'medicines', 'first_aid_kits', 'blankets', 'hygiene_kits', 'emergency_equipment')),
  item_name text not null,
  quantity integer not null check (quantity > 0),
  unit text not null default 'units',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. road_reports
create table if not exists public.road_reports (
  id uuid primary key default gen_random_uuid(),
  road_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  condition text not null check (condition in ('flooded', 'blocked', 'damaged', 'congested', 'clear')),
  verified boolean not null default false,
  source text not null default 'manual_report',
  notes text,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  reported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. route_assessments
create table if not exists public.route_assessments (
  id uuid primary key default gen_random_uuid(),
  origin_warehouse_id uuid references public.warehouses(id) on delete set null,
  destination_request_id uuid references public.emergency_requests(id) on delete set null,
  provider text not null,
  distance_km double precision not null,
  duration_minutes integer not null,
  risk_score double precision not null check (risk_score between 0 and 100),
  uncertainty_level text not null check (uncertainty_level in ('low', 'moderate', 'high')),
  uncertainty_warning text not null,
  risk_factors jsonb not null default '[]'::jsonb,
  weather_warnings jsonb not null default '[]'::jsonb,
  coordinates jsonb not null default '[]'::jsonb,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 15. agent_executions
create table if not exists public.agent_executions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  agent_key text not null,
  agent_name text not null,
  status text not null check (status in ('idle', 'running', 'completed', 'waiting_for_approval', 'needs_attention', 'failed')),
  input_payload jsonb not null default '{}'::jsonb,
  output_payload jsonb not null default '{}'::jsonb,
  error_message text,
  duration_ms integer,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 16. agent_messages
create table if not exists public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  agent_key text not null,
  agent_name text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'error', 'success')),
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 17. optimisation_runs
create table if not exists public.optimisation_runs (
  id uuid primary key default gen_random_uuid(),
  triggered_by uuid references public.profiles(id) on delete set null,
  total_requested_quantity integer not null default 0,
  total_available_quantity integer not null default 0,
  total_allocated_quantity integer not null default 0,
  total_remaining_shortage integer not null default 0,
  ai_explanation text,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. allocation_items
create table if not exists public.allocation_items (
  id uuid primary key default gen_random_uuid(),
  optimisation_run_id uuid not null references public.optimisation_runs(id) on delete cascade,
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  warehouse_id uuid references public.warehouses(id) on delete set null,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  category text not null,
  item_name text not null,
  requested_quantity integer not null,
  allocated_quantity integer not null,
  remaining_shortage integer not null,
  distance_km double precision not null default 0,
  route_risk_score double precision not null default 50,
  explanation text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 19. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  severity text not null check (severity in ('info', 'warning', 'critical', 'success')),
  title text not null,
  message text not null,
  read boolean not null default false,
  recipient_role text,
  recipient_user_id uuid references public.profiles(id) on delete cascade,
  is_simulated boolean not null default false,
  simulation_session_id uuid references public.simulation_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 20. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  is_simulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Updated_at triggers
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'simulation_sessions', 'incidents', 'affected_regions',
    'emergency_requests', 'request_items', 'suppliers', 'warehouses',
    'inventory_items', 'vehicles', 'deliveries', 'delivery_items',
    'road_reports', 'route_assessments', 'agent_executions', 'agent_messages',
    'optimisation_runs', 'allocation_items', 'notifications', 'audit_logs'
  ] loop
    execute format(
      'drop trigger if exists trg_%I_updated_at on public.%I;
       create trigger trg_%I_updated_at before update on public.%I
       for each row execute function public.set_updated_at();',
      t, t, t, t
    );
  end loop;
end $$;

-- Indexes
create index if not exists idx_incidents_status_sim on public.incidents(status, is_simulated);
create index if not exists idx_requests_status_priority on public.emergency_requests(status, priority, is_simulated);
create index if not exists idx_request_items_request on public.request_items(request_id);
create index if not exists idx_inventory_category_sim on public.inventory_items(category, is_simulated);
create index if not exists idx_vehicles_status_sim on public.vehicles(status, is_simulated);
create index if not exists idx_deliveries_status_sim on public.deliveries(status, is_simulated);
create index if not exists idx_agent_executions_run on public.agent_executions(run_id, agent_key);
create index if not exists idx_agent_messages_run on public.agent_messages(run_id, created_at desc);
create index if not exists idx_notifications_read on public.notifications(read, created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
