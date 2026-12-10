import crypto from 'crypto';
import { db } from '../database/store.js';
import {
  Delivery,
  OptimisationAllocation,
  RouteCandidate,
} from '../types/domain.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { CoordinatorAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from '../agents/baseAgent.js';
import { runWeatherAgent } from '../agents/weatherAgent.js';
import { runDemandAgent } from '../agents/demandAgent.js';
import { runSupplierAgent } from '../agents/supplierAgent.js';
import { runFleetAgent } from '../agents/fleetAgent.js';
import { runRouteAgent } from '../agents/routeAgent.js';
import { runOptimisationAgent } from '../agents/optimisationAgent.js';
import { runMonitoringAgent } from '../agents/monitoringAgent.js';
import { haversineKm } from '../utils/geo.js';

export interface OrchestrationResult {
  runId: string;
  isSimulated: boolean;
  proposedDeliveries: Delivery[];
  optimisationRunId: string;
  conflictsDetected: string[];
  executiveBrief: string;
  agentOutputs: Record<string, unknown>;
}

export async function runCentralOrchestration(params: {
  scope: 'all' | 'live' | 'simulation';
  isSimulated: boolean;
  simulationSessionId?: string | null;
  actorEmail?: string;
}): Promise<OrchestrationResult> {
  const runId = crypto.randomUUID();
  const dataScope = params.isSimulated ? 'simulation' : params.scope;

  const [regions, requests, suppliers, warehouses, inventory, vehicles, roadReports, existingDeliveries] =
    await Promise.all([
      db.listAffectedRegions(dataScope),
      db.listRequests(dataScope),
      db.listSuppliers(dataScope),
      db.listWarehouses(dataScope),
      db.listInventory(dataScope),
      db.listVehicles(dataScope),
      db.listRoadReports(dataScope),
      db.listDeliveries(dataScope),
    ]);

  // Step 1: Weather Intelligence Agent
  const weatherOut = await runWeatherAgent({
    runId,
    regions,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  // Step 2: Emergency Demand Agent
  const demandOut = await runDemandAgent({
    runId,
    requests,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  // Step 3: Supplier Intelligence Agent
  const supplierOut = await runSupplierAgent({
    runId,
    suppliers,
    inventory,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  // Step 4: Fleet Management Agent
  const fleetOut = await runFleetAgent({
    runId,
    vehicles,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  // Step 5: Route Intelligence Agent
  const routeOut = await runRouteAgent({
    runId,
    warehouses,
    requests,
    roadReports,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  // Step 6: Resource Optimisation Agent
  const optimisationOut = await runOptimisationAgent({
    runId,
    requests,
    inventory,
    suppliers,
    warehouses,
    vehicles,
    roadReports,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  const allocations = (optimisationOut.allocations as OptimisationAllocation[]) || [];
  const corridorMap = (routeOut.corridorMap as Record<string, RouteCandidate[]>) || {};

  // Step 7: Central AI Coordination Agent consolidates & creates awaiting_approval delivery proposals
  const coordinatorOut = await runTrackedAgent({
    runId,
    agentKey: 'central_coordination',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const conflicts: string[] = [];
      if (
        weatherOut.overall_risk === 'severe' &&
        Number(routeOut.unverified_hazards_flagged ?? 0) > 0
      ) {
        conflicts.push(
          'Severe weather indicators overlap with unverified road hazard reports — field verification mandatory prior to dispatch.'
        );
      }
      if (Number(optimisationOut.total_remaining_shortage ?? 0) > 0) {
        conflicts.push(
          `Demand exceeds verified regional inventory/vehicle capacity by ${optimisationOut.total_remaining_shortage} units.`
        );
      }
      if (Array.isArray(demandOut.duplicates_detected) && demandOut.duplicates_detected.length > 0) {
        conflicts.push(
          `${demandOut.duplicates_detected.length} potential duplicate request(s) flagged for coordinator review.`
        );
      }

      // Group positive allocations by request_id + warehouse_id into proposed delivery plans
      const grouped = new Map<string, OptimisationAllocation[]>();
      for (const alloc of allocations) {
        if (alloc.allocated_quantity <= 0 || !alloc.warehouse_id || !alloc.supplier_id) continue;
        // Avoid duplicating an already awaiting_approval/active delivery for the same request+warehouse
        const alreadyExists = existingDeliveries.some(
          (d) =>
            d.request_id === alloc.request_id &&
            d.warehouse_id === alloc.warehouse_id &&
            !['cancelled', 'failed'].includes(d.status)
        );
        if (alreadyExists) continue;

        const key = `${alloc.request_id}::${alloc.warehouse_id}`;
        const arr = grouped.get(key) || [];
        arr.push(alloc);
        grouped.set(key, arr);
      }

      const proposedDeliveries: Delivery[] = [];
      for (const [, group] of grouped) {
        const first = group[0];
        const req = requests.find((r) => r.id === first.request_id);
        const wh = warehouses.find((w) => w.id === first.warehouse_id);
        if (!req || !wh) continue;

        const bestRoute = corridorMap[req.id]?.[0];
        const distKm = bestRoute?.distance_km ?? haversineKm(wh.latitude, wh.longitude, req.latitude, req.longitude);
        const estMins = bestRoute?.duration_minutes ?? Math.max(12, Math.round((distKm / 26) * 60));
        const coords: [number, number][] = bestRoute?.coordinates ?? [
          [wh.latitude, wh.longitude],
          [req.latitude, req.longitude],
        ];

        const created = await db.createDelivery({
          request_id: req.id,
          supplier_id: first.supplier_id!,
          supplier_name: first.supplier_name || undefined,
          warehouse_id: wh.id,
          origin_name: wh.name,
          origin_lat: wh.latitude,
          origin_lng: wh.longitude,
          destination_name: req.location_name,
          destination_lat: req.latitude,
          destination_lng: req.longitude,
          vehicle_id: first.vehicle_id ?? null,
          vehicle_code: first.vehicle_code ?? null,
          status: 'awaiting_approval',
          route_risk_score: bestRoute?.risk_score ?? first.route_risk_score,
          estimated_duration_minutes: estMins,
          distance_km: distKm,
          route_summary:
            bestRoute?.uncertainty_warning ||
            'Advisory route generated. Verify ground passability before dispatch.',
          route_coordinates: coords,
          requires_approval: true,
          approved_by: null,
          approved_at: null,
          is_simulated: params.isSimulated,
          simulation_session_id: params.simulationSessionId ?? null,
          items: group.map((g) => ({
            inventory_item_id: g.inventory_item_id ?? null,
            category: g.category,
            item_name: g.item_name,
            quantity: g.allocated_quantity,
            unit: 'units',
          })),
          event_history: [
            {
              timestamp: new Date().toISOString(),
              status: 'awaiting_approval',
              actor: 'Central AI Coordination Agent',
              note: 'Proposed delivery generated by multi-agent orchestration. Pending mandatory human approval.',
            },
          ],
        });
        proposedDeliveries.push(created);
      }

      if (proposedDeliveries.length > 0) {
        await db.addNotification({
          type: 'pending_approval',
          severity: 'warning',
          title: 'Human Approval Required for Proposed Dispatches',
          message: `Coordinator Agent submitted ${proposedDeliveries.length} proposed delivery plan(s) for human dispatch approval.`,
          is_simulated: params.isSimulated,
          simulation_session_id: params.simulationSessionId ?? null,
        });
      }

      const ai = await generateStructuredAgentJson({
        agentName: 'Central AI Coordination Agent',
        systemInstruction:
          'You are the Central AI Coordination Agent for RescueGrid AI. Consolidate findings from all 7 specialised agents. Always state human_approval_required=true.',
        prompt: JSON.stringify({
          conflicts,
          proposed_deliveries_count: proposedDeliveries.length,
          optimisation_summary: {
            requested: optimisationOut.total_requested_quantity,
            allocated: optimisationOut.total_allocated_quantity,
            shortage: optimisationOut.total_remaining_shortage,
          },
        }),
        schema: CoordinatorAgentOutputSchema,
        fallback: () => ({
          conflicts_detected: conflicts,
          reassessment_triggered: false,
          proposed_deliveries_count: proposedDeliveries.length,
          human_approval_required: true as const,
          executive_brief: `Orchestration complete: ${proposedDeliveries.length} delivery proposal(s) queued for human approval. Total matched ${optimisationOut.total_allocated_quantity} units; remaining shortage ${optimisationOut.total_remaining_shortage} units.`,
        }),
      });

      return {
        summary: `Coordinator Agent submitted ${proposedDeliveries.length} proposed delivery plan(s) for human approval.`,
        status: proposedDeliveries.length > 0 ? 'waiting_for_approval' : 'completed',
        activitySeverity: proposedDeliveries.length > 0 ? 'warning' : 'success',
        output: {
          ...ai.data,
          proposedDeliveries,
          provider: ai.provider,
        },
      };
    },
  });

  // Step 8: Delivery Monitoring Agent
  const updatedDeliveries = await db.listDeliveries(dataScope);
  const monitoringOut = await runMonitoringAgent({
    runId,
    deliveries: updatedDeliveries,
    roadReports,
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
  });

  await db.addAuditLog({
    actor_email: params.actorEmail || 'system_orchestrator',
    actor_role: 'ai_orchestration',
    action: 'MULTI_AGENT_ORCHESTRATION_RUN',
    entity_type: 'orchestration_run',
    entity_id: runId,
    details: {
      is_simulated: params.isSimulated,
      proposed_deliveries: (coordinatorOut.proposedDeliveries as Delivery[]).length,
      total_allocated: optimisationOut.total_allocated_quantity,
      total_shortage: optimisationOut.total_remaining_shortage,
    },
    is_simulated: params.isSimulated,
  });

  return {
    runId,
    isSimulated: params.isSimulated,
    proposedDeliveries: (coordinatorOut.proposedDeliveries as Delivery[]) || [],
    optimisationRunId: String(optimisationOut.optimisation_run_id || ''),
    conflictsDetected: (coordinatorOut.conflicts_detected as string[]) || [],
    executiveBrief: String(coordinatorOut.executive_brief || ''),
    agentOutputs: {
      weather: weatherOut,
      demand: demandOut,
      supplier: supplierOut,
      fleet: fleetOut,
      route: routeOut,
      optimisation: optimisationOut,
      coordinator: coordinatorOut,
      monitoring: monitoringOut,
    },
  };
}
