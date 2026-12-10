import { ButtonHTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'tracker' | 'hunted' | 'outline'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  loading?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all duration-150',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-mirax-bg',
          'disabled:opacity-50 disabled:cursor-not-allowed active:scale-95',
          {
            // Primary
            'bg-accent-blue hover:bg-blue-500 text-white focus-visible:ring-accent-blue':
              variant === 'primary',
            // Secondary
            'bg-mirax-card hover:bg-mirax-hover border border-mirax-border text-white focus-visible:ring-mirax-border':
              variant === 'secondary',
            // Danger
            'bg-red-700 hover:bg-red-600 text-white focus-visible:ring-red-500':
              variant === 'danger',
            // Ghost
            'bg-transparent hover:bg-mirax-hover text-gray-300 hover:text-white':
              variant === 'ghost',
            // Tracker (rouge)
            'bg-tracker hover:bg-tracker-light text-white focus-visible:ring-tracker':
              variant === 'tracker',
            // Hunted (vert foncé)
            'bg-hunted hover:bg-hunted-light text-white focus-visible:ring-hunted':
              variant === 'hunted',
            // Outline
            'border border-mirax-border hover:border-gray-500 text-gray-300 hover:text-white bg-transparent':
              variant === 'outline',
          },
          {
            'h-7 px-3 text-xs': size === 'sm',
            'h-9 px-4 text-sm': size === 'md',
            'h-11 px-6 text-base': size === 'lg',
            'h-9 w-9 p-0': size === 'icon',
          },
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
export { Button }
