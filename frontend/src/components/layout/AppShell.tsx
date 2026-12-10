import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '../../context/AuthContext';
import { ConfigWarningBanner } from '../ui/Feedback';

export const AppShell: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { configStatus } = useAuth();

  return (
    <div className="min-h-screen flex bg-navy-950 text-slate-100">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 md:p-6 space-y-4 overflow-x-hidden">
          {configStatus && configStatus.mode !== 'live' && (
            <ConfigWarningBanner
              title="Demo / Unconfigured Fallback Active"
              message={`Backend running without full external credentials (${
                !configStatus.supabaseConfigured ? 'Supabase unconfigured' : ''
              }${!configStatus.supabaseConfigured && !configStatus.geminiConfigured ? ', ' : ''}${
                !configStatus.geminiConfigured ? 'Gemini API key unconfigured' : ''
              }). Live data requires configuring backend/.env and frontend/.env.`}
            />
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
};
