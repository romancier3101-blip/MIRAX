import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, Wifi, AlertOctagon, Clock, Map, Plus, ChevronRight, Activity } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useGame } from '@/contexts/GameContext'
import { supabase } from '@/lib/supabase'
import { Game, GamePlayer, EmergencyAlert } from '@/types'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge, PlayerStatusBadge } from '@/components/ui/Badge'
import { formatDate, formatDuration, timeAgo } from '@/lib/utils'

export function DashboardPage() {
  const { profile } = useAuth()
  const { activeGame, players, emergencyAlerts, unreadAlerts } = useGame()
  const [recentGames, setRecentGames] = useState<Game[]>([])
  const [timeElapsed, setTimeElapsed] = useState('')

  useEffect(() => {
    if (!profile) return
    supabase
      .from('games')
      .select('*')
      .eq('gamemaster_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => { if (data) setRecentGames(data as Game[]) })
  }, [profile])

  // Compteur de temps de jeu
  useEffect(() => {
    if (!activeGame?.actual_start) { setTimeElapsed(''); return }
    const interval = setInterval(() => {
      const start = new Date(activeGame.actual_start!).getTime()
      const now = Date.now()
      const diff = Math.floor((now - start) / 1000)
      const h = Math.floor(diff / 3600)
      const m = Math.floor((diff % 3600) / 60)
      const s = diff % 60
      setTimeElapsed(`${h > 0 ? h + 'h ' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`)
    }, 1000)
    return () => clearInterval(interval)
  }, [activeGame?.actual_start])

  const connectedPlayers = players.filter(p => p.is_connected)
  const trackers = players.filter(p => p.team === 'trackers')
  const hunted = players.filter(p => p.team === 'hunted')
  const playingPlayers = players.filter(p => p.status === 'playing')
  const gpsPlayers = players.filter(p => p.gps_sharing_active)

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Bonjour, {profile?.display_name} 👋
          </h1>
          <p className="text-gray-500 text-sm mt-1">Tableau de bord maître du jeu</p>
        </div>
        <Link to="/gm/games/new">
          <Button>
            <Plus className="w-4 h-4" />
            Nouvelle partie
          </Button>
        </Link>
      </div>

      {/* Alerte d'urgence */}
      {unreadAlerts > 0 && (
        <div className="bg-red-900/30 border border-red-700/50 rounded-xl p-4 flex items-center gap-4 animate-pulse-slow">
          <AlertOctagon className="w-6 h-6 text-red-400 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-red-300">{unreadAlerts} alerte{unreadAlerts > 1 ? 's' : ''} d'urgence non traitée{unreadAlerts > 1 ? 's' : ''}</p>
            <p className="text-sm text-red-400/70">Un ou plusieurs joueurs nécessitent votre attention immédiate</p>
          </div>
          <Link to="/gm/players">
            <Button variant="danger" size="sm">Voir les alertes</Button>
          </Link>
        </div>
      )}

      {/* Partie active */}
      {activeGame ? (
        <Card title="Partie en cours" action={
          <Link to={`/gm/games/${activeGame.id}`}>
            <Button variant="ghost" size="sm">
              Gérer <ChevronRight className="w-3 h-3" />
            </Button>
          </Link>
        }>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard
              label="Joueurs connectés"
              value={`${connectedPlayers.length}/${players.length}`}
              icon={<Wifi className="w-5 h-5" />}
              variant="blue"
            />
            <StatCard
              label="Traqueurs"
              value={trackers.length}
              icon={<Users className="w-5 h-5" />}
              variant="tracker"
            />
            <StatCard
              label="Recherchés"
              value={hunted.length}
              icon={<Users className="w-5 h-5" />}
              variant="hunted"
            />
            <StatCard
              label="Temps de jeu"
              value={timeElapsed || '—'}
              icon={<Clock className="w-5 h-5" />}
              variant="default"
            />
          </div>

          {/* GPS status */}
          <div className="mt-4 p-3 bg-mirax-surface rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-gray-400 flex items-center gap-1.5">
                <Activity className="w-3 h-3" /> Position GPS
              </span>
              <span className="text-xs text-gray-500">{gpsPlayers.length} partage{gpsPlayers.length !== 1 ? 'nt' : ''} leur position</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {players.map(p => (
                <div key={p.id} className="flex items-center gap-1.5 text-xs">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    p.gps_sharing_active ? 'bg-green-400 animate-pulse' :
                    p.is_connected ? 'bg-yellow-400' : 'bg-gray-600'
                  }`} />
                  <span className={p.team === 'trackers' ? 'text-tracker-light' : 'text-hunted-light'}>
                    {p.nickname}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <Card className="text-center py-8">
          <Map className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <h3 className="text-white font-semibold mb-1">Aucune partie active</h3>
          <p className="text-gray-500 text-sm mb-4">Créez ou démarrez une partie pour commencer</p>
          <Link to="/gm/games/new">
            <Button>
              <Plus className="w-4 h-4" />
              Créer une partie
            </Button>
          </Link>
        </Card>
      )}

      {/* Parties récentes */}
      <Card
        title="Parties récentes"
        action={
          <Link to="/gm/games">
            <Button variant="ghost" size="sm">Voir tout <ChevronRight className="w-3 h-3" /></Button>
          </Link>
        }
      >
        {recentGames.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-4">Aucune partie créée</p>
        ) : (
          <div className="space-y-2">
            {recentGames.map(game => (
              <Link key={game.id} to={`/gm/games/${game.id}`}>
                <div className="player-card hover:border-gray-500 cursor-pointer">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white text-sm">{game.name}</span>
                      <span className="font-mono text-xs text-gray-500">#{game.code}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{timeAgo(game.created_at)}</p>
                  </div>
                  <GameStatusBadge status={game.status} />
                  <ChevronRight className="w-4 h-4 text-gray-600" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

function GameStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'muted' }> = {
    draft:     { label: 'Brouillon',  variant: 'muted' },
    waiting:   { label: 'En attente', variant: 'default' },
    active:    { label: 'En cours',   variant: 'success' },
    paused:    { label: 'En pause',   variant: 'warning' },
    finished:  { label: 'Terminée',   variant: 'muted' },
    cancelled: { label: 'Annulée',    variant: 'danger' },
  }
  const { label, variant } = map[status] ?? { label: status, variant: 'default' }
  return <Badge variant={variant} dot>{label}</Badge>
}
