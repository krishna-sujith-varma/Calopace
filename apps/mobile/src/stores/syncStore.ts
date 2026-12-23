import { create } from 'zustand';
import type { OverallSyncStatus } from '../lib/syncTypes';

interface SyncStoreState {
  status: OverallSyncStatus;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  setSyncState: (patch: Partial<Omit<SyncStoreState, 'setSyncState' | 'resetSyncStore'>>) => void;
  resetSyncStore: () => void;
}

const INITIAL_SYNC_STATE = {
  status: 'idle' as OverallSyncStatus,
  pendingCount: 0,
  lastSyncedAt: null as string | null,
  lastError: null as string | null,
};

export const useSyncStore = create<SyncStoreState>((set) => ({
  ...INITIAL_SYNC_STATE,
  setSyncState: (patch) => set((state) => ({ ...state, ...patch })),
  resetSyncStore: () => set({ ...INITIAL_SYNC_STATE }),
}));
