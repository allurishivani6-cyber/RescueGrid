import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Map,
  ClipboardList,
  Package,
  Building2,
  Truck,
  Route,
  Bot,
  Sliders,
  Send,
  BarChart3,
  Bell,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
  { to: '/map', label: 'Live Disaster Map', icon: Map },
  { to: '/requests', label: 'Emergency Requests', icon: ClipboardList },
  { to: '/inventory', label: 'Supply Inventory', icon: Package },
  { to: '/suppliers', label: 'Supplier Network', icon: Building2 },
  { to: '/fleet', label: 'Fleet Management', icon: Truck },
  { to: '/routes', label: 'Smart Route Planning', icon: Route },
  { to: '/agents', label: 'AI Agent Command Center', icon: Bot },
  { to: '/optimisation', label: 'Resource Optimisation', icon: Sliders },
  { to: '/deliveries', label: 'Delivery Management', icon: Send },
  { to: '/analytics', label: 'Analytics and Reports', icon: BarChart3 },
  { to: '/alerts', label: 'Alerts and Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ open, onClose }) => {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-slate-800/90 bg-navy-950/95 backdrop-blur-md flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">
                RescueGrid <span className="text-cyan-400">AI</span>
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400">
                Command Center
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm'
                    : 'text-slate-400 hover:bg-navy-800/70 hover:text-slate-100 border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800/80 p-3 text-[11px] text-slate-500">
          <div className="flex items-center justify-between">
            <span>Human-in-the-Loop</span>
            <span className="text-teal-400 font-medium">Enforced</span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-500">
            AI plans are advisory until authorised dispatch.
          </p>
        </div>
      </aside>
    </>
  );
};
