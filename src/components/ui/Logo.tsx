import { Link } from 'react-router-dom'

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`flex items-center gap-2 font-display text-xl font-semibold tracking-tight ${className}`}>
      <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden>
        <defs>
          <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3DF5A0" />
            <stop offset="1" stopColor="#FF5A4E" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="#1e1b29" />
        <path d="M18 16v18a14 14 0 0 0 28 0V16" fill="none" stroke="url(#logo-g)" strokeWidth="8" strokeLinecap="round" />
      </svg>
      unwrapped
    </Link>
  )
}
