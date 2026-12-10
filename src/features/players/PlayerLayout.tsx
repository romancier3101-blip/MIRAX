import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Map, MessageSquare, Lightbulb, Home, AlertOctagon, LogOut } from 'lucide-react'
import { usePlayerSession, usePlayerGPS } from '@/hooks/usePlayerSession'
import { supabase } from '@/lib/supabase'
import { GameEvent, Clue } from '@/types'
import { cn } from '@/lib/utils'
import { LoadingScreen } from '@/components/LoadingScreen'
import { miraxToast } from '@/components/ui/Toast'
import { ConfirmModal } from '@/components/ui/Modal'

export const PlayerSessionContext = {
  session: null as ReturnType<typeof usePlayerSession> | null,
}

export function PlayerLayout() {
  const navigate = useNavigate()
  const playerSession = usePlayerSession()
  const { session, player, game, loading, leaveGame } = playerSession
  const [showLeave, setShowLeave] = useState(false)
  const [emergencyLoading, setEmergencyLoading] = useState(false)
  const [notification, setNotification] = useState<{ title: string; message: string } | null>(null)

  // GPS
  const { gpsActive, gpsError, startGPS, stopGPS } = usePlayerGPS(
    player?.id,
    game?.id,
    game?.gps_update_interval_seconds ?? 15
  )

  // Redirige si pas de session joueur
  useEffect(() => {
    if (!loading && !session) navigate('/join')
  }, [loading, session])

  // Active GPS automatiquement si consentement donné
  useEffect(() => {
    if (player?.gps_consent && game?.status === 'active' && !gpsActive) {
      startGPS()
    }
  }, [player?.gps_consent, game?.status])

  // Marque le joueur comme connecté et écoute les événements
  useEffect(() => {
    if (!session) return

    supabase.from('game_players')
      .update({ is_connected: true, last_seen: new Date().toISOString() })
      .eq('id', session.player_id)

    // Heartbeat connexion
    const heartbeat = setInterval(() => {
      supabase.from('game_players')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', session.player_id)
    }, 30000)

    // Écoute des événements de jeu
    const eventChannel = supabase
      .channel(`player-events-${session.game_id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'game_events',
        filter: `game_id=eq.${session.game_id}`,
      }, (payload) => {
        const event = payload.new as GameEvent
        setNotification({ title: event.title, message: event.description ?? '' })
        setTimeout(() => setNotification(null), 8000)
      })
      .subscribe()

    return () => {
      clearInterval(heartbeat)
      supabase.removeChannel(eventChannel)
      supabase.from('game_players').update({ is_connected: false }).eq('id', session.player_id)
      stopGPS()
    }
  }, [session?.player_id])

  async function triggerEmergency() {
    if (!session) return
    setEmergencyLoading(true)

    let lat: number | null = null, lng: number | null = null

    // Tente de récupérer la position actuelle
    if (player?.gps_consent && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
        )
        lat = pos.coords.latitude
        lng = pos.coords.longitude
      } catch {}
    }

    const { error } = await supabase.from('emergency_alerts').insert({
      game_id: session.game_id,
      player_id: session.player_id,
      lat,
      lng,
      server_confirmed: true,
    })

    setEmergencyLoading(false)

    if (error) {
      miraxToast('error',
        'ALERTE NON ENVOYÉE — Vérifiez votre connexion internet',
        '⚠ Échec de l\'alerte d\'urgence'
      )
    } else {
      miraxToast('emergency',
        'Votre alerte a été transmise au maître du jeu' + (lat ? ' avec votre position.' : ' sans position GPS.'),
        '🚨 Alerte d\'urgence envoyée'
      )
    }
  }

  if (loading) return <LoadingScreen />
  if (!session || !player || !game) return null

  const teamColor = player.team === 'trackers' ? 'tracker' : 'hunted'
  const teamLabel = player.team === 'trackers' ? 'Traqueurs' : player.team === 'hunted' ? 'Recherchés' : '—'

  return (
    <div className="flex flex-col h-screen bg-mirax-bg max-w-md mx-auto relative">
      {/* Header mobile */}
      <header className={cn(
        'flex items-center justify-between px-4 h-14 border-b flex-shrink-0',
        player.team === 'trackers' ? 'bg-tracker/10 border-tracker/30' : 'bg-hunted/10 border-hunted/30'
      )}>
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full animate-pulse ${player.team === 'trackers' ? 'bg-tracker' : 'bg-hunted-light'}`} />
          <div>
            <p className="text-sm font-bold text-white">{player.nickname}</p>
            <p className={`text-xs ${player.team === 'trackers' ? 'text-tracker-light' : 'text-hunted-light'}`}>{teamLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {player.gps_consent && (
            <div className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border ${
              gpsActive ? 'bg-green-500/20 border-green-500/30 text-green-400' : 'bg-gray-500/20 border-gray-700 text-gray-500'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${gpsActive ? 'bg-green-400 animate-pulse' : 'bg-gray-500'}`} />
              GPS
            </div>
          )}
          <button onClick={() => setShowLeave(true)} className="text-gray-500 hover:text-white p-1">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Notification événement */}
      {notification && (
        <div className="mx-4 mt-3 p-3 bg-yellow-500/20 border border-yellow-500/40 rounded-xl flex items-start gap-2 animate-slide-up">
          <span className="text-yellow-400 font-bold text-sm flex-shrink-0">!</span>
          <div>
            <p className="font-semibold text-yellow-300 text-sm">{notification.title}</p>
            {notification.message && <p className="text-xs text-yellow-400/80 mt-0.5">{notification.message}</p>}
          </div>
        </div>
      )}

      {/* GPS error */}
      {gpsError && (
        <div className="mx-4 mt-2 p-3 bg-orange-500/20 border border-orange-500/40 rounded-xl text-xs text-orange-300">
          {gpsError}
        </div>
      )}

      {/* Contenu page */}
      <main className="flex-1 overflow-y-auto">
        <Outlet context={playerSession} />
      </main>

      {/* Bouton d'urgence */}
      <div className="px-4 py-3 border-t border-mirax-border bg-mirax-surface flex-shrink-0">
        <button
          onClick={triggerEmergency}
          disabled={emergencyLoading}
          className="emergency-btn disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <AlertOctagon className="w-5 h-5" />
          {emergencyLoading ? 'ENVOI...' : 'URGENCE'}
        </button>
      </div>

      {/* Navigation bas */}
      <nav className="flex border-t border-mirax-border bg-mirax-surface flex-shrink-0">
        {[
          { to: '/play',       icon: Home,         label: 'Accueil' },
          { to: '/play/map',   icon: Map,          label: 'Carte' },
          { to: '/play/chat',  icon: MessageSquare, label: 'Chat' },
          { to: '/play/clues', icon: Lightbulb,    label: 'Indices' },
        ].map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/play'}
            className={({ isActive }) => cn(
              'flex-1 flex flex-col items-center gap-1 py-3 text-xs transition-colors',
              isActive
                ? player.team === 'trackers' ? 'text-tracker-light' : 'text-hunted-light'
                : 'text-gray-500 hover:text-gray-300'
            )}
          >
            <Icon className="w-5 h-5" />
            {label}
          </NavLink>
        ))}
      </nav>

      <ConfirmModal
        open={showLeave}
        onClose={() => setShowLeave(false)}
        onConfirm={() => { leaveGame(); navigate('/join') }}
        title="Quitter la partie"
        message="Voulez-vous quitter la partie ? Vous pourrez rejoindre à nouveau avec le même code."
        confirmLabel="Quitter"
      />
    </div>
  )
}
