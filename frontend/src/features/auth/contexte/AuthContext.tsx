"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { UserResponse } from "@/src/types/auth";
import { getMe, logoutUser } from "@/src/api/auth";

interface AuthContextType {
  user: UserResponse | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {

    const [user, setUser] =  useState<UserResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
        const currentUser = await getMe();
        setUser(currentUser);

    } catch {
        setUser(null);

    }finally {
        setIsLoading(false);
    }

  }, []);

  useEffect(() => {

    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if(!context){
        throw new Error("useAuth doit etre utilisé à l'intérieur d'un AuthProvider");
    }
    return context;

}