import { cn } from '@/lib/utils'
import { ReactNode } from 'react'

type BadgeVariant = 'default' | 'tracker' | 'hunted' | 'success' | 'warning' | 'danger' | 'info' | 'muted'

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
  dot?: boolean
}

export function Badge({ variant = 'default', children, className, dot }: BadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium',
      {
        'bg-mirax-card text-gray-300 border border-mirax-border': variant === 'default',
        'bg-tracker/20 text-tracker-light border border-tracker/30': variant === 'tracker',
        'bg-hunted/20 text-hunted-light border border-hunted/30': variant === 'hunted',
        'bg-green-500/20 text-green-400 border border-green-500/30': variant === 'success',
        'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30': variant === 'warning',
        'bg-red-500/20 text-red-400 border border-red-500/30': variant === 'danger',
        'bg-blue-500/20 text-blue-400 border border-blue-500/30': variant === 'info',
        'bg-gray-500/20 text-gray-500 border border-gray-700': variant === 'muted',
      },
      className
    )}>
      {dot && (
        <span className={cn('w-1.5 h-1.5 rounded-full', {
          'bg-gray-400': variant === 'default',
          'bg-tracker-light': variant === 'tracker',
          'bg-hunted-light': variant === 'hunted',
          'bg-green-400': variant === 'success',
          'bg-yellow-400': variant === 'warning',
          'bg-red-400': variant === 'danger',
          'bg-blue-400': variant === 'info',
          'bg-gray-500': variant === 'muted',
        })} />
      )}
      {children}
    </span>
  )
}

// Status badge spécifique aux joueurs
export function PlayerStatusBadge({ status }: { status: string }) {
  const variants: Record<string, { label: string; variant: BadgeVariant }> = {
    waiting:      { label: 'En attente', variant: 'default' },
    playing:      { label: 'En jeu',     variant: 'success' },
    eliminated:   { label: 'Éliminé',    variant: 'danger' },
    absent:       { label: 'Absent',     variant: 'warning' },
    disconnected: { label: 'Déconnecté', variant: 'muted' },
  }
  const { label, variant } = variants[status] ?? { label: status, variant: 'default' }
  return <Badge variant={variant} dot>{label}</Badge>
}
