import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { User, Role } from '../types';
import { ApiError, apiGet, apiPost, setToken, clearToken, getToken } from '@/lib/api';
import { clear as clearQueue } from '@/lib/offlineQueue';

interface AuthContextType {
  currentUser: User | null;
  role: Role | null;
  token: string | null;
  login: (email: string, password: string, role: Role) => Promise<boolean>;
  logout: () => void;
  applyUser: (user: User) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    if (!getToken()) return null;
    try {
      return JSON.parse(sessionStorage.getItem('kg_user') || 'null');
    } catch {
      return null;
    }
  });
  const [role, setRole] = useState<Role | null>(() => {
    if (!getToken()) return null;
    return (sessionStorage.getItem('kg_role') as Role) || null;
  });
  const [token, setTokenState] = useState<string | null>(() => getToken());

  const login = useCallback(async (email: string, password: string, selectedRole: Role): Promise<boolean> => {
    try {
      const res = await apiPost<{ token: string; user: User }>('/auth/login', {
        email: email.trim(),
        password,
        role: selectedRole,
      });
      if (!res?.token || !res.user?.id || res.user.role !== selectedRole) {
        throw new Error('Unexpected login response');
      }
      setToken(res.token);
      setTokenState(res.token);
      setCurrentUser(res.user);
      setRole(selectedRole);
      sessionStorage.setItem('kg_user', JSON.stringify(res.user));
      sessionStorage.setItem('kg_role', selectedRole);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return false;
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    clearToken();
    clearQueue();
    setTokenState(null);
    setCurrentUser(null);
    setRole(null);
    sessionStorage.removeItem('kg_user');
    sessionStorage.removeItem('kg_role');
  }, []);

  const applyUser = useCallback((user: User) => {
    setCurrentUser(user);
    sessionStorage.setItem('kg_user', JSON.stringify(user));
  }, []);

  // Refresh the stored user from the server on load so profile edits
  // (avatar, name, details) made earlier are never stale after a reload.
  useEffect(() => {
    let active = true;
    const initialToken = getToken();
    const expire = () => {
      setTokenState(null);
      setCurrentUser(null);
      setRole(null);
      sessionStorage.removeItem('kg_user');
      sessionStorage.removeItem('kg_role');
    };
    window.addEventListener('kg-session-expired', expire);
    if (initialToken) {
      apiGet<{ user: User }>('/auth/me')
        .then(res => {
          if (active && initialToken === getToken()) applyUser(res.user);
        })
        .catch(err => {
          if (active && initialToken === getToken() && err?.status === 401) {
            clearToken();
            expire();
          }
        });
    }
    return () => {
      active = false;
      window.removeEventListener('kg-session-expired', expire);
    };
  }, [applyUser]);

  return (
    <AuthContext.Provider value={{ currentUser, role, token, login, logout, applyUser, isAuthenticated: !!currentUser && !!token }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
