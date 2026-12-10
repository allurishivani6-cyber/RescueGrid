-- RescueGrid AI - Baseline Seed Data (Non-Simulated Operational Reference Data)
-- Run after migrations 0001, 0002, and 0003.

insert into public.incidents (id, title, disaster_type, severity, status, description, latitude, longitude, is_simulated)
values
  ('11111111-1111-4111-8111-111111111101', 'Musi River Basin Monsoon Surge', 'Urban Flooding', 'high', 'active', 'Elevated river inflow requiring standby relief supplies across central Hyderabad.', 17.3753, 78.4744, false)
on conflict (id) do nothing;

insert into public.affected_regions (id, incident_id, name, district, latitude, longitude, radius_km, population_affected, severity, weather_risk_level, is_simulated)
values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Chaderghat Lowland Zone', 'Hyderabad', 17.3728, 78.4875, 3.5, 14500, 'high', 'elevated', false)
on conflict (id) do nothing;

insert into public.suppliers (id, name, contact_email, contact_phone, status, fulfilment_capacity_score, is_simulated)
values
  ('33333333-3333-4333-8333-333333333301', 'Deccan Relief Logistics Hub', 'dispatch@deccanrelief.org', '+91-40-5550101', 'active', 94, false),
  ('33333333-3333-4333-8333-333333333302', 'Telangana MedSupply Co-op', 'ops@tgmedsupply.org', '+91-40-5550202', 'active', 89, false)
on conflict (id) do nothing;

insert into public.warehouses (id, supplier_id, name, address, latitude, longitude, capacity_units, is_active, is_simulated)
values
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'Uppal Central Relief Depot', 'IDA Uppal, Hyderabad', 17.4018, 78.5602, 25000, true, false),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333302', 'Begumpet Medical Depot', 'Begumpet Main Rd, Hyderabad', 17.4447, 78.4664, 15000, true, false)
on conflict (id) do nothing;

insert into public.inventory_items (id, supplier_id, warehouse_id, product_name, category, available_quantity, reserved_quantity, unit, low_stock_threshold, is_simulated)
values
  ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 'Potable Water Jerrycans (20L)', 'drinking_water', 1200, 0, 'cans', 150, false),
  ('55555555-5555-4555-8555-555555555502', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 'Ready-to-Eat Ration Packs', 'food', 1800, 0, 'packs', 200, false),
  ('55555555-5555-4555-8555-555555555503', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444402', 'Emergency ORS & Antibiotic Kits', 'medicines', 650, 0, 'kits', 100, false),
  ('55555555-5555-4555-8555-555555555504', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444402', 'Trauma First-Aid Kits', 'first_aid_kits', 420, 0, 'kits', 75, false),
  ('55555555-5555-4555-8555-555555555505', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 'Thermal Relief Blankets', 'blankets', 900, 0, 'units', 100, false)
on conflict (id) do nothing;

insert into public.vehicles (id, vehicle_code, vehicle_type, capacity_units, status, current_location_name, latitude, longitude, is_location_simulated, is_simulated)
values
  ('66666666-6666-4666-8666-666666666601', 'RG-TRK-101', 'truck', 800, 'available', 'Uppal Central Relief Depot', 17.4018, 78.5602, true, false),
  ('66666666-6666-4666-8666-666666666602', 'RG-VAN-204', 'van', 350, 'available', 'Begumpet Medical Depot', 17.4447, 78.4664, true, false),
  ('66666666-6666-4666-8666-666666666603', 'RG-BOT-301', 'boat', 250, 'available', 'Hussain Sagar Jetty Staging', 17.4239, 78.4738, true, false)
on conflict (id) do nothing;

insert into public.emergency_requests (id, incident_id, region_id, region_name, requester_name, location_name, latitude, longitude, priority, status, notes, is_simulated)
values
  ('77777777-7777-4777-8777-777777777701', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Chaderghat Lowland Zone', 'Municipal Ward Officer', 'Chaderghat Relief Camp #1', 17.3728, 78.4875, 'high', 'pending', 'Immediate potable water and ORS packs needed for 400 displaced residents.', false)
on conflict (id) do nothing;

insert into public.request_items (id, request_id, category, item_name, quantity_requested, quantity_allocated, unit)
values
  ('88888888-8888-4888-8888-888888888801', '77777777-7777-4777-8777-777777777701', 'drinking_water', 'Potable Water Jerrycans (20L)', 240, 0, 'cans'),
  ('88888888-8888-4888-8888-888888888802', '77777777-7777-4777-8777-777777777701', 'medicines', 'Emergency ORS & Antibiotic Kits', 80, 0, 'kits')
on conflict (id) do nothing;
