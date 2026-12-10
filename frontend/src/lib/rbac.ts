import { UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrator',
  emergency_coordinator: 'Emergency Coordinator',
  supplier: 'Supplier',
  logistics_operator: 'Logistics Operator',
  relief_volunteer: 'Relief Volunteer',
};

export type Permission =
  | 'view_dashboard'
  | 'create_request'
  | 'edit_request'
  | 'manage_inventory'
  | 'delete_inventory'
  | 'manage_suppliers'
  | 'respond_fulfilment'
  | 'manage_fleet'
  | 'run_orchestration'
  | 'run_optimisation'
  | 'approve_dispatch'
  | 'update_delivery_status'
  | 'run_simulation'
  | 'manage_settings'
  | 'view_analytics';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
    'view_dashboard',
    'create_request',
    'edit_request',
    'manage_inventory',
    'delete_inventory',
    'manage_suppliers',
    'respond_fulfilment',
    'manage_fleet',
    'run_orchestration',
    'run_optimisation',
    'approve_dispatch',
    'update_delivery_status',
    'run_simulation',
    'manage_settings',
    'view_analytics',
  ],
  emergency_coordinator: [
    'view_dashboard',
    'create_request',
    'edit_request',
    'manage_inventory',
    'manage_suppliers',
    'manage_fleet',
    'run_orchestration',
    'run_optimisation',
    'approve_dispatch',
    'update_delivery_status',
    'run_simulation',
    'view_analytics',
  ],
  supplier: [
    'view_dashboard',
    'manage_inventory',
    'manage_suppliers',
    'respond_fulfilment',
    'view_analytics',
  ],
  logistics_operator: [
    'view_dashboard',
    'manage_fleet',
    'update_delivery_status',
    'view_analytics',
  ],
  relief_volunteer: ['view_dashboard', 'create_request', 'view_analytics'],
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
