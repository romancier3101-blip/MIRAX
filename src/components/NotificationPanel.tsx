import { useGame } from '@/contexts/GameContext'
import { formatTime } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { Bell, X, AlertOctagon, Info, CheckCircle, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'

const icons = {
  info:      <Info className="w-4 h-4 text-blue-400" />,
  success:   <CheckCircle className="w-4 h-4 text-green-400" />,
  warning:   <AlertTriangle className="w-4 h-4 text-yellow-400" />,
  error:     <AlertTriangle className="w-4 h-4 text-red-400" />,
  emergency: <AlertOctagon className="w-4 h-4 text-red-500 animate-pulse" />,
}

export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { notifications, markNotificationRead, clearNotifications } = useGame()

  return (
    <div className="absolute right-0 top-10 w-80 bg-mirax-card border border-mirax-border rounded-xl shadow-2xl z-50 overflow-hidden animate-slide-up">
      <div className="flex items-center justify-between px-4 py-3 border-b border-mirax-border">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-gray-400" />
          <span className="text-sm font-semibold text-white">Notifications</span>
        </div>
        <div className="flex items-center gap-1">
          {notifications.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearNotifications} className="text-xs text-gray-500">
              Tout effacer
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-sm text-gray-500">
            Aucune notification
          </div>
        ) : (
          notifications.map(n => (
            <button
              key={n.id}
              onClick={() => markNotificationRead(n.id)}
              className={cn(
                'w-full text-left px-4 py-3 border-b border-mirax-border last:border-0',
                'hover:bg-mirax-hover transition-colors flex items-start gap-3',
                !n.read && 'bg-mirax-hover/50'
              )}
            >
              <div className="mt-0.5 flex-shrink-0">{icons[n.type]}</div>
              <div className="flex-1 min-w-0">
                <p className={cn('text-xs font-semibold', !n.read ? 'text-white' : 'text-gray-400')}>
                  {n.title}
                </p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{n.message}</p>
              </div>
              <span className="text-[10px] text-gray-600 flex-shrink-0 mt-0.5">
                {formatTime(n.timestamp)}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
