import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps {
  children: ReactNode
  className?: string
  title?: string
  subtitle?: string
  action?: ReactNode
  noPadding?: boolean
  glow?: 'tracker' | 'hunted' | 'blue' | 'none'
}

export function Card({ children, className, title, subtitle, action, noPadding, glow = 'none' }: CardProps) {
  return (
    <div className={cn(
      'bg-mirax-card border border-mirax-border rounded-xl',
      {
        'shadow-lg shadow-tracker/5 border-tracker/20': glow === 'tracker',
        'shadow-lg shadow-hunted/5 border-hunted/20': glow === 'hunted',
        'shadow-lg shadow-accent-blue/5 border-accent-blue/20': glow === 'blue',
      },
      className
    )}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div>
            {title && <h3 className="font-semibold text-white text-sm">{title}</h3>}
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className={cn(!noPadding && (!title && !action ? 'p-5' : 'px-5 pb-5'))}>
        {children}
      </div>
    </div>
  )
}

interface StatCardProps {
  label: string
  value: string | number
  icon?: ReactNode
  variant?: 'default' | 'tracker' | 'hunted' | 'blue'
  change?: string
}

export function StatCard({ label, value, icon, variant = 'default', change }: StatCardProps) {
  return (
    <div className={cn(
      'bg-mirax-card border rounded-xl p-4 flex items-center gap-4',
      {
        'border-mirax-border': variant === 'default',
        'border-tracker/30 bg-tracker/5': variant === 'tracker',
        'border-hunted/30 bg-hunted/5': variant === 'hunted',
        'border-accent-blue/30 bg-accent-blue/5': variant === 'blue',
      }
    )}>
      {icon && (
        <div className={cn(
          'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
          {
            'bg-mirax-hover text-gray-400': variant === 'default',
            'bg-tracker/20 text-tracker-light': variant === 'tracker',
            'bg-hunted/20 text-hunted-light': variant === 'hunted',
            'bg-accent-blue/20 text-accent-blue': variant === 'blue',
          }
        )}>
          {icon}
        </div>
      )}
      <div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-white mt-0.5">{value}</p>
        {change && <p className="text-xs text-gray-500 mt-0.5">{change}</p>}
      </div>
    </div>
  )
}
