import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, GamepadIcon, Search, Trash2, Play, Pause } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, logAction } from '@/lib/supabase'
import { Game } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { ConfirmModal } from '@/components/ui/Modal'
import { miraxToast } from '@/components/ui/Toast'
import { formatDate, formatDuration } from '@/lib/utils'
import { useGame } from '@/contexts/GameContext'

export function GamesListPage() {
  const { profile } = useAuth()
  const { setActiveGame } = useGame()
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Game | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function loadGames() {
    if (!profile) return
    const { data } = await supabase
      .from('games')
      .select('*')
      .eq('gamemaster_id', profile.id)
      .order('created_at', { ascending: false })
    if (data) setGames(data as Game[])
    setLoading(false)
  }

  useEffect(() => { loadGames() }, [profile])

  const filtered = games.filter(g =>
    g.name.toLowerCase().includes(search.toLowerCase()) ||
    g.code.includes(search)
  )

  async function changeStatus(game: Game, newStatus: Game['status']) {
    const updates: Partial<Game> = { status: newStatus }
    if (newStatus === 'active' && !game.actual_start) {
      updates.actual_start = new Date().toISOString()
    }
    if (newStatus === 'finished' && !game.actual_end) {
      updates.actual_end = new Date().toISOString()
    }

    const { error } = await supabase.from('games').update(updates).eq('id', game.id)
    if (error) {
      miraxToast('error', 'Impossible de modifier la partie', 'Erreur')
      return
    }

    await logAction({ game_id: game.id, actor_profile_id: profile!.id, action_type: `game_status_${newStatus}` })
    
    if (newStatus === 'active') {
      const updated = { ...game, ...updates }
      setActiveGame(updated as Game)
      miraxToast('success', `La partie "${game.name}" a démarré`, 'Partie lancée')
    } else if (newStatus === 'finished') {
      setActiveGame(null)
    }

    loadGames()
  }

  async function deleteGame() {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase.from('games').delete().eq('id', deleteTarget.id)
    setDeleting(false)

    if (error) {
      miraxToast('error', 'Impossible de supprimer la partie', 'Erreur')
    } else {
      miraxToast('success', `Partie "${deleteTarget.name}" supprimée`)
      setDeleteTarget(null)
      loadGames()
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Mes parties</h1>
          <p className="text-gray-500 text-sm mt-1">{games.length} partie{games.length !== 1 ? 's' : ''} créée{games.length !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/gm/games/new">
          <Button>
            <Plus className="w-4 h-4" />
            Nouvelle partie
          </Button>
        </Link>
      </div>

      <Input
        placeholder="Rechercher par nom ou code..."
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      {loading ? (
        <div className="text-center py-12 text-gray-500">Chargement...</div>
      ) : filtered.length === 0 ? (
        <Card className="text-center py-12">
          <GamepadIcon className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <p className="text-white font-medium mb-1">Aucune partie</p>
          <p className="text-gray-500 text-sm">Créez votre première partie pour commencer</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(game => (
            <div key={game.id} className="bg-mirax-card border border-mirax-border rounded-xl p-4 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Link to={`/gm/games/${game.id}`} className="font-semibold text-white hover:text-accent-blue transition-colors">
                    {game.name}
                  </Link>
                  <code className="text-xs bg-mirax-surface px-2 py-0.5 rounded text-gray-400 font-mono">#{game.code}</code>
                  <GameStatusBadge status={game.status} />
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>Durée : {formatDuration(game.duration_minutes)}</span>
                  <span>Max : {game.max_players} joueurs</span>
                  <span>Créée {formatDate(game.created_at)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {game.status === 'draft' || game.status === 'waiting' ? (
                  <Button size="sm" variant="hunted" onClick={() => changeStatus(game, 'active')}>
                    <Play className="w-3 h-3" /> Lancer
                  </Button>
                ) : game.status === 'active' ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => changeStatus(game, 'paused')}>
                      <Pause className="w-3 h-3" /> Pause
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => changeStatus(game, 'finished')}>
                      Terminer
                    </Button>
                  </>
                ) : game.status === 'paused' ? (
                  <Button size="sm" variant="hunted" onClick={() => changeStatus(game, 'active')}>
                    <Play className="w-3 h-3" /> Reprendre
                  </Button>
                ) : null}

                <Link to={`/gm/games/${game.id}`}>
                  <Button size="sm" variant="secondary">Gérer</Button>
                </Link>

                {(game.status === 'draft' || game.status === 'finished' || game.status === 'cancelled') && (
                  <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(game)} className="text-red-400 hover:text-red-300">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteGame}
        title="Supprimer la partie"
        message={`Supprimer "${deleteTarget?.name}" ? Cette action est irréversible.`}
        confirmLabel="Supprimer définitivement"
        loading={deleting}
      />
    </div>
  )
}

function GameStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: Parameters<typeof Badge>[0]['variant'] }> = {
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
