import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';
import {
  fetchCurrentOwnerRequest,
  loginOwnerRequest,
  logoutOwnerRequest,
} from '../services/adminService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith('/admin');

  const [owner, setOwner] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);

  const verifySession = useCallback(async () => {
    setIsLoading(true);
    try {
      const user = await fetchCurrentOwnerRequest();
      if (user && user.role === 'owner') {
        setOwner(user);
      } else {
        setOwner(null);
      }
    } catch {
      setOwner(null);
    } finally {
      setHasChecked(true);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminPath && !hasChecked) {
      verifySession();
    }
  }, [isAdminPath, hasChecked, verifySession]);

  const login = useCallback(async (email, password) => {
    const user = await loginOwnerRequest({ email, password });
    if (!user || user.role !== 'owner') {
      setOwner(null);
      setHasChecked(true);
      throw new Error('Only the authorized venue owner can access this dashboard.');
    }
    setOwner(user);
    setHasChecked(true);
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutOwnerRequest();
    } finally {
      setOwner(null);
      setHasChecked(true);
    }
  }, []);

  const effectiveLoading = isLoading || (isAdminPath && !hasChecked);

  const value = useMemo(
    () => ({
      owner,
      isLoading: effectiveLoading,
      isAuthenticated: Boolean(owner && owner.role === 'owner'),
      login,
      logout,
      verifySession,
    }),
    [owner, effectiveLoading, login, logout, verifySession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
