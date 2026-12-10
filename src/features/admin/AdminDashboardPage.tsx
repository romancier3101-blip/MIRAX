import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { StatCard } from '@/components/ui/Card'
import { GamepadIcon, Users, AlertTriangle, Activity } from 'lucide-react'

export function AdminDashboardPage() {
  const [stats, setStats] = useState({ games: 0, activeGames: 0, users: 0, errors: 0 })

  useEffect(() => {
    async function load() {
      const [{ count: games }, { count: activeGames }, { count: users }, { count: errors }] = await Promise.all([
        supabase.from('games').select('*', { count: 'exact', head: true }),
        supabase.from('games').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('server_logs').select('*', { count: 'exact', head: true }).eq('level', 'error'),
      ])
      setStats({ games: games ?? 0, activeGames: activeGames ?? 0, users: users ?? 0, errors: errors ?? 0 })
    }
    load()
  }, [])

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Admin</h1>
        <p className="text-sm text-gray-500 mt-1">Vue d'ensemble de MIRAX</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total parties"     value={stats.games}       icon={<GamepadIcon className="w-5 h-5" />} />
        <StatCard label="Parties actives"   value={stats.activeGames} icon={<Activity className="w-5 h-5" />} variant="blue" />
        <StatCard label="Maîtres du jeu"    value={stats.users}       icon={<Users className="w-5 h-5" />} />
        <StatCard label="Erreurs serveur"   value={stats.errors}      icon={<AlertTriangle className="w-5 h-5" />} variant="tracker" />
      </div>

      <div className="bg-mirax-card border border-mirax-border rounded-xl p-5">
        <h3 className="font-semibold text-white mb-3">Informations système</h3>
        <div className="space-y-2 text-sm text-gray-400">
          <p>• Base de données : Supabase PostgreSQL</p>
          <p>• Authentification : Supabase Auth (JWT)</p>
          <p>• Temps réel : Supabase Realtime (WebSockets)</p>
          <p>• Hébergement frontend : Vercel</p>
        </div>
      </div>
    </div>
  )
}
