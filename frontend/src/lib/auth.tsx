import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, setToken, clearToken, getToken } from "./api";

export type Role = "customer" | "worker" | "admin";

export interface User {
  id: string;
  phone: string;
  name: string;
  role: Role;
  onboarded?: boolean;
}

interface AuthCtx {
  user: User | null | undefined; // undefined = loading, null = logged out
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  async function boot() {
    const t = await getToken();
    if (!t) {
      setUser(null);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {
      await clearToken();
      setUser(null);
    }
  }

  useEffect(() => {
    boot();
  }, []);

  const value: AuthCtx = {
    user,
    signIn: async (token, u) => {
      await setToken(token);
      setUser(u);
    },
    signOut: async () => {
      await clearToken();
      setUser(null);
    },
    refresh: boot,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
