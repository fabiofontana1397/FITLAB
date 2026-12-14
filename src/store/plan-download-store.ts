import { create } from 'zustand';

/**
 * A download asked for outside Piani (Home's "Scarica dieta" / "Scarica allenamento"): Piani opens on that plan and
 * its plan view opens the download popup, then clears the request so it fires once.
 */
type PlanDownloadState = {
  pending: 'diet' | 'training' | null;
  request: (kind: 'diet' | 'training') => void;
  clear: () => void;
};

export const usePlanDownloadStore = create<PlanDownloadState>((set) => ({
  pending: null,
  request: (kind) => set({ pending: kind }),
  clear: () => set({ pending: null }),
}));
