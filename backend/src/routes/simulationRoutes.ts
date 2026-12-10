import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import {
  getSimulationStatus,
  pauseSimulation,
  resetSimulation,
  resumeSimulation,
  startFloodSimulation,
} from '../services/simulationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const simulationRouter = Router();

simulationRouter.use(requireAuth);

simulationRouter.get('/status', async (_req, res, next) => {
  try {
    const status = await getSimulationStatus();
    sendSuccess(res, status);
  } catch (err) {
    next(err);
  }
});

simulationRouter.post(
  '/start',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      const state = await startFloodSimulation(req.user!.email);
      sendSuccess(res, state);
    } catch (err) {
      next(err);
    }
  }
);

simulationRouter.post(
  '/pause',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (_req, res, next) => {
    try {
      const state = await pauseSimulation();
      sendSuccess(res, state);
    } catch (err) {
      next(err);
    }
  }
);

simulationRouter.post(
  '/resume',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (_req, res, next) => {
    try {
      const state = await resumeSimulation();
      sendSuccess(res, state);
    } catch (err) {
      next(err);
    }
  }
);

simulationRouter.post(
  '/reset',
  requireRoles('super_admin', 'emergency_coordinator'),
  async (req, res, next) => {
    try {
      const state = await resetSimulation(req.user!.email);
      sendSuccess(res, state);
    } catch (err) {
      next(err);
    }
  }
);
