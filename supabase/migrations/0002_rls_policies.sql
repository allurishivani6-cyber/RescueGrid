-- RescueGrid AI - Row Level Security (RLS) Policies & Profile Trigger

-- Auto-create profile on Supabase Auth signup (defaults to relief_volunteer; prevents client privilege escalation)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'relief_volunteer');
  -- Self-registration cannot directly claim super_admin
  if requested_role not in ('emergency_coordinator', 'supplier', 'logistics_operator', 'relief_volunteer') then
    requested_role := 'relief_volunteer';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    requested_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role helper function
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.simulation_sessions enable row level security;
alter table public.incidents enable row level security;
alter table public.affected_regions enable row level security;
alter table public.emergency_requests enable row level security;
alter table public.request_items enable row level security;
alter table public.suppliers enable row level security;
alter table public.warehouses enable row level security;
alter table public.inventory_items enable row level security;
alter table public.vehicles enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_items enable row level security;
alter table public.road_reports enable row level security;
alter table public.route_assessments enable row level security;
alter table public.agent_executions enable row level security;
alter table public.agent_messages enable row level security;
alter table public.optimisation_runs enable row level security;
alter table public.allocation_items enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles policies
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (
    id = auth.uid() or public.current_user_role() in ('super_admin', 'emergency_coordinator')
  );

create policy "profiles_update_self_non_role" on public.profiles
  for update using (id = auth.uid() or public.current_user_role() = 'super_admin')
  with check (
    public.current_user_role() = 'super_admin'
    or (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()))
  );

-- Authenticated read access for operational visibility tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'simulation_sessions', 'incidents', 'affected_regions',
    'emergency_requests', 'request_items', 'suppliers', 'warehouses',
    'inventory_items', 'vehicles', 'deliveries', 'delivery_items',
    'road_reports', 'route_assessments', 'agent_executions', 'agent_messages',
    'optimisation_runs', 'allocation_items', 'notifications'
  ] loop
    execute format(
      'drop policy if exists "%s_auth_select" on public.%I;
       create policy "%s_auth_select" on public.%I for select to authenticated using (true);',
      tbl, tbl, tbl, tbl
    );
  end loop;
end $$;

-- Coordinator / Super Admin operational write policies
create policy "incidents_coord_write" on public.incidents
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator'));

create policy "regions_coord_write" on public.affected_regions
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator'));

-- Emergency requests: Volunteers, Coordinators, Super Admin can create/update
create policy "requests_create" on public.emergency_requests
  for insert to authenticated
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'relief_volunteer'));

create policy "requests_update_coord" on public.emergency_requests
  for update to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator') or created_by = auth.uid())
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator') or created_by = auth.uid());

create policy "request_items_write" on public.request_items
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'relief_volunteer'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'relief_volunteer'));

-- Suppliers, Warehouses, Inventory: Supplier (own) or Coordinator/Admin
create policy "suppliers_write" on public.suppliers
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator') or owner_profile_id = auth.uid())
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator') or owner_profile_id = auth.uid());

create policy "warehouses_write" on public.warehouses
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'supplier'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'supplier'));

create policy "inventory_write" on public.inventory_items
  for insert to authenticated
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'supplier'));

create policy "inventory_update" on public.inventory_items
  for update to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'supplier'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'supplier'));

create policy "inventory_delete_admin" on public.inventory_items
  for delete to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator'));

-- Fleet & Deliveries: Logistics Operator + Coordinator + Super Admin
create policy "vehicles_write" on public.vehicles
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator'));

create policy "deliveries_write" on public.deliveries
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator'));

create policy "road_reports_write" on public.road_reports
  for all to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator', 'relief_volunteer'))
  with check (public.current_user_role() in ('super_admin', 'emergency_coordinator', 'logistics_operator', 'relief_volunteer'));

-- Audit logs: read-only for coordinators and admins; written via backend service role
create policy "audit_logs_read_admin" on public.audit_logs
  for select to authenticated
  using (public.current_user_role() in ('super_admin', 'emergency_coordinator'));

-- Notifications: allow authenticated users to mark notifications read
create policy "notifications_update_read" on public.notifications
  for update to authenticated
  using (true)
  with check (true);
