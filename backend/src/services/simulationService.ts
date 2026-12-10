import { db } from '../database/store.js';
import { runCentralOrchestration, OrchestrationResult } from '../orchestration/orchestrationEngine.js';

interface RuntimeSimState {
  active: boolean;
  paused: boolean;
  sessionId: string | null;
  scenarioName: string | null;
  startedAt: string | null;
  currentStep: number;
  totalSteps: number;
  lastOrchestration: OrchestrationResult | null;
}

const simState: RuntimeSimState = {
  active: false,
  paused: false,
  sessionId: null,
  scenarioName: null,
  startedAt: null,
  currentStep: 0,
  totalSteps: 8,
  lastOrchestration: null,
};

export async function getSimulationStatus() {
  const history = await db.listSimulationSessions();
  return {
    active: simState.active,
    paused: simState.paused,
    sessionId: simState.sessionId,
    scenarioName: simState.scenarioName,
    startedAt: simState.startedAt,
    currentStep: simState.currentStep,
    totalSteps: simState.totalSteps,
    lastOrchestration: simState.lastOrchestration,
    history,
  };
}

export async function startFloodSimulation(actorEmail: string) {
  // Clean previous simulated records before starting fresh deterministic scenario
  await db.clearSimulatedData();

  const session = await db.createSimulationSession({
    scenario_name: 'Hyderabad Monsoon Flash Flood Emergency',
    status: 'running',
    current_step: 0,
    total_steps: 8,
    summary: 'Deterministic 3-zone Hyderabad flood response simulation.',
  });

  simState.active = true;
  simState.paused = false;
  simState.sessionId = session.id;
  simState.scenarioName = session.scenario_name;
  simState.startedAt = session.started_at;
  simState.currentStep = 1;

  // 1. Incident
  const incident = await db.createIncident({
    title: 'SIM: Hyderabad Monsoon Flash Flood & Musi Overflow',
    disaster_type: 'Flash Flood',
    severity: 'critical',
    status: 'active',
    description:
      'Simulated severe monsoon cloudburst (>110mm/6h) inundating 3 Hyderabad urban corridors.',
    latitude: 17.385,
    longitude: 78.4867,
    is_simulated: true,
    simulation_session_id: session.id,
  });

  // 2. Three affected regions in Hyderabad
  const regionA = await db.createAffectedRegion({
    incident_id: incident.id,
    name: 'SIM: Musi Riverbank — Chaderghat Sector',
    district: 'Hyderabad Central',
    latitude: 17.3728,
    longitude: 78.4875,
    radius_km: 3.2,
    population_affected: 18500,
    severity: 'critical',
    weather_risk_level: 'severe',
    is_simulated: true,
    simulation_session_id: session.id,
  });

  const regionB = await db.createAffectedRegion({
    incident_id: incident.id,
    name: 'SIM: Falaknuma — Old City Lowlands',
    district: 'Hyderabad South',
    latitude: 17.3315,
    longitude: 78.4673,
    radius_km: 4.0,
    population_affected: 22000,
    severity: 'high',
    weather_risk_level: 'severe',
    is_simulated: true,
    simulation_session_id: session.id,
  });

  const regionC = await db.createAffectedRegion({
    incident_id: incident.id,
    name: 'SIM: Begumpet — Balkampet Nala Corridor',
    district: 'Hyderabad North',
    latitude: 17.4435,
    longitude: 78.4562,
    radius_km: 2.8,
    population_affected: 9800,
    severity: 'medium',
    weather_risk_level: 'elevated',
    is_simulated: true,
    simulation_session_id: session.id,
  });

  // 3. Several regional suppliers & warehouses
  const sup1 = await db.createSupplier(
    {
      name: 'SIM: Charminar Relief Cooperative',
      contact_email: 'sim-charminar@rescuegrid.org',
      contact_phone: '+91-40-0000111',
      status: 'active',
      fulfilment_capacity_score: 92,
      is_simulated: true,
      simulation_session_id: session.id,
    },
    {
      name: 'SIM: LB Nagar East Depot',
      address: 'LB Nagar Ring Rd, Hyderabad',
      latitude: 17.3457,
      longitude: 78.5522,
      capacity_units: 20000,
    }
  );

  const sup2 = await db.createSupplier(
    {
      name: 'SIM: Secunderabad Med & Water Trust',
      contact_email: 'sim-secbad@rescuegrid.org',
      contact_phone: '+91-40-0000222',
      status: 'active',
      fulfilment_capacity_score: 88,
      is_simulated: true,
      simulation_session_id: session.id,
    },
    {
      name: 'SIM: Bowenpally North Staging Hub',
      address: 'Bowenpally Main Rd, Secunderabad',
      latitude: 17.4685,
      longitude: 78.4772,
      capacity_units: 18000,
    }
  );

  const wh1 = sup1.warehouses[0];
  const wh2 = sup2.warehouses[0];

  // 4. Simulated Inventory (intentionally constrained on medicines/equipment to showcase partial fulfilment + shortage alerts)
  await Promise.all([
    db.createInventoryItem({
      supplier_id: sup1.id,
      warehouse_id: wh1.id,
      product_name: 'SIM Water Cans (20L)',
      category: 'drinking_water',
      available_quantity: 550,
      unit: 'cans',
      low_stock_threshold: 100,
      expiry_date: null,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup1.id,
      warehouse_id: wh1.id,
      product_name: 'SIM Hot Meal & Dry Ration Kits',
      category: 'food',
      available_quantity: 700,
      unit: 'packs',
      low_stock_threshold: 120,
      expiry_date: '2027-05-01',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup1.id,
      warehouse_id: wh1.id,
      product_name: 'SIM Thermal Blankets',
      category: 'blankets',
      available_quantity: 350,
      unit: 'units',
      low_stock_threshold: 60,
      expiry_date: null,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup2.id,
      warehouse_id: wh2.id,
      product_name: 'SIM Water Cans (20L) North',
      category: 'drinking_water',
      available_quantity: 420,
      unit: 'cans',
      low_stock_threshold: 100,
      expiry_date: null,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup2.id,
      warehouse_id: wh2.id,
      product_name: 'SIM Floodwater Antibiotic & ORS Packs',
      category: 'medicines',
      available_quantity: 140,
      unit: 'kits',
      low_stock_threshold: 50,
      expiry_date: '2027-02-01',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup2.id,
      warehouse_id: wh2.id,
      product_name: 'SIM Trauma First-Aid Kits',
      category: 'first_aid_kits',
      available_quantity: 180,
      unit: 'kits',
      low_stock_threshold: 40,
      expiry_date: '2027-11-01',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createInventoryItem({
      supplier_id: sup2.id,
      warehouse_id: wh2.id,
      product_name: 'SIM Hygiene & Sanitation Kits',
      category: 'hygiene_kits',
      available_quantity: 220,
      unit: 'kits',
      low_stock_threshold: 50,
      expiry_date: null,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
  ]);

  // 5. Multiple Simulated Vehicles
  await Promise.all([
    db.createVehicle({
      vehicle_code: 'SIM-TRK-01',
      vehicle_type: 'truck',
      capacity_units: 750,
      current_location_name: 'LB Nagar East Depot',
      latitude: 17.3457,
      longitude: 78.5522,
      is_location_simulated: true,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createVehicle({
      vehicle_code: 'SIM-VAN-02',
      vehicle_type: 'van',
      capacity_units: 420,
      current_location_name: 'Bowenpally North Staging Hub',
      latitude: 17.4685,
      longitude: 78.4772,
      is_location_simulated: true,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createVehicle({
      vehicle_code: 'SIM-BOT-03',
      vehicle_type: 'boat',
      capacity_units: 300,
      current_location_name: 'Tank Bund Rescue Staging',
      latitude: 17.4126,
      longitude: 78.4799,
      is_location_simulated: true,
      is_simulated: true,
      simulation_session_id: session.id,
    }),
  ]);

  // 6. Mixture of verified and unverified road reports
  await Promise.all([
    db.createRoadReport({
      road_name: 'SIM: Musi River Chaderghat Low Bridge',
      latitude: 17.3748,
      longitude: 78.486,
      condition: 'flooded',
      verified: true,
      source: 'GHMC Flood Control (Simulated)',
      notes: 'Verified 1.2m waterlogging; heavy vehicles advised to detour.',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createRoadReport({
      road_name: 'SIM: Koti - Abids Junction',
      latitude: 17.386,
      longitude: 78.481,
      condition: 'blocked',
      verified: false,
      source: 'Citizen Social Report (Unverified)',
      notes: 'Unverified report of fallen transformer blocking eastbound lane.',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
    db.createRoadReport({
      road_name: 'SIM: Inner Ring Road Amberpet Flyover',
      latitude: 17.392,
      longitude: 78.518,
      condition: 'clear',
      verified: true,
      source: 'Traffic Patrol Unit (Simulated)',
      notes: 'Elevated flyover currently clear for relief convoys.',
      is_simulated: true,
      simulation_session_id: session.id,
    }),
  ]);

  // 7. Multiple Emergency Requests across the 3 regions
  await Promise.all([
    db.createRequest({
      incident_id: incident.id,
      region_id: regionA.id,
      region_name: regionA.name,
      requester_name: 'SIM: Chaderghat Shelter Lead',
      location_name: 'Chaderghat Municipal School Camp',
      latitude: 17.3728,
      longitude: 78.4875,
      priority: 'critical',
      status: 'pending',
      notes: '650 stranded residents without potable water or medical kits.',
      duplicate_of_id: null,
      is_simulated: true,
      simulation_session_id: session.id,
      items: [
        { category: 'drinking_water', item_name: 'Drinking Water (20L)', quantity_requested: 450, unit: 'cans' },
        { category: 'medicines', item_name: 'ORS & Antibiotics', quantity_requested: 180, unit: 'kits' },
        { category: 'food', item_name: 'Ration Packs', quantity_requested: 350, unit: 'packs' },
      ],
    }),
    db.createRequest({
      incident_id: incident.id,
      region_id: regionB.id,
      region_name: regionB.name,
      requester_name: 'SIM: Falaknuma Relief Desk',
      location_name: 'Falaknuma Community Hall Shelter',
      latitude: 17.3315,
      longitude: 78.4673,
      priority: 'high',
      status: 'pending',
      notes: 'Flooded ground-floor homes; blankets and drinking water urgent.',
      duplicate_of_id: null,
      is_simulated: true,
      simulation_session_id: session.id,
      items: [
        { category: 'drinking_water', item_name: 'Drinking Water (20L)', quantity_requested: 350, unit: 'cans' },
        { category: 'blankets', item_name: 'Thermal Blankets', quantity_requested: 250, unit: 'units' },
        { category: 'first_aid_kits', item_name: 'First-Aid Kits', quantity_requested: 120, unit: 'kits' },
      ],
    }),
    db.createRequest({
      incident_id: incident.id,
      region_id: regionC.id,
      region_name: regionC.name,
      requester_name: 'SIM: Begumpet Ward Volunteer',
      location_name: 'Balkampet Community Clinic',
      latitude: 17.4435,
      longitude: 78.4562,
      priority: 'medium',
      status: 'pending',
      notes: 'Hygiene kits and emergency dewatering pumps needed.',
      duplicate_of_id: null,
      is_simulated: true,
      simulation_session_id: session.id,
      items: [
        { category: 'hygiene_kits', item_name: 'Hygiene Kits', quantity_requested: 180, unit: 'kits' },
        { category: 'emergency_equipment', item_name: 'Submersible Pumps', quantity_requested: 25, unit: 'units' },
      ],
    }),
  ]);

  // 8. Run full 8-agent orchestration workflow
  const orchestration = await runCentralOrchestration({
    scope: 'simulation',
    isSimulated: true,
    simulationSessionId: session.id,
    actorEmail,
  });

  simState.currentStep = 8;
  simState.lastOrchestration = orchestration;

  await db.updateSimulationSession(session.id, {
    status: 'running',
    current_step: 8,
    summary: `Generated ${orchestration.proposedDeliveries.length} proposed delivery plan(s) awaiting human approval.`,
  });

  return getSimulationStatus();
}

export async function pauseSimulation() {
  if (simState.active && simState.sessionId) {
    simState.paused = true;
    await db.updateSimulationSession(simState.sessionId, { status: 'paused' });
  }
  return getSimulationStatus();
}

export async function resumeSimulation() {
  if (simState.active && simState.sessionId) {
    simState.paused = false;
    await db.updateSimulationSession(simState.sessionId, { status: 'running' });
  }
  return getSimulationStatus();
}

export async function resetSimulation(actorEmail: string) {
  await db.clearSimulatedData();
  simState.active = false;
  simState.paused = false;
  simState.sessionId = null;
  simState.scenarioName = null;
  simState.startedAt = null;
  simState.currentStep = 0;
  simState.lastOrchestration = null;

  await db.addAuditLog({
    actor_email: actorEmail,
    actor_role: 'coordinator',
    action: 'SIMULATION_RESET',
    entity_type: 'simulation_session',
    details: { message: 'All simulated records cleared without affecting live operational data.' },
    is_simulated: true,
  });

  return getSimulationStatus();
}
