import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Variant = 'primary' | 'ghost'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-display text-base font-semibold tracking-tight transition-all duration-500 group active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40'

const variants: Record<Variant, string> = {
  primary:
    'bg-signature bg-[length:200%_auto] bg-left text-ink shadow-[0_10px_40px_-10px] shadow-lilac/60 hover:bg-right hover:shadow-rose/70',
  ghost: 'border border-white/15 bg-white/5 text-paper backdrop-blur hover:border-white/40 hover:bg-white/10',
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
