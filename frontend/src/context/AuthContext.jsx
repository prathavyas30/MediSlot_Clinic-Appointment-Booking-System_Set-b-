import { createContext, useContext, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('medislot_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('medislot_token'));
  const [user, setUser] = useState(() => readStoredUser());

  const persistAuth = (nextToken, nextUser) => {
    localStorage.setItem('medislot_token', nextToken);
    localStorage.setItem('medislot_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (email, password) => {
    const { data } = await axiosClient.post('/auth/login', { email, password });
    persistAuth(data.token, data.user);
    return data.user;
  };

  const register = async ({ name, email, password, phone }) => {
    const { data } = await axiosClient.post('/auth/register', {
      name,
      email,
      password,
      phone,
    });
    persistAuth(data.token, data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('medislot_token');
    localStorage.removeItem('medislot_user');
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
    }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
