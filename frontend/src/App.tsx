import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { OverviewDashboardPage } from './pages/OverviewDashboardPage';
import { LiveDisasterMapPage } from './pages/LiveDisasterMapPage';
import { EmergencyRequestsPage } from './pages/EmergencyRequestsPage';
import { SupplyInventoryPage } from './pages/SupplyInventoryPage';
import { SupplierNetworkPage } from './pages/SupplierNetworkPage';
import { FleetManagementPage } from './pages/FleetManagementPage';
import { SmartRoutePlanningPage } from './pages/SmartRoutePlanningPage';
import { AiAgentCommandCenterPage } from './pages/AiAgentCommandCenterPage';
import { ResourceOptimisationPage } from './pages/ResourceOptimisationPage';
import { DeliveryManagementPage } from './pages/DeliveryManagementPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { AlertsNotificationsPage } from './pages/AlertsNotificationsPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<OverviewDashboardPage />} />
          <Route path="/map" element={<LiveDisasterMapPage />} />
          <Route path="/requests" element={<EmergencyRequestsPage />} />
          <Route path="/inventory" element={<SupplyInventoryPage />} />
          <Route path="/suppliers" element={<SupplierNetworkPage />} />
          <Route path="/fleet" element={<FleetManagementPage />} />
          <Route path="/routes" element={<SmartRoutePlanningPage />} />
          <Route path="/agents" element={<AiAgentCommandCenterPage />} />
          <Route path="/optimisation" element={<ResourceOptimisationPage />} />
          <Route path="/deliveries" element={<DeliveryManagementPage />} />
          <Route path="/analytics" element={<AnalyticsReportsPage />} />
          <Route path="/alerts" element={<AlertsNotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
