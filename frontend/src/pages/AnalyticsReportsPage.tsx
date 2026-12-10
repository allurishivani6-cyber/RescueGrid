import React, { useEffect, useState } from 'react';
import { Download, BarChart3, FlaskConical } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { ErrorBanner, LoadingState, ConfigWarningBanner } from '../components/ui/Feedback';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ReportsResponse {
  scope: 'live' | 'simulation';
  isSimulatedReport: boolean;
  summary: {
    totalRequests: number;
    totalDeliveries: number;
    deliveredCount: number;
    completionRate: number;
    avgFulfilmentMinutes: number;
  };
  supplierPerformance: Array<{
    id: string;
    name: string;
    capacity_score: number;
    available_stock: number;
    assigned_deliveries: number;
    completed_deliveries: number;
  }>;
  vehicleUtilisation: Array<{
    vehicle_code: string;
    vehicle_type: string;
    capacity_units: number;
    status: string;
    utilised: number;
  }>;
  regionalShortage: Array<{
    region: string;
    requested: number;
    allocated: number;
    shortage: number;
  }>;
}

export const AnalyticsReportsPage: React.FC = () => {
  const [reportScope, setReportScope] = useState<'live' | 'simulation'>('live');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ReportsResponse>(
        `/analytics/reports?scope=${reportScope}&from=${encodeURIComponent(dateFrom)}&to=${encodeURIComponent(dateTo)}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [reportScope]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Section', 'Name', 'Metric1', 'Metric2', 'Metric3', 'Simulated'],
      ...data.regionalShortage.map((r) => [
        'Regional Shortage',
        r.region,
        `Requested:${r.requested}`,
        `Allocated:${r.allocated}`,
        `Shortage:${r.shortage}`,
        String(data.isSimulatedReport),
      ]),
      ...data.supplierPerformance.map((s) => [
        'Supplier Performance',
        s.name,
        `Score:${s.capacity_score}`,
        `Stock:${s.available_stock}`,
        `Delivered:${s.completed_deliveries}/${s.assigned_deliveries}`,
        String(data.isSimulatedReport),
      ]),
    ];

    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rescuegrid-analytics-${reportScope}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Analytics &amp; Operational Reports</h1>
          <p className="text-xs text-slate-400">
            Live historical performance is strictly separated from simulated demonstration metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={exportCsv} disabled={!data} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="command-card p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex rounded-lg border border-slate-700 bg-navy-950 p-0.5">
          <button
            onClick={() => setReportScope('live')}
            className={`rounded-md px-3 py-1 font-medium ${
              reportScope === 'live' ? 'bg-cyan-600 text-white' : 'text-slate-400'
            }`}
          >
            Live Historical Data
          </button>
          <button
            onClick={() => setReportScope('simulation')}
            className={`rounded-md px-3 py-1 font-medium flex items-center gap-1 ${
              reportScope === 'simulation' ? 'bg-amber-600 text-white' : 'text-slate-400'
            }`}
          >
            <FlaskConical className="h-3 w-3" />
            Simulated Data
          </button>
        </div>

        <input
          type="date"
          aria-label="From date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="input-field w-40"
        />
        <input
          type="date"
          aria-label="To date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="input-field w-40"
        />
        <button onClick={loadReports} className="btn-primary text-xs">
          Apply Filters
        </button>
      </div>

      {data?.isSimulatedReport && (
        <ConfigWarningBanner
          title="Simulated Analytics Scope"
          message="You are viewing metrics from the Emergency Simulation dataset. These figures are excluded from Live Historical Reports."
        />
      )}

      {error && <ErrorBanner message={error} onRetry={loadReports} />}

      {loading || !data ? (
        <LoadingState />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Total Requests</p>
              <p className="mt-1 text-2xl font-bold text-white">{data.summary.totalRequests}</p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Delivery Completion Rate</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">
                {data.summary.completionRate}%
              </p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Avg Estimated Fulfilment</p>
              <p className="mt-1 text-2xl font-bold text-cyan-300">
                {data.summary.avgFulfilmentMinutes} min
              </p>
            </div>
            <div className="command-card p-4">
              <p className="text-xs text-slate-400">Completed / Total Deliveries</p>
              <p className="mt-1 text-2xl font-bold text-white">
                {data.summary.deliveredCount} / {data.summary.totalDeliveries}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="command-card p-4">
              <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-cyan-400" />
                Regional Shortage Analysis
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.regionalShortage}>
                    <XAxis dataKey="region" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1428',
                        borderColor: '#1e345d',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="requested" name="Requested" fill="#38bdf8" />
                    <Bar dataKey="allocated" name="Allocated" fill="#10b981" />
                    <Bar dataKey="shortage" name="Shortage" fill="#f43f5e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="command-card p-4 overflow-x-auto">
              <h2 className="text-sm font-semibold text-white mb-3">Supplier Performance</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2">Supplier</th>
                    <th className="py-2">Score</th>
                    <th className="py-2">Available Stock</th>
                    <th className="py-2">Deliveries</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {data.supplierPerformance.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 font-medium text-white">{s.name}</td>
                      <td className="py-2 text-cyan-300">{s.capacity_score}/100</td>
                      <td className="py-2 font-mono">{s.available_stock}</td>
                      <td className="py-2">
                        {s.completed_deliveries}/{s.assigned_deliveries}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="command-card p-4">
            <h2 className="text-sm font-semibold text-white mb-3">Vehicle Utilisation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.vehicleUtilisation.map((v) => (
                <div
                  key={v.vehicle_code}
                  className="rounded-lg border border-slate-800 bg-navy-950/70 p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{v.vehicle_code}</p>
                    <p className="text-slate-400 capitalize">
                      {v.vehicle_type} • {v.capacity_units} cap
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
