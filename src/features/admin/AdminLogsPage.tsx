import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatDate } from '@/lib/utils'

interface ServerLog { id: string; level: string; message: string; details: Record<string, unknown>; created_at: string }

export function AdminLogsPage() {
  const [logs, setLogs] = useState<ServerLog[]>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  async function loadLogs() {
    setLoading(true)
    let query = supabase.from('server_logs').select('*').order('created_at', { ascending: false }).limit(200)
    if (filter !== 'all') query = query.eq('level', filter)
    const { data } = await query
    if (data) setLogs(data as ServerLog[])
    setLoading(false)
  }

  useEffect(() => { loadLogs() }, [filter])

  const levelVariants: Record<string, Parameters<typeof Badge>[0]['variant']> = {
    info:     'info',
    warn:     'warning',
    error:    'danger',
    security: 'tracker',
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Journaux techniques</h1>
        <div className="flex gap-2">
          {['all', 'info', 'warn', 'error', 'security'].map(lvl => (
            <Button
              key={lvl}
              size="sm"
              variant={filter === lvl ? 'primary' : 'secondary'}
              onClick={() => setFilter(lvl)}
            >
              {lvl === 'all' ? 'Tout' : lvl}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-center text-gray-500 py-8">Chargement...</p>
      ) : (
        <div className="space-y-1">
          {logs.map(log => (
            <div key={log.id} className="flex items-start gap-3 p-3 bg-mirax-card border border-mirax-border rounded-lg hover:bg-mirax-hover transition-colors">
              <Badge variant={levelVariants[log.level] ?? 'default'}>{log.level}</Badge>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white">{log.message}</p>
                {Object.keys(log.details).length > 0 && (
                  <p className="text-xs text-gray-500 mt-0.5 font-mono truncate">
                    {JSON.stringify(log.details)}
                  </p>
                )}
              </div>
              <span className="text-xs text-gray-600 flex-shrink-0">{formatDate(log.created_at)}</span>
            </div>
          ))}
          {logs.length === 0 && <p className="text-center text-gray-500 py-8">Aucun journal</p>}
        </div>
      )}
    </div>
  )
}
