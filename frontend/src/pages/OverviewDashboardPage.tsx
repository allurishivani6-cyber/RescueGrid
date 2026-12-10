import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  MapPin,
  ClipboardList,
  Package,
  Building2,
  Truck,
  Navigation,
  CheckCircle2,
  AlertTriangle,
  Bot,
  FlaskConical,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { useSimulation } from '../context/SimulationContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/rbac';
import {
  AffectedRegion,
  AgentActivityMessage,
  Incident,
  InventoryItem,
} from '../types';
import { StatCard } from '../components/ui/StatCard';
import { ErrorBanner, LoadingState } from '../components/ui/Feedback';
import { DisasterMapCanvas } from '../components/map/DisasterMapCanvas';
import { StatusBadge } from '../components/ui/StatusBadge';

interface OverviewResponse {
  scope: string;
  kpis: {
    activeIncidents: number;
    affectedRegions: number;
    pendingRequests: number;
    totalAvailableInventory: number;
    activeSuppliers: number;
    availableVehicles: number;
    activeDeliveries: number;
    completedDeliveries: number;
    unfulfilledRequirements: number;
  };
  charts: {
    severityDistribution: Array<{ name: string; count: number }>;
    supplyDemandAnalytics: Array<{ category: string; demand: number; available: number }>;
    deliveryStatusSummary: Array<{ status: string; count: number }>;
  };
  recentActivity: AgentActivityMessage[];
  operationalSummary: string;
}

const PIE_COLORS = ['#f43f5e', '#f59e0b', '#38bdf8', '#94a3b8'];

export const OverviewDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { dataMode, simulation, startSimulation, busy: simBusy } = useSimulation();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [regions, setRegions] = useState<AffectedRegion[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, incRes, invRes] = await Promise.all([
        apiRequest<OverviewResponse>(`/analytics/overview?scope=${dataMode}`),
        apiRequest<{ incidents: Incident[]; regions: AffectedRegion[] }>(
          `/incidents?scope=${dataMode}`
        ),
        apiRequest<InventoryItem[]>(`/inventory?scope=${dataMode}`),
      ]);
      setData(overview);
      setIncidents(incRes.incidents);
      setRegions(incRes.regions);
      setInventory(invRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load command overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [dataMode, simulation.active, simulation.currentStep]);

  const handleStartSim = async () => {
    await startSimulation();
    await loadDashboard();
  };

  if (loading && !data) {
    return <LoadingState message="Synchronising RescueGrid command telemetry..." />;
  }

  const k = data?.kpis;
  const isSimScope = dataMode === 'simulation' || (simulation.active && dataMode !== 'live');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Emergency Operations Overview</h1>
          <p className="text-xs text-slate-400">
            Real-time coordination view ({dataMode.toUpperCase()} data scope)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPermission(user?.role, 'run_simulation') && (
            <button
              onClick={handleStartSim}
              disabled={simBusy}
              className="btn-primary text-xs bg-gradient-to-r from-cyan-600 to-blue-600"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {simBusy ? 'Running 8-Agent Sim...' : 'START FLOOD EMERGENCY SIMULATION'}
            </button>
          )}
          <button onClick={loadDashboard} className="btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* 9 KPI Cards */}
      {k && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <StatCard
            label="Active Incidents"
            value={k.activeIncidents}
            icon={AlertOctagon}
            accent="rose"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Affected Regions"
            value={k.affectedRegions}
            icon={MapPin}
            accent="amber"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Pending Requests"
            value={k.pendingRequests}
            icon={ClipboardList}
            accent="amber"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Available Inventory"
            value={k.totalAvailableInventory.toLocaleString()}
            icon={Package}
            accent="cyan"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Available Suppliers"
            value={k.activeSuppliers}
            icon={Building2}
            accent="blue"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Available Vehicles"
            value={k.availableVehicles}
            icon={Truck}
            accent="cyan"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Active Deliveries"
            value={k.activeDeliveries}
            icon={Navigation}
            accent="blue"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Completed Deliveries"
            value={k.completedDeliveries}
            icon={CheckCircle2}
            accent="emerald"
            isSimulated={isSimScope}
          />
          <StatCard
            label="Unfulfilled Demand"
            value={k.unfulfilledRequirements.toLocaleString()}
            icon={AlertTriangle}
            accent={k.unfulfilledRequirements > 0 ? 'rose' : 'emerald'}
            isSimulated={isSimScope}
          />
        </div>
      )}

      {/* AI Operational Summary */}
      {data?.operationalSummary && (
        <div className="glass-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-cyan-500/15 border border-cyan-500/30 p-2 text-cyan-300">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Operational Command Brief
              </p>
              <p className="mt-1 text-sm text-slate-200">{data.operationalSummary}</p>
            </div>
          </div>
          <Link to="/agents" className="btn-secondary text-xs shrink-0">
            Open Agent Command Center
          </Link>
        </div>
      )}

      {/* Charts Row */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="command-card p-4">
            <h2 className="text-sm font-semibold text-white mb-3">
              Supply Demand vs. Available Inventory
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.supplyDemandAnalytics}>
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0a1428',
                      borderColor: '#1e345d',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="demand" name="Requested" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="available" name="Available" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="command-card p-4">
              <h2 className="text-sm font-semibold text-white mb-3">Request Severity Split</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.severityDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={68}
                    >
                      {data.charts.severityDistribution.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1428',
                        borderColor: '#1e345d',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="command-card p-4">
              <h2 className="text-sm font-semibold text-white mb-3">Delivery Status</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.deliveryStatusSummary} layout="vertical">
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="status"
                      stroke="#94a3b8"
                      fontSize={10}
                      width={92}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1428',
                        borderColor: '#1e345d',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" fill="#2dd4bf" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Map Preview + Inventory Availability + Recent Agent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="command-card p-4 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Regional Emergency Map</h2>
            <Link to="/map" className="text-xs text-cyan-400 hover:text-cyan-300">
              Full Interactive Map →
            </Link>
          </div>
          <DisasterMapCanvas incidents={incidents} regions={regions} heightClass="h-72" />
        </div>

        <div className="command-card p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Agent Activity</h2>
            <Link to="/agents" className="text-xs text-cyan-400 hover:text-cyan-300">
              Feed →
            </Link>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {data?.recentActivity && data.recentActivity.length > 0 ? (
              data.recentActivity.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg border border-slate-800 bg-navy-950/70 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-cyan-300">{msg.agent_name}</span>
                    <StatusBadge status={msg.severity === 'error' ? 'failed' : msg.severity === 'warning' ? 'needs_attention' : 'active'} />
                  </div>
                  <p className="text-slate-300 leading-snug">{msg.message}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-8 text-center">
                No agent events recorded yet. Run Orchestration or Start Simulation.
              </p>
            )}
          </div>

          <div className="border-t border-slate-800 pt-2">
            <p className="text-[11px] font-medium text-slate-400 mb-1">
              Top Inventory Stock ({inventory.length} SKU lines)
            </p>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {inventory.slice(0, 4).map((inv) => (
                <div key={inv.id} className="flex justify-between text-[11px]">
                  <span className="text-slate-300 truncate max-w-[180px]">{inv.product_name}</span>
                  <span className="text-cyan-300 font-mono">
                    {inv.available_quantity} {inv.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
