// Wrapper autour de react-hot-toast avec le style MIRAX
import toast, { Toaster as HotToaster } from 'react-hot-toast'
import { CheckCircle, AlertTriangle, XCircle, Info, AlertOctagon } from 'lucide-react'
import { cn } from '@/lib/utils'

export { toast }

export function Toaster() {
  return (
    <HotToaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          background: '#1a1a26',
          color: '#fff',
          border: '1px solid #2a2a3d',
          borderRadius: '12px',
          fontSize: '14px',
          maxWidth: '400px',
        },
      }}
    />
  )
}

type ToastType = 'success' | 'error' | 'warning' | 'info' | 'emergency'

export function miraxToast(type: ToastType, message: string, title?: string) {
  const configs = {
    success: {
      icon: <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />,
      border: 'border-l-4 border-green-500',
    },
    error: {
      icon: <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />,
      border: 'border-l-4 border-red-500',
    },
    warning: {
      icon: <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0" />,
      border: 'border-l-4 border-yellow-500',
    },
    info: {
      icon: <Info className="w-5 h-5 text-blue-400 flex-shrink-0" />,
      border: 'border-l-4 border-blue-500',
    },
    emergency: {
      icon: <AlertOctagon className="w-5 h-5 text-red-500 animate-pulse flex-shrink-0" />,
      border: 'border-l-4 border-red-600',
    },
  }

  const { icon, border } = configs[type]

  toast.custom(
    (t) => (
      <div className={cn(
        'flex items-start gap-3 bg-mirax-card border border-mirax-border rounded-xl p-4',
        'shadow-xl max-w-sm w-full animate-slide-in-right',
        border,
        t.visible ? 'opacity-100' : 'opacity-0'
      )}>
        {icon}
        <div className="flex-1 min-w-0">
          {title && <p className="font-semibold text-white text-sm">{title}</p>}
          <p className="text-gray-300 text-sm">{message}</p>
        </div>
      </div>
    ),
    { duration: type === 'emergency' ? 10000 : 4000 }
  )
}
