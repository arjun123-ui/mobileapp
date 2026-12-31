import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient, { clearClientSession, registerUnauthorizedHandler } from '../api/client';
import authStorage from '../auth/storage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authStorage
      .hydrate()
      .then(() => {
        if (!active) return;
        const savedUser = authStorage.getItemSync('user');
        const token = authStorage.getItemSync('access_token');
        if (savedUser && token) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            clearClientSession();
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unregister = registerUnauthorizedHandler(() => {
      setUser(null);
    });

    return () => {
      active = false;
      unregister();
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const response = await apiClient.post('/auth/login/', { username, password });
    const { access, refresh, user: userData } = response.data;

    clearClientSession({ includeTokens: false });

    await authStorage.setItemAsync('access_token', access);
    if (refresh) {
      await authStorage.setItemAsync('refresh_token', refresh);
    }
    await authStorage.setItemAsync('user', JSON.stringify(userData));

    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(() => {
    const refreshToken = authStorage.getItemSync('refresh_token');

    clearClientSession({ includeTokens: true });
    setUser(null);

    if (refreshToken) {
      apiClient
        .post('/auth/logout/', { refresh: refreshToken }, { timeout: 5000 })
        .catch((err) => {
          console.error('Logout failed on server:', err);
        });
    }
  }, []);

  const updateUser = useCallback((partialUser) => {
    setUser((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...partialUser };
      try {
        authStorage.setItemSync('user', JSON.stringify(merged));
      } catch {
        // Ignore storage errors
      }
      return merged;
    });
  }, []);

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout, updateUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
