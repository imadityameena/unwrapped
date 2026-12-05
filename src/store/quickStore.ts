import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { QuickRecap } from '../lib/quick/types'

interface QuickState {
  /** The confirmed Quick Mode recap. Kept for this tab only (sessionStorage); screenshots are never stored. */
  recap: QuickRecap | null
  setRecap: (recap: QuickRecap) => void
  clear: () => void
}

export const useQuickStore = create<QuickState>()(
  persist(
    (set) => ({
      recap: null,
      setRecap: (recap) => set({ recap }),
      clear: () => set({ recap: null }),
    }),
    { name: 'unwrapped-quick', storage: createJSONStorage(() => sessionStorage) },
  ),
)
