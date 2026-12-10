import { z } from 'zod';

export const WeatherAgentOutputSchema = z.object({
  overall_risk: z.enum(['normal', 'elevated', 'severe']),
  affected_region_assessments: z.array(
    z.object({
      region_name: z.string(),
      rainfall_mm: z.number(),
      severity: z.enum(['normal', 'elevated', 'severe']),
      impact_summary: z.string(),
    })
  ),
  coordinator_alert_required: z.boolean(),
  advisory_note: z.string(),
});

export const DemandAgentOutputSchema = z.object({
  total_active_requests: z.number().int().nonnegative(),
  duplicates_detected: z.array(
    z.object({
      request_id: z.string(),
      duplicate_of_id: z.string(),
      reason: z.string(),
    })
  ),
  category_totals: z.record(z.string(), z.number().nonnegative()),
  urgency_summary: z.string(),
  forecast_note: z.string(),
});

export const SupplierAgentOutputSchema = z.object({
  active_suppliers_count: z.number().int().nonnegative(),
  low_stock_alerts: z.array(
    z.object({
      item_name: z.string(),
      warehouse_name: z.string(),
      available_quantity: z.number().int().nonnegative(),
      threshold: z.number().int().nonnegative(),
    })
  ),
  recommended_supplier_ids: z.array(z.string()),
  summary: z.string(),
});

export const FleetAgentOutputSchema = z.object({
  available_vehicles_count: z.number().int().nonnegative(),
  total_available_capacity: z.number().int().nonnegative(),
  recommended_vehicle_ids: z.array(z.string()),
  telemetry_notice: z.string(),
});

export const RouteAgentOutputSchema = z.object({
  evaluated_corridors_count: z.number().int().nonnegative(),
  highest_risk_score: z.number().min(0).max(100),
  unverified_hazards_flagged: z.number().int().nonnegative(),
  safety_disclaimer: z.string(),
  summary: z.string(),
});

export const OptimisationAgentOutputSchema = z.object({
  optimisation_run_id: z.string(),
  total_requested: z.number().int().nonnegative(),
  total_allocated: z.number().int().nonnegative(),
  total_shortage: z.number().int().nonnegative(),
  allocation_explanation: z.string(),
});

export const MonitoringAgentOutputSchema = z.object({
  monitored_deliveries_count: z.number().int().nonnegative(),
  delayed_deliveries_count: z.number().int().nonnegative(),
  reassessment_recommended: z.boolean(),
  monitoring_summary: z.string(),
});

export const CoordinatorAgentOutputSchema = z.object({
  conflicts_detected: z.array(z.string()),
  reassessment_triggered: z.boolean(),
  proposed_deliveries_count: z.number().int().nonnegative(),
  human_approval_required: z.literal(true),
  executive_brief: z.string(),
});
