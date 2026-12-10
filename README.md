# RescueGrid AI

Advanced Multi-Agent Emergency Response & Supply Chain Coordination Platform.

## Architecture Overview

- **Frontend** (`frontend/`): React + TypeScript + Vite + Tailwind CSS + Lucide React + Recharts + Leaflet/OpenStreetMap + React Router.
- **Backend** (`backend/`): Node.js + Express.js + TypeScript + Zod + `@google/genai` (official Google GenAI SDK) + `@supabase/supabase-js` + deterministic optimisation and route-risk engines.
- **Database & Auth** (`supabase/`): PostgreSQL 20-table schema, Row Level Security (RLS) policies for 5 roles (`super_admin`, `emergency_coordinator`, `supplier`, `logistics_operator`, `relief_volunteer`), atomic inventory/vehicle/approval RPCs, and baseline seed data.
- **External Integrations**:
  - **Google Gemini API** (backend-only via `@google/genai`, structured JSON validated with Zod)
  - **Open-Meteo** (live weather telemetry, no API key required)
  - **Google Maps Platform / OSRM / Haversine fallback** (candidate route corridors with transparent risk scores and uncertainty indicators)

## Environment Setup

1. **Backend (`backend/.env`)**: Copy `backend/.env.example` to `backend/.env` and fill in your credentials:
   - `GEMINI_API_KEY` & `GEMINI_MODEL` (e.g. `gemini-2.5-flash`)
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `GOOGLE_MAPS_API_KEY` (optional; falls back to OSRM / Haversine when omitted)
   - `FRONTEND_URL` (e.g. `http://localhost:5173`)
2. **Frontend (`frontend/.env`)**: Copy `frontend/.env.example` to `frontend/.env`:
   - `VITE_API_BASE_URL` (e.g. `http://localhost:4000/api`)
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   - `VITE_MAP_TILE_URL` (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`)

> **Demo / Unconfigured Mode**: If Supabase or Gemini credentials are not yet set, the backend displays a configuration warning and provides a clearly labelled Demo Fallback & Hyderabad Flood Simulation mode for evaluation.

## Database Migrations & Seed (Supabase)

Run the SQL scripts in your Supabase SQL Editor (or via Supabase CLI) in order:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_atomic_rpcs.sql`
4. `supabase/seed.sql`

## Running Locally

```bash
# Terminal 1 - Backend
cd backend
npm install
npm run dev

# Terminal 2 - Frontend
cd frontend
npm install
npm run dev
```

## Testing & Build Verification

```bash
# Backend unit + integration tests & TypeScript build
cd backend
npm test
npm run build

# Frontend TypeScript check & Vite production build
cd frontend
npm run build
```

## Deployment

- **Database**: Supabase (apply migrations `0001`–`0003` + `seed.sql`).
- **Backend (Render)**: Deploy `backend/` using `backend/render.yaml` (`npm install && npm run build`, `npm start`, health check `/api/health`). Set all secret env vars in Render dashboard.
- **Frontend (Vercel)**: Deploy `frontend/` with Vite preset (`npm run build`, output `dist/`, `vercel.json` SPA rewrites). Set `VITE_API_BASE_URL` to your Render backend `/api` URL.
