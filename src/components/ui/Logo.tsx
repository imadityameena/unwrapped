import { Link } from 'react-router-dom'

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`font-display text-2xl font-semibold tracking-tight ${className}`} aria-label="Unwrapped home">
      unwrapped
    </Link>
  )
}
