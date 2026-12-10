import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile, UserRole, SystemConfigStatus } from '../types';
import { isSupabaseFrontendConfigured, supabase } from '../lib/supabase';
import { apiRequest } from '../lib/api';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  configStatus: SystemConfigStatus | null;
  isDemoAuth: boolean;
  signInWithSupabase: (email: string, password: string) => Promise<void>;
  signUpWithSupabase: (
    email: string,
    password: string,
    fullName: string,
    role: UserRole
  ) => Promise<void>;
  signInDemoRole: (role: UserRole, fullName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshConfigStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoAuth, setIsDemoAuth] = useState(false);
  const [configStatus, setConfigStatus] = useState<SystemConfigStatus | null>(null);

  const refreshConfigStatus = async () => {
    try {
      const status = await apiRequest<SystemConfigStatus>('/health/config');
      setConfigStatus(status);
    } catch {
      setConfigStatus(null);
    }
  };

  useEffect(() => {
    let active = true;

    async function init() {
      await refreshConfigStatus();

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          try {
            const profile = await apiRequest<UserProfile>('/auth/me');
            if (active) {
              setUser(profile);
              setIsDemoAuth(false);
            }
          } catch {
            // fallback to metadata if backend offline
          }
        }
      } else {
        const saved = localStorage.getItem('rescuegrid_demo_session');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed?.user && active) {
              setUser(parsed.user);
              setIsDemoAuth(true);
            }
          } catch {
            localStorage.removeItem('rescuegrid_demo_session');
          }
        }
      }

      if (active) setLoading(false);
    }

    init();

    const sub = supabase?.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        try {
          const profile = await apiRequest<UserProfile>('/auth/me');
          setUser(profile);
          setIsDemoAuth(false);
        } catch {
          setUser(null);
        }
      } else if (!localStorage.getItem('rescuegrid_demo_session')) {
        setUser(null);
      }
    });

    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const signInWithSupabase = async (email: string, password: string) => {
    if (!supabase || !isSupabaseFrontendConfigured) {
      throw new Error('Supabase frontend environment variables are not configured.');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const profile = await apiRequest<UserProfile>('/auth/me');
    setUser(profile);
    setIsDemoAuth(false);
  };

  const signUpWithSupabase = async (
    email: string,
    password: string,
    fullName: string,
    role: UserRole
  ) => {
    if (!supabase || !isSupabaseFrontendConfigured) {
      throw new Error('Supabase frontend environment variables are not configured.');
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role } },
    });
    if (error) throw error;
    if (data.session) {
      const profile = await apiRequest<UserProfile>('/auth/me');
      setUser(profile);
      setIsDemoAuth(false);
    }
  };

  const signInDemoRole = async (role: UserRole, fullName?: string) => {
    const res = await apiRequest<{ token: string; user: UserProfile }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role, full_name: fullName }),
    });
    localStorage.setItem('rescuegrid_demo_session', JSON.stringify(res));
    setUser(res.user);
    setIsDemoAuth(true);
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('rescuegrid_demo_session');
    setUser(null);
    setIsDemoAuth(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configStatus,
        isDemoAuth,
        signInWithSupabase,
        signUpWithSupabase,
        signInDemoRole,
        signOut,
        refreshConfigStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
