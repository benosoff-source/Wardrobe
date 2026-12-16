import { createContext, useContext, type ReactNode } from "react";

const OpenWineContext = createContext<(wineId: string) => void>(() => {});

export function OpenWineProvider({ open, children }: { open: (wineId: string) => void; children: ReactNode }) {
  return <OpenWineContext.Provider value={open}>{children}</OpenWineContext.Provider>;
}

export function useOpenWine(): (wineId: string) => void {
  return useContext(OpenWineContext);
}
