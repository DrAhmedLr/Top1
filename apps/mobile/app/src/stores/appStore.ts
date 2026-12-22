import { create } from 'zustand';

export type ServerStatusCode = 'OK' | 'MAINTENANCE' | 'DEPRECATED' | 'OFFLINE';

interface AppState {
  serverStatus: ServerStatusCode;
  setServerStatus: (status: ServerStatusCode) => void;
}

export const useAppStore = create<AppState>((set) => ({
  serverStatus: 'OK',
  setServerStatus: (serverStatus) => set({ serverStatus }),
}));
