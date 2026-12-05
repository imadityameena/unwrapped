import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Variant = 'primary' | 'ghost'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-display text-base font-semibold tracking-tight transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40'

const variants: Record<Variant, string> = {
  primary: 'bg-paper text-ink hover:bg-music',
  ghost: 'border border-line bg-ink-2/60 text-paper backdrop-blur hover:border-paper/50',
}

interface Common {
  variant?: Variant
  className?: string
  children: ReactNode
}

export function Button({ variant = 'primary', className = '', ...rest }: Common & ComponentProps<'button'>) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...rest} />
}

export function LinkButton({ variant = 'primary', className = '', to, children }: Common & { to: string }) {
  return (
    <Link to={to} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  )
}
