import { Router } from 'express';
import { AGENT_REGISTRY } from '../agents/baseAgent.js';
import { db } from '../database/store.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { EvaluateRouteSchema } from '../validators/schemas.js';
import { runCentralOrchestration } from '../orchestration/orchestrationEngine.js';
import { computeDeterministicOptimisation } from '../optimisation/allocationEngine.js';
import { assessCandidateRoutes } from '../optimisation/routeRiskEngine.js';
import { fetchWeatherForPoint } from '../integrations/weatherProvider.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.get('/agents/status', async (_req, res, next) => {
  try {
    const [executions, messages] = await Promise.all([
      db.listAgentExecutions(150),
      db.listAgentMessages(100),
    ]);

    const agents = AGENT_REGISTRY.map((meta) => {
      const agentExecs = executions.filter((e) => e.agent_key === meta.agent_key);
      const latest = agentExecs[0];
      return {
        agent_key: meta.agent_key,
        agent_name: meta.agent_name,
        responsibilities: meta.responsibilities,
        status: latest?.status || 'idle',
        last_execution_time: latest?.created_at || null,
        latest_result: latest?.output_payload || null,
        tasks_completed: agentExecs.filter(
          (e) => e.status === 'completed' || e.status === 'waiting_for_approval'
        ).length,
        last_error: latest?.error_message || null,
        history: agentExecs.slice(0, 8).map((e) => ({
          id: e.id,
          run_id: e.run_id,
          status: e.status,
          summary: e.summary,
          executed_at: e.created_at,
          duration_ms: e.duration_ms,
        })),
      };
    });

    sendSuccess(res, { agents, activity_feed: messages });
  } catch (err) {
    next(err);
  }
});

aiRouter.post(
  '/agents/orchestrate',
  aiLimiter,
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      const scope =
        req.body?.scope === 'simulation'
          ? 'simulation'
          : req.body?.scope === 'live'
          ? 'live'
          : 'all';
      const isSimulated = scope === 'simulation';

      const result = await runCentralOrchestration({
        scope,
        isSimulated,
        actorEmail: req.user?.email,
      });
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

aiRouter.get('/optimisation/runs', async (_req, res, next) => {
  try {
    const runs = await db.listOptimisationRuns();
    sendSuccess(res, runs);
  } catch (err) {
    next(err);
  }
});

aiRouter.post(
  '/optimisation/run',
  aiLimiter,
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      const scope =
        req.body?.scope === 'simulation'
          ? 'simulation'
          : req.body?.scope === 'live'
          ? 'live'
          : 'all';
      const [requests, inventory, suppliers, warehouses, vehicles, roadReports] = await Promise.all([
        db.listRequests(scope),
        db.listInventory(scope),
        db.listSuppliers(scope),
        db.listWarehouses(scope),
        db.listVehicles(scope),
        db.listRoadReports(scope),
      ]);

      const calc = computeDeterministicOptimisation({
        requests,
        inventory,
        suppliers,
        warehouses,
        vehicles,
        roadReports,
      });

      const saved = await db.saveOptimisationRun({
        ...calc,
        ai_explanation: `Deterministic priority-fairness allocation matched ${calc.total_allocated_quantity} of ${calc.total_requested_quantity} requested units across active regions (${calc.total_remaining_shortage} shortage).`,
        is_simulated: scope === 'simulation',
        simulation_session_id: null,
      });

      sendSuccess(res, saved);
    } catch (err) {
      next(err);
    }
  }
);

aiRouter.post('/routes/evaluate', validateBody(EvaluateRouteSchema), async (req, res, next) => {
  try {
    const {
      origin_lat,
      origin_lng,
      destination_lat,
      destination_lng,
      include_simulated,
    } = req.body;
    const scope = include_simulated ? 'all' : 'live';
    const [roadReports, weather] = await Promise.all([
      db.listRoadReports(scope),
      fetchWeatherForPoint(destination_lat, destination_lng, false),
    ]);

    const candidates = await assessCandidateRoutes({
      originLat: origin_lat,
      originLng: origin_lng,
      destLat: destination_lat,
      destLng: destination_lng,
      roadReports,
      weather,
      skipExternalRouting: false,
    });

    sendSuccess(res, { weather, candidates });
  } catch (err) {
    next(err);
  }
});
