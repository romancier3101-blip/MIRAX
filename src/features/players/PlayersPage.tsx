import { useState } from 'react'
import { Users, AlertOctagon, UserX, UserCheck, Shuffle, Shield } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { supabase, logAction } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { GamePlayer, PlayerStatus, Team } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge, PlayerStatusBadge } from '@/components/ui/Badge'
import { ConfirmModal, Modal } from '@/components/ui/Modal'
import { miraxToast } from '@/components/ui/Toast'
import { formatTime, timeAgo } from '@/lib/utils'
import { cn } from '@/lib/utils'

export function PlayersPage() {
  const { activeGame, players, emergencyAlerts, refreshPlayers } = useGame()
  const { profile } = useAuth()
  const [selectedPlayer, setSelectedPlayer] = useState<GamePlayer | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ player: GamePlayer; action: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const unacknowledgedAlerts = emergencyAlerts.filter(a => !a.is_acknowledged)
  const trackers = players.filter(p => p.team === 'trackers')
  const hunted = players.filter(p => p.team === 'hunted')
  const noTeam = players.filter(p => !p.team)

  async function updatePlayer(playerId: string, updates: Partial<GamePlayer>, logType: string) {
    setLoading(true)
    const { error } = await supabase.from('game_players').update(updates).eq('id', playerId)
    setLoading(false)

    if (error) {
      miraxToast('error', 'Impossible de modifier le joueur')
      return
    }

    await logAction({
      game_id: activeGame?.id,
      actor_profile_id: profile?.id,
      action_type: logType,
      action_detail: { player_id: playerId, ...updates },
    })

    await refreshPlayers()
    setConfirmAction(null)
    setSelectedPlayer(null)
  }

  async function acknowledgeAlert(alertId: string) {
    await supabase.from('emergency_alerts')
      .update({ is_acknowledged: true, acknowledged_by: profile?.id, acknowledged_at: new Date().toISOString() })
      .eq('id', alertId)
    miraxToast('success', 'Alerte prise en charge')
  }

  if (!activeGame) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Aucune partie active</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Gestion des joueurs</h1>
        <div className="flex items-center gap-2">
          <Badge variant="default">{players.length} joueur{players.length !== 1 ? 's' : ''}</Badge>
          {unacknowledgedAlerts.length > 0 && (
            <Badge variant="danger" dot>{unacknowledgedAlerts.length} alerte{unacknowledgedAlerts.length > 1 ? 's' : ''}</Badge>
          )}
        </div>
      </div>

      {/* Alertes d'urgence */}
      {unacknowledgedAlerts.length > 0 && (
        <Card title="🚨 Alertes d'urgence" className="border-red-700/50 bg-red-900/10">
          <div className="space-y-3">
            {unacknowledgedAlerts.map(alert => {
              const player = players.find(p => p.id === alert.player_id)
              return (
                <div key={alert.id} className="flex items-start gap-3 p-3 bg-red-900/20 rounded-lg border border-red-700/30">
                  <AlertOctagon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-red-300">{player?.nickname ?? 'Joueur inconnu'}</p>
                    {alert.message && <p className="text-sm text-red-400/80 mt-0.5">{alert.message}</p>}
                    <div className="text-xs text-gray-500 mt-1">
                      {alert.lat && <span>Position : {alert.lat.toFixed(5)}, {alert.lng?.toFixed(5)} · </span>}
                      <span>{timeAgo(alert.created_at)}</span>
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => acknowledgeAlert(alert.id)}>
                    <Shield className="w-3 h-3" /> Pris en charge
                  </Button>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {/* Équipes */}
      {(['trackers', 'hunted', null] as (Team | null)[]).map(team => {
        const teamPlayers = team === 'trackers' ? trackers : team === 'hunted' ? hunted : noTeam
        if (teamPlayers.length === 0 && team !== null) return null
        return (
          <Card
            key={team ?? 'noteam'}
            title={
              team === 'trackers' ? `🔴 Traqueurs (${trackers.length})` :
              team === 'hunted' ? `🟢 Recherchés (${hunted.length})` :
              `⚪ Sans équipe (${noTeam.length})`
            }
            glow={team === 'trackers' ? 'tracker' : team === 'hunted' ? 'hunted' : 'none'}
          >
            {teamPlayers.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-2">Aucun joueur</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {teamPlayers.map(player => (
                  <PlayerCard
                    key={player.id}
                    player={player}
                    onSelect={() => setSelectedPlayer(player)}
                    onEliminate={() => setConfirmAction({ player, action: 'eliminate' })}
                    onChangeTeam={(newTeam) => updatePlayer(player.id, { team: newTeam }, 'player_team_changed')}
                  />
                ))}
              </div>
            )}
          </Card>
        )
      })}

      {/* Modal détail joueur */}
      {selectedPlayer && (
        <Modal
          open={!!selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
          title={`Joueur : ${selectedPlayer.nickname}`}
          size="sm"
        >
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3 p-3 bg-mirax-surface rounded-lg">
              <span className={`w-3 h-3 rounded-full ${selectedPlayer.is_connected ? 'bg-green-400' : 'bg-gray-600'}`} />
              <div>
                <p className="text-white font-medium">{selectedPlayer.nickname}</p>
                <p className="text-gray-500 text-xs">{selectedPlayer.last_seen ? `Vu ${timeAgo(selectedPlayer.last_seen)}` : 'Jamais vu'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-mirax-surface p-2 rounded-lg">
                <p className="text-gray-500">Équipe</p>
                <p className="text-white mt-0.5">{selectedPlayer.team === 'trackers' ? 'Traqueurs' : selectedPlayer.team === 'hunted' ? 'Recherchés' : 'Aucune'}</p>
              </div>
              <div className="bg-mirax-surface p-2 rounded-lg">
                <p className="text-gray-500">Statut</p>
                <div className="mt-0.5"><PlayerStatusBadge status={selectedPlayer.status} /></div>
              </div>
              <div className="bg-mirax-surface p-2 rounded-lg">
                <p className="text-gray-500">GPS</p>
                <p className="text-white mt-0.5">{selectedPlayer.gps_sharing_active ? 'Actif' : selectedPlayer.gps_consent ? 'Autorisé' : 'Désactivé'}</p>
              </div>
              <div className="bg-mirax-surface p-2 rounded-lg">
                <p className="text-gray-500">Rejoint</p>
                <p className="text-white mt-0.5">{formatTime(selectedPlayer.joined_at)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2 mt-4">
              {selectedPlayer.status !== 'eliminated' && (
                <Button variant="danger" size="sm" onClick={() => setConfirmAction({ player: selectedPlayer, action: 'eliminate' })}>
                  <UserX className="w-3 h-3" /> Déclarer éliminé
                </Button>
              )}
              {selectedPlayer.status === 'eliminated' && (
                <Button variant="secondary" size="sm" onClick={() => updatePlayer(selectedPlayer.id, { status: 'playing' }, 'player_reactivated')}>
                  <UserCheck className="w-3 h-3" /> Réactiver
                </Button>
              )}
              {selectedPlayer.status !== 'absent' && (
                <Button variant="outline" size="sm" onClick={() => updatePlayer(selectedPlayer.id, { status: 'absent' }, 'player_marked_absent')}>
                  Marquer absent
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      <ConfirmModal
        open={confirmAction?.action === 'eliminate'}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction?.player)
            updatePlayer(confirmAction.player.id, { status: 'eliminated', eliminated_at: new Date().toISOString() }, 'player_eliminated')
        }}
        title="Éliminer le joueur"
        message={`Déclarer "${confirmAction?.player?.nickname}" éliminé ? Seul le maître du jeu peut annuler cette action.`}
        confirmLabel="Éliminer"
        loading={loading}
      />
    </div>
  )
}

function PlayerCard({
  player, onSelect, onEliminate, onChangeTeam
}: {
  player: GamePlayer
  onSelect: () => void
  onEliminate: () => void
  onChangeTeam: (team: Team) => void
}) {
  return (
    <div className={cn(
      'player-card cursor-pointer',
      player.status === 'eliminated' && 'opacity-50',
    )} onClick={onSelect}>
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
          player.is_connected ? 'bg-green-400 animate-pulse' :
          player.status === 'eliminated' ? 'bg-red-700' : 'bg-gray-600'
        }`} />
        <div className="min-w-0">
          <p className="font-medium text-white text-sm truncate">{player.nickname}</p>
          {player.last_seen && (
            <p className="text-xs text-gray-500">{timeAgo(player.last_seen)}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
        <PlayerStatusBadge status={player.status} />
        {player.team !== 'hunted' && player.status !== 'eliminated' && (
          <Button size="icon" variant="ghost" className="w-6 h-6" onClick={() => onChangeTeam('hunted')} title="Passer Recherché">
            <Shuffle className="w-3 h-3 text-hunted-light" />
          </Button>
        )}
        {player.team !== 'trackers' && player.status !== 'eliminated' && (
          <Button size="icon" variant="ghost" className="w-6 h-6" onClick={() => onChangeTeam('trackers')} title="Passer Traqueur">
            <Shuffle className="w-3 h-3 text-tracker-light" />
          </Button>
        )}
      </div>
    </div>
  )
}
