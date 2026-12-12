import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiRequest, getSocketBaseUrl } from '../services/api';

export interface UserAddress {
  full_address: string;
  pin_code: string;
  district: string;
  state: string;
}

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  profile_image_url: string | null;
  email_verified: number;
  mobile_verified: number;
  is_admin: boolean;
  admin_role?: string | null;
  upi_id?: string | null;
  bank_details?: string | null;
  created_at?: string | null;
  address?: UserAddress | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  socket: Socket | null;
  socketConnected: boolean;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      setSocketConnected(false);
      return;
    }

    let active = true;
    let clientSocket: Socket | null = null;

    (async () => {
      try {
        // Fetch short-lived signed token from Vercel Backend for cross-origin VPS Socket.IO auth
        const { token } = await apiRequest<{ token: string }>('/auth/socket-token');
        if (!active) return;

        clientSocket = io(getSocketBaseUrl(), {
          auth: { token },
          withCredentials: true,
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
        });

        clientSocket.on('connect', () => setSocketConnected(true));
        clientSocket.on('disconnect', () => setSocketConnected(false));
        setSocket(clientSocket);
      } catch {
        setSocketConnected(false);
      }
    })();

    return () => {
      active = false;
      clientSocket?.disconnect();
      setSocketConnected(false);
    };
  }, [user?.id]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, socket, socketConnected, refreshUser, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
