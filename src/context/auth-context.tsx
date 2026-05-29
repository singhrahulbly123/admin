"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getToken, removeToken, saveToken, subscribeAuth } from "@/lib/api";

type AuthContextValue = {
  ready: boolean;
  token: string | null;
  loginWithToken: (token: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  const syncFromStorage = useCallback(() => {
    setToken(getToken());
  }, []);

  useEffect(() => {
    syncFromStorage();
    setReady(true);
    return subscribeAuth(syncFromStorage);
  }, [syncFromStorage]);

  const loginWithToken = useCallback((t: string) => {
    saveToken(t);
    setToken(t);
  }, []);

  const logout = useCallback(() => {
    removeToken();
    setToken(null);
  }, []);

  const value = useMemo(
    () => ({ ready, token, loginWithToken, logout }),
    [ready, token, loginWithToken, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
