import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase, logAction } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { useGame } from '@/contexts/GameContext'
import { Game } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { miraxToast } from '@/components/ui/Toast'
import { formatDuration, formatDate } from '@/lib/utils'
import { Play, Pause, Square, Map, Users, Share2, Copy } from 'lucide-react'

export function GameDetailPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { setActiveGame } = useGame()
  const [game, setGame] = useState<Game | null>(null)
  const [playerCount, setPlayerCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)

  useEffect(() => {
    if (!id) return
    supabase.from('games').select('*').eq('id', id).single()
      .then(({ data }) => { if (data) setGame(data as Game) })
    supabase.from('game_players').select('*', { count: 'exact', head: true }).eq('game_id', id)
      .then(({ count }) => setPlayerCount(count ?? 0))
  }, [id])

  async function changeStatus(newStatus: Game['status']) {
    if (!game || !profile) return
    setLoading(true)

    const updates: Partial<Game> = { status: newStatus }
    if (newStatus === 'active' && !game.actual_start) updates.actual_start = new Date().toISOString()
    if (newStatus === 'finished' && !game.actual_end) updates.actual_end = new Date().toISOString()

    const { error } = await supabase.from('games').update(updates).eq('id', game.id)
    setLoading(false)

    if (error) { miraxToast('error', 'Impossible de modifier la partie'); return }

    const updated = { ...game, ...updates }
    setGame(updated as Game)

    if (newStatus === 'active') {
      setActiveGame(updated as Game)
      miraxToast('success', `Partie "${game.name}" lancée !`)
    } else if (newStatus === 'finished') {
      setActiveGame(null)
      miraxToast('info', `Partie terminée`)
    }

    await logAction({ game_id: game.id, actor_profile_id: profile.id, action_type: `game_${newStatus}` })
  }

  function copyCode() {
    if (!game) return
    navigator.clipboard.writeText(game.code)
    setCodeCopied(true)
    setTimeout(() => setCodeCopied(false), 2000)
  }

  if (!game) return <div className="flex items-center justify-center h-full text-gray-500">Chargement...</div>

  const joinUrl = `${window.location.origin}/join/${game.code}`

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-white">{game.name}</h1>
            <GameStatusBadge status={game.status} />
          </div>
          <p className="text-gray-500 text-sm">{game.description || 'Aucune description'}</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          {(game.status === 'draft' || game.status === 'waiting') && (
            <Button variant="hunted" onClick={() => changeStatus('active')} loading={loading}>
              <Play className="w-4 h-4" /> Lancer
            </Button>
          )}
          {game.status === 'active' && (
            <>
              <Button variant="secondary" onClick={() => changeStatus('paused')} loading={loading}>
                <Pause className="w-4 h-4" /> Pause
              </Button>
              <Button variant="outline" onClick={() => changeStatus('finished')} loading={loading}>
                <Square className="w-4 h-4" /> Terminer
              </Button>
            </>
          )}
          {game.status === 'paused' && (
            <Button variant="hunted" onClick={() => changeStatus('active')} loading={loading}>
              <Play className="w-4 h-4" /> Reprendre
            </Button>
          )}
        </div>
      </div>

      {/* Code d'accès */}
      <Card title="Code de la partie">
        <div className="flex items-center gap-4">
          <div className="text-5xl font-mono font-bold text-accent-blue tracking-widest">
            {game.code}
          </div>
          <div className="space-y-2">
            <Button size="sm" variant="secondary" onClick={copyCode}>
              <Copy className="w-3 h-3" /> {codeCopied ? 'Copié !' : 'Copier le code'}
            </Button>
            <p className="text-xs text-gray-500">Lien direct :</p>
            <div className="flex items-center gap-2">
              <code className="text-xs text-gray-400 bg-mirax-surface px-2 py-1 rounded">{joinUrl}</code>
              <Button size="icon" variant="ghost" onClick={() => { navigator.clipboard.writeText(joinUrl); miraxToast('success', 'Lien copié') }}>
                <Share2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Config */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Configuration">
          <div className="space-y-2 text-sm">
            {[
              ['Durée', formatDuration(game.duration_minutes)],
              ['Max joueurs', `${game.max_players}`],
              ['Max Traqueurs', `${game.max_trackers}`],
              ['Max Recherchés', `${game.max_hunted}`],
              ['Victoire', game.victory_condition],
              ['GPS (interval)', `${game.gps_update_interval_seconds}s`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span className="text-gray-500">{k}</span>
                <span className="text-white font-medium">{v}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Joueurs">
          <div className="text-center py-4">
            <p className="text-4xl font-bold text-white">{playerCount}</p>
            <p className="text-gray-500 text-sm mt-1">/{game.max_players} maximum</p>
          </div>
          <div className="flex gap-2 mt-2">
            <Link to="/gm/players" className="flex-1">
              <Button variant="secondary" size="sm" className="w-full">
                <Users className="w-4 h-4" /> Gérer les joueurs
              </Button>
            </Link>
            <Link to="/gm/map" className="flex-1">
              <Button variant="secondary" size="sm" className="w-full">
                <Map className="w-4 h-4" /> Voir la carte
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}

function GameStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: Parameters<typeof Badge>[0]['variant'] }> = {
    draft: { label: 'Brouillon', variant: 'muted' },
    waiting: { label: 'En attente', variant: 'default' },
    active: { label: 'En cours', variant: 'success' },
    paused: { label: 'En pause', variant: 'warning' },
    finished: { label: 'Terminée', variant: 'muted' },
    cancelled: { label: 'Annulée', variant: 'danger' },
  }
  const { label, variant } = map[status] ?? { label: status, variant: 'default' }
  return <Badge variant={variant} dot>{label}</Badge>
}
