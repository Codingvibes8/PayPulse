"use client";

import { createContext, useContext, type ReactNode } from "react";

const DashboardPermissionsContext = createContext(false);

export function DashboardPermissionsProvider({
  canManage,
  children,
}: {
  canManage: boolean;
  children: ReactNode;
}) {
  return (
    <DashboardPermissionsContext.Provider value={canManage}>
      {children}
    </DashboardPermissionsContext.Provider>
  );
}

export function useCanManageDashboard() {
  return useContext(DashboardPermissionsContext);
}
