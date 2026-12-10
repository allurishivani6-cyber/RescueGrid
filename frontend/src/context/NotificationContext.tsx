import React, { createContext, useContext, useEffect, useState } from 'react';
import { NotificationItem } from '../types';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const refreshNotifications = async () => {
    if (!user) return;
    try {
      const list = await apiRequest<NotificationItem[]>('/notifications');
      setNotifications(list);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    refreshNotifications();

    const client = supabase;
    if (client) {
      const channel = client
        .channel('notifications-realtime')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications' },
          () => {
            refreshNotifications();
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }

    const timer = setInterval(refreshNotifications, 15000);
    return () => clearInterval(timer);
  }, [user?.id]);

  const markAsRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        refreshNotifications,
        markAsRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
