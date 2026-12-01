import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState
} from 'react';

import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import { authApi } from '../api/authApi';
import { attendanceApi } from '../api/attendanceApi';
import { setSessionExpiredHandler } from '../api/axiosClient';
import { tokenService } from '../services/tokenService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const [booting, setBooting] = useState(
    Boolean(tokenService.getAccess())
  );

  const nav = useNavigate();
  const qc = useQueryClient();

  // =========================
  // CLEAR SESSION
  // =========================
  const clearSession = useCallback(() => {
    tokenService.clear();
    setUser(null);
    qc.clear();

    nav('/login', { replace: true });
  }, [nav, qc]);

  // =========================
  // CHECK EXISTING SESSION
  // =========================
  useEffect(() => {
    setSessionExpiredHandler(clearSession);

    const accessToken = tokenService.getAccess();

    if (!accessToken) {
      setBooting(false);
      return;
    }

    authApi
      .me()
      .then((userData) => {
        if (userData?.authenticated === false || !userData?.username) {
          clearSession();
          return;
        }
        setUser(userData);
      })
      .catch(() => {
        clearSession();
      })
      .finally(() => {
        setBooting(false);
      });
  }, [clearSession]);

  // =========================
  // LOGIN
  // =========================
  const login = useCallback(async (credentials) => {
    const r = await authApi.login(credentials);

    const accessToken = r?.accessToken ?? r?.token;
    const refreshToken = r?.refreshToken ?? r?.refresh_token;

    if (!accessToken) {
      throw new Error('Login successful but JWT token was not received.');
    }

    tokenService.set({
      accessToken,
      refreshToken
    });

    try {
      const userData = await authApi.me();
      if (userData?.authenticated === false || !userData?.username) {
        throw new Error('The backend did not verify the authenticated session.');
      }
      const normalizedUser = {
        ...r?.user,
        ...(userData || {}),
        // The login DTO can omit role, but the backend /auth/me response is
        // authoritative. Never grant the UI's admin role as a fallback.
        role: userData?.role || r?.user?.role || null,
        permissions: userData?.permissions || r?.user?.permissions || []
      };

      setUser(normalizedUser);
      return { ...r, user: normalizedUser, accessToken, refreshToken };
    } catch (error) {
      tokenService.clear();
      throw error;
    }
  }, []);

  // =========================
  // LOGOUT
  // =========================
  const updateProfile = useCallback(async (details) => {
    const updated = await authApi.updateProfile(details);
    setUser(updated);
    return updated;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Local logout must still complete if the API is unavailable.
    }

    clearSession();
  }, [clearSession]);

  // =========================
  // ATTENDANCE HEARTBEAT
  // =========================
  useEffect(() => {
    if (!user) return;

    let active = true;

    const markActive = () => {
      active = true;
    };

    const events = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
      'touchstart'
    ];

    events.forEach((event) => {
      window.addEventListener(
        event,
        markActive,
        { passive: true }
      );
    });

    const beat = () => {
      if (active) {
        attendanceApi
          .heartbeat()
          .catch(() => {});

        active = false;
      }
    };

    // Initial heartbeat
    beat();

    // Every 60 seconds
    const intervalId = setInterval(
      beat,
      60000
    );

    return () => {
      clearInterval(intervalId);

      events.forEach((event) => {
        window.removeEventListener(
          event,
          markActive
        );
      });
    };
  }, [user]);

  // =========================
  // CONTEXT VALUE
  // =========================
  const value = useMemo(
    () => ({
      user,
      booting,
      isAuthenticated: Boolean(user),
      login,
      updateProfile,
      logout
    }),
    [
      user,
      booting,
      login,
      updateProfile,
      logout
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
