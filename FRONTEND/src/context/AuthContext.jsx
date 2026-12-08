import { createContext, useContext, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

const TOKEN_STORAGE_KEY = "pramaan_token";
const USER_STORAGE_KEY = "pramaan_user";

const readStoredUser = () => {
  try {
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    return rawUser ? JSON.parse(rawUser) : null;
  } catch {
    return null;
  }
};

export const useAuth = () => {
  return useContext(AuthContext);
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const persistSession = (sessionData) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, sessionData.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(sessionData.user));
    setUser(sessionData.user);
  };

  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    persistSession(response.data.data);
  };

  const register = async (registrationData) => {
    const response = await api.post("/auth/register", registrationData);
    persistSession(response.data.data);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
