import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  Activity,
  FlaskConical,
  LogOut,
  User as UserIcon,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { useNotifications } from '../../context/NotificationContext';
import { ROLE_LABELS } from '../../lib/rbac';

interface TopbarProps {
  onMenuClick: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onMenuClick }) => {
  const navigate = useNavigate();
  const { user, signOut, configStatus, isDemoAuth } = useAuth();
  const { simulation, dataMode, setDataMode } = useSimulation();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/requests?search=${encodeURIComponent(q)}`);
  };

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-slate-800/80 bg-navy-950/90 backdrop-blur-md px-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-400 hover:bg-navy-800 hover:text-slate-100 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 lg:hidden">
          <ShieldAlert className="h-5 w-5 text-cyan-400" />
          <span className="font-bold text-sm text-white">RescueGrid AI</span>
        </div>

        {/* Operational Status */}
        <div className="hidden md:flex items-center gap-2 rounded-full border border-slate-800 bg-navy-900 px-3 py-1 text-xs">
          <Activity
            className={`h-3.5 w-3.5 ${
              configStatus?.mode === 'live' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          />
          <span className="text-slate-400">Status:</span>
          <span className="font-medium text-slate-200">
            {configStatus?.mode === 'live' ? 'Live Connected' : 'Demo / Unconfigured'}
          </span>
        </div>

        {/* Simulation Mode Indicator & Data Filter */}
        <div className="flex items-center gap-1.5 rounded-full border border-slate-800 bg-navy-900 px-2.5 py-1 text-xs">
          <FlaskConical
            className={`h-3.5 w-3.5 ${
              simulation.active ? 'text-amber-400 animate-pulse' : 'text-slate-400'
            }`}
          />
          <span className="hidden sm:inline text-slate-400">Sim:</span>
          <span
            className={`font-semibold ${
              simulation.active
                ? simulation.paused
                  ? 'text-amber-300'
                  : 'text-cyan-300'
                : 'text-slate-400'
            }`}
          >
            {simulation.active ? (simulation.paused ? 'Paused' : 'Active') : 'Standby'}
          </span>
          <select
            aria-label="Data view scope"
            value={dataMode}
            onChange={(e) => setDataMode(e.target.value as 'all' | 'live' | 'simulation')}
            className="ml-1 rounded bg-navy-950 border border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-200 focus:outline-none"
          >
            <option value="all">All Data</option>
            <option value="live">Live Only</option>
            <option value="simulation">Simulation Only</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Global Search */}
        <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search requests, locations..."
            className="w-56 rounded-lg border border-slate-800 bg-navy-900 pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </form>

        {/* Notification Center */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            className="relative rounded-lg border border-slate-800 bg-navy-900 p-2 text-slate-300 hover:bg-navy-800 hover:text-white"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-700 bg-navy-900 shadow-2xl z-50">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-200">
                  Operational Alerts ({unreadCount} unread)
                </span>
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    navigate('/alerts');
                  }}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  View all
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                {notifications.slice(0, 6).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      markAsRead(n.id);
                      setNotifOpen(false);
                      navigate('/alerts');
                    }}
                    className={`w-full text-left px-4 py-2.5 hover:bg-navy-800/70 transition-colors ${
                      n.read ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {n.title}
                      </span>
                      {n.is_simulated && (
                        <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] text-amber-300">
                          SIM
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                  </button>
                ))}
                {notifications.length === 0 && (
                  <p className="p-4 text-center text-xs text-slate-500">No active notifications.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-lg border border-slate-800 bg-navy-900 px-2.5 py-1.5 text-left hover:bg-navy-800"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300">
              <UserIcon className="h-3.5 w-3.5" />
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-100 leading-none">
                {user?.full_name || 'Operator'}
              </p>
              <p className="mt-0.5 text-[10px] text-cyan-400 leading-none">
                {user ? ROLE_LABELS[user.role] : 'Guest'}
              </p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-700 bg-navy-900 p-3 shadow-2xl z-50 space-y-2">
              <div className="border-b border-slate-800 pb-2">
                <p className="text-xs font-semibold text-white">{user?.full_name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                <p className="mt-1 text-[10px] text-cyan-300">
                  {user ? ROLE_LABELS[user.role] : ''} {isDemoAuth ? '(Demo Session)' : ''}
                </p>
              </div>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
                className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-300 hover:bg-navy-800"
              >
                Account &amp; System Settings
              </button>
              <button
                onClick={async () => {
                  setProfileOpen(false);
                  await signOut();
                }}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-300 hover:bg-rose-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
