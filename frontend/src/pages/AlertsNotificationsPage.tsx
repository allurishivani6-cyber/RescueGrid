import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/Feedback';

export const AlertsNotificationsPage: React.FC = () => {
  const { notifications, unreadCount, markAsRead, markAllRead, refreshNotifications } =
    useNotifications();
  const [severityFilter, setSeverityFilter] = useState('all');

  const filtered = notifications.filter(
    (n) => severityFilter === 'all' || n.severity === severityFilter
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Alerts &amp; Notification History</h1>
          <p className="text-xs text-slate-400">
            Operational warnings for weather surges, stock shortages, route hazards, pending approvals, and deliveries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="input-field w-36 text-xs"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
            <option value="success">Success</option>
          </select>
          <button
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="btn-secondary text-xs"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({unreadCount})
          </button>
          <button onClick={refreshNotifications} className="btn-primary text-xs">
            Refresh
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No alerts recorded"
          description="Operational alerts appear automatically as weather, inventory, agent, and delivery events occur."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`command-card p-4 flex flex-wrap items-start justify-between gap-3 ${
                n.read ? 'opacity-65' : 'border-cyan-500/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-white">{n.title}</h2>
                    <StatusBadge
                      status={
                        n.severity === 'critical'
                          ? 'critical'
                          : n.severity === 'warning'
                          ? 'high'
                          : n.severity === 'success'
                          ? 'completed'
                          : 'medium'
                      }
                    />
                    {n.is_simulated && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                        SIM
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {new Date(n.created_at).toLocaleString()} • Type: {n.type}
                  </p>
                </div>
              </div>

              {!n.read && (
                <button
                  onClick={() => markAsRead(n.id)}
                  className="btn-secondary text-[11px] px-2.5 py-1"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
