-- RescueGrid AI - Atomic Database Transactions (PostgreSQL RPCs)
-- Prevents overselling, double inventory allocation, and double vehicle assignment.

create or replace function public.reserve_inventory_atomic(
  p_inventory_item_id uuid,
  p_quantity integer
)
returns public.inventory_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.inventory_items;
begin
  if p_quantity <= 0 then
    raise exception 'Reservation quantity must be greater than zero';
  end if;

  select * into v_row
  from public.inventory_items
  where id = p_inventory_item_id
  for update;

  if not found then
    raise exception 'Inventory item % not found', p_inventory_item_id;
  end if;

  if v_row.available_quantity < p_quantity then
    raise exception 'Insufficient available inventory for % (available: %, requested: %)',
      v_row.product_name, v_row.available_quantity, p_quantity;
  end if;

  update public.inventory_items
  set available_quantity = available_quantity - p_quantity,
      reserved_quantity = reserved_quantity + p_quantity,
      updated_at = now()
  where id = p_inventory_item_id
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.release_inventory_atomic(
  p_inventory_item_id uuid,
  p_quantity integer
)
returns public.inventory_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.inventory_items;
  v_release integer;
begin
  if p_quantity <= 0 then
    raise exception 'Release quantity must be greater than zero';
  end if;

  select * into v_row
  from public.inventory_items
  where id = p_inventory_item_id
  for update;

  if not found then
    raise exception 'Inventory item % not found', p_inventory_item_id;
  end if;

  v_release := least(p_quantity, v_row.reserved_quantity);

  update public.inventory_items
  set available_quantity = available_quantity + v_release,
      reserved_quantity = reserved_quantity - v_release,
      updated_at = now()
  where id = p_inventory_item_id
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.assign_vehicle_atomic(
  p_vehicle_id uuid,
  p_delivery_id uuid
)
returns public.vehicles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vehicle public.vehicles;
begin
  select * into v_vehicle
  from public.vehicles
  where id = p_vehicle_id
  for update;

  if not found then
    raise exception 'Vehicle % not found', p_vehicle_id;
  end if;

  if v_vehicle.status <> 'available' or v_vehicle.assigned_delivery_id is not null then
    raise exception 'Vehicle % is already assigned or unavailable (status: %)',
      v_vehicle.vehicle_code, v_vehicle.status;
  end if;

  update public.vehicles
  set status = 'assigned',
      assigned_delivery_id = p_delivery_id,
      updated_at = now()
  where id = p_vehicle_id
  returning * into v_vehicle;

  update public.deliveries
  set vehicle_id = p_vehicle_id,
      updated_at = now()
  where id = p_delivery_id;

  return v_vehicle;
end;
$$;

create or replace function public.approve_delivery_atomic(
  p_delivery_id uuid,
  p_approver_id uuid,
  p_approver_email text
)
returns public.deliveries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delivery public.deliveries;
  v_item record;
  v_event jsonb;
begin
  select * into v_delivery
  from public.deliveries
  where id = p_delivery_id
  for update;

  if not found then
    raise exception 'Delivery % not found', p_delivery_id;
  end if;

  if v_delivery.status not in ('proposed', 'awaiting_approval') then
    raise exception 'Delivery % cannot be approved in status %', p_delivery_id, v_delivery.status;
  end if;

  -- Reserve inventory for each delivery item
  for v_item in
    select * from public.delivery_items where delivery_id = p_delivery_id
  loop
    if v_item.inventory_item_id is not null then
      perform public.reserve_inventory_atomic(v_item.inventory_item_id, v_item.quantity);
    end if;
  end loop;

  -- Assign vehicle atomically if present and currently available
  if v_delivery.vehicle_id is not null then
    perform public.assign_vehicle_atomic(v_delivery.vehicle_id, p_delivery_id);
  end if;

  v_event := jsonb_build_object(
    'timestamp', now(),
    'status', 'approved',
    'actor', coalesce(p_approver_email, 'authorised_coordinator'),
    'note', 'Human dispatch approval confirmed; inventory reserved atomically.'
  );

  update public.deliveries
  set status = 'approved',
      approved_by = p_approver_id,
      approved_at = now(),
      event_history = coalesce(event_history, '[]'::jsonb) || jsonb_build_array(v_event),
      updated_at = now()
  where id = p_delivery_id
  returning * into v_delivery;

  update public.emergency_requests
  set status = 'approved',
      updated_at = now()
  where id = v_delivery.request_id and status in ('pending', 'analysing');

  return v_delivery;
end;
$$;
