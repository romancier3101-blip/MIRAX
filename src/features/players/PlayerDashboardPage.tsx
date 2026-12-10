import { useOutletContext } from 'react-router-dom'
import { useState } from 'react'
import { Users, Clock, Shield, MapPin, Wifi, WifiOff } from 'lucide-react'
import { usePlayerGPS } from '@/hooks/usePlayerSession'
import { Card } from '@/components/ui/Card'
import { Badge, PlayerStatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

export function PlayerDashboardPage() {
  const { player, game, teammates, session } = useOutletContext<ReturnType<typeof import('@/hooks/usePlayerSession').usePlayerSession>>()
  const { gpsActive, lastPosition, gpsError, startGPS, stopGPS } = usePlayerGPS(
    player?.id, game?.id, game?.gps_update_interval_seconds
  )

  if (!player || !game) return null

  const teamLabel = player.team === 'trackers' ? 'Traqueurs' : player.team === 'hunted' ? 'Recherchés' : '—'
  const teamColor = player.team === 'trackers' ? 'tracker' : player.team === 'hunted' ? 'hunted' : 'default'

  return (
    <div className="p-4 space-y-4">
      {/* Statut */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-white text-lg">{game.name}</h2>
          <Badge variant={game.status === 'active' ? 'success' : 'warning'} dot>
            {game.status === 'active' ? 'En cours' : game.status === 'waiting' ? 'En attente' : game.status === 'paused' ? 'En pause' : game.status}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={teamColor as 'tracker' | 'hunted'}>{teamLabel}</Badge>
          <PlayerStatusBadge status={player.status} />
        </div>
        {player.status === 'eliminated' && (
          <div className="mt-3 p-3 bg-red-900/30 border border-red-700/50 rounded-lg text-sm text-red-300">
            Vous avez été éliminé(e). Contactez le maître du jeu.
          </div>
        )}
      </Card>

      {/* GPS */}
      <Card title="Partage de position">
        {!player.gps_consent ? (
          <p className="text-sm text-gray-500">Vous n'avez pas autorisé le partage GPS lors de la connexion.</p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {gpsActive ? (
                  <Wifi className="w-5 h-5 text-green-400" />
                ) : (
                  <WifiOff className="w-5 h-5 text-gray-500" />
                )}
                <span className={`text-sm ${gpsActive ? 'text-green-400' : 'text-gray-500'}`}>
                  {gpsActive ? 'GPS actif' : 'GPS inactif'}
                </span>
              </div>
              <Button
                size="sm"
                variant={gpsActive ? 'danger' : 'hunted'}
                onClick={gpsActive ? stopGPS : startGPS}
              >
                {gpsActive ? 'Arrêter' : 'Activer'}
              </Button>
            </div>

            {gpsError && (
              <p className="text-xs text-orange-400">{gpsError}</p>
            )}

            {lastPosition && gpsActive && (
              <div className="text-xs text-gray-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                Position envoyée — précision ±{Math.round(lastPosition.coords.accuracy)}m
              </div>
            )}

            <p className="text-xs text-gray-600">
              Votre position est visible uniquement par le maître du jeu et vos coéquipiers.
              Les données sont supprimées à la fin de la partie.
            </p>
          </div>
        )}
      </Card>

      {/* Équipe */}
      <Card title={`Mon équipe — ${teamLabel}`} glow={teamColor as 'tracker' | 'hunted'}>
        {teammates.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun coéquipier pour le moment</p>
        ) : (
          <div className="space-y-2">
            {teammates.map(tm => (
              <div key={tm.id} className="flex items-center gap-2 text-sm">
                <span className={`w-2 h-2 rounded-full ${tm.is_connected ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
                <span className="text-white">{tm.nickname}</span>
                <PlayerStatusBadge status={tm.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Rappel sécurité */}
      <div className="flex items-start gap-2 p-3 bg-mirax-surface rounded-xl text-xs text-gray-500">
        <Shield className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <p>Utilisez le bouton URGENCE en bas de l'écran si vous avez besoin d'aide immédiate. Respectez le code de la route et ne pénétrez pas dans les propriétés privées.</p>
      </div>
    </div>
  )
}
