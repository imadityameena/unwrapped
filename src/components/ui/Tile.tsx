import type { ReactNode } from 'react'

/** Glass card used by the landing bento and the recap grid. */
export function Tile({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`spotlight glass relative h-full overflow-hidden rounded-card p-6 transition duration-300 hover:-translate-y-1 ${className}`}>
      {children}
    </div>
  )
}

/** Monospace label for a tile. Pass `onColor` on bright mesh tiles. */
export function TileLabel({ children, onColor = false }: { children: ReactNode; onColor?: boolean }) {
  return onColor ? (
    <p className="font-mono text-[0.72rem] uppercase tracking-[0.22em] text-ink/70">{children}</p>
  ) : (
    <p className="eyebrow">{children}</p>
  )
}
