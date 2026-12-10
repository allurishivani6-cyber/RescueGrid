import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetDemoMemoryForTests } from '../src/database/store.js';

const app = createApp();

async function loginAs(role: string) {
  const res = await request(app).post('/api/auth/demo-login').send({ role });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('RescueGrid API End-to-End Integration Tests', () => {
  beforeEach(() => {
    resetDemoMemoryForTests();
  });

  it('enforces authentication and role-based authorisation (RBAC)', async () => {
    const unauth = await request(app).get('/api/requests');
    expect(unauth.status).toBe(401);

    const volunteerToken = await loginAs('relief_volunteer');
    const coordToken = await loginAs('emergency_coordinator');

    // Volunteer cannot approve deliveries or run orchestration
    const forbiddenOrch = await request(app)
      .post('/api/agents/orchestrate')
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ scope: 'live' });
    expect(forbiddenOrch.status).toBe(403);

    // Coordinator can access protected operational endpoints
    const okReq = await request(app)
      .get('/api/requests')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(okReq.status).toBe(200);
  });

  it('supports request creation with duplicate detection and inventory updates/reservations', async () => {
    const coordToken = await loginAs('emergency_coordinator');

    // Create request
    const req1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        requester_name: 'Field Lead',
        location_name: 'Amberpet Relief Shelter',
        region_name: 'Amberpet',
        latitude: 17.391,
        longitude: 78.518,
        priority: 'critical',
        items: [
          {
            category: 'drinking_water',
            item_name: 'Water Jerrycans',
            quantity_requested: 100,
            unit: 'cans',
          },
        ],
      });
    expect(req1.status).toBe(201);
    expect(req1.body.data.duplicate_of_id).toBeNull();

    // Duplicate near same coordinates & category
    const req2 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        requester_name: 'Second Volunteer',
        location_name: 'Amberpet Relief Camp B',
        region_name: 'Amberpet',
        latitude: 17.3915,
        longitude: 78.5182,
        priority: 'high',
        items: [
          {
            category: 'drinking_water',
            item_name: 'Water Jerrycans',
            quantity_requested: 80,
            unit: 'cans',
          },
        ],
      });
    expect(req2.status).toBe(201);
    expect(req2.body.data.duplicate_of_id).toBe(req1.body.data.id);

    // Inventory update + atomic reservation + overselling prevention
    const invList = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${coordToken}`);
    const firstItem = invList.body.data[0];

    const updated = await request(app)
      .patch(`/api/inventory/${firstItem.id}`)
      .set('Authorization', `Bearer ${coordToken}`)
      .send({ available_quantity: 50 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.available_quantity).toBe(50);

    const reserved = await request(app)
      .post(`/api/inventory/${firstItem.id}/reserve`)
      .set('Authorization', `Bearer ${coordToken}`)
      .send({ quantity: 30 });
    expect(reserved.status).toBe(200);
    expect(reserved.body.data.available_quantity).toBe(20);
    expect(reserved.body.data.reserved_quantity).toBe(30);

    // Attempt to oversell remaining 20 with 25
    const oversell = await request(app)
      .post(`/api/inventory/${firstItem.id}/reserve`)
      .set('Authorization', `Bearer ${coordToken}`)
      .send({ quantity: 25 });
    expect(oversell.status).toBe(409);
  });

  it('runs 8-agent orchestration, enforces human approval before dispatch, prevents double vehicle assignment, and resets simulation cleanly', async () => {
    const coordToken = await loginAs('emergency_coordinator');
    const logisticsToken = await loginAs('logistics_operator');

    // Start Hyderabad Flood Simulation (executes all 8 agents)
    const simRes = await request(app)
      .post('/api/simulation/start')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(simRes.status).toBe(200);
    expect(simRes.body.data.active).toBe(true);
    expect(simRes.body.data.currentStep).toBe(8);

    // Verify all 8 agents recorded executions
    const agentStatus = await request(app)
      .get('/api/agents/status')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(agentStatus.status).toBe(200);
    expect(agentStatus.body.data.agents.length).toBe(8);
    expect(agentStatus.body.data.activity_feed.length).toBeGreaterThanOrEqual(8);

    // Proposed deliveries should be awaiting_approval
    const delRes = await request(app)
      .get('/api/deliveries?scope=simulation')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.length).toBeGreaterThan(0);
    const proposed = delRes.body.data[0];
    expect(proposed.status).toBe('awaiting_approval');

    // Cannot dispatch before human approval
    const prematureDispatch = await request(app)
      .patch(`/api/deliveries/${proposed.id}/status`)
      .set('Authorization', `Bearer ${logisticsToken}`)
      .send({ status: 'dispatched' });
    expect(prematureDispatch.status).toBe(409);

    // Logistics operator cannot approve dispatch (RBAC)
    const unauthApprove = await request(app)
      .post(`/api/deliveries/${proposed.id}/approve`)
      .set('Authorization', `Bearer ${logisticsToken}`);
    expect(unauthApprove.status).toBe(403);

    // Coordinator approves dispatch atomically
    const approveRes = await request(app)
      .post(`/api/deliveries/${proposed.id}/approve`)
      .set('Authorization', `Bearer ${coordToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    // Double vehicle assignment blocked if another delivery tries to claim same vehicle
    if (proposed.vehicle_id && delRes.body.data[1]) {
      const doubleAssign = await request(app)
        .post(`/api/deliveries/${delRes.body.data[1].id}/assign-vehicle`)
        .set('Authorization', `Bearer ${logisticsToken}`)
        .send({ vehicle_id: proposed.vehicle_id });
      expect(doubleAssign.status).toBe(409);
    }

    // Now logistics operator can update delivery status to in_transit -> delivered
    const transitRes = await request(app)
      .patch(`/api/deliveries/${proposed.id}/status`)
      .set('Authorization', `Bearer ${logisticsToken}`)
      .send({ status: 'in_transit', note: 'Convoy departed depot' });
    expect(transitRes.status).toBe(200);
    expect(transitRes.body.data.status).toBe('in_transit');

    const deliveredRes = await request(app)
      .patch(`/api/deliveries/${proposed.id}/status`)
      .set('Authorization', `Bearer ${logisticsToken}`)
      .send({ status: 'delivered', note: 'Arrived at shelter' });
    expect(deliveredRes.status).toBe(200);
    expect(deliveredRes.body.data.status).toBe('delivered');

    // Reset simulation clears simulated data while keeping live baseline data intact
    const resetRes = await request(app)
      .post('/api/simulation/reset')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.active).toBe(false);

    const simReqsAfter = await request(app)
      .get('/api/requests?scope=simulation')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(simReqsAfter.body.data.length).toBe(0);

    const liveReqsAfter = await request(app)
      .get('/api/requests?scope=live')
      .set('Authorization', `Bearer ${coordToken}`);
    expect(liveReqsAfter.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
