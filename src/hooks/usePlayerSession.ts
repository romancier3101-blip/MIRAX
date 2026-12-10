import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { GamePlayer, Game, GpsPosition } from '@/types'
import { isPositionSuspicious } from '@/lib/utils'

export interface PlayerSession {
  player_id: string
  game_id: string
  game_name: string
  nickname: string
  session_token: string
  gps_consent: boolean
}

export function usePlayerSession() {
  const [session, setSession] = useState<PlayerSession | null>(null)
  const [player, setPlayer] = useState<GamePlayer | null>(null)
  const [game, setGame] = useState<Game | null>(null)
  const [teammates, setTeammates] = useState<GamePlayer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const raw = sessionStorage.getItem('mirax_player')
    if (!raw) { setLoading(false); return }

    try {
      const s = JSON.parse(raw) as PlayerSession
      setSession(s)
      loadPlayerData(s)
    } catch {
      sessionStorage.removeItem('mirax_player')
      setLoading(false)
    }
  }, [])

  async function loadPlayerData(s: PlayerSession) {
    const [{ data: playerData }, { data: gameData }] = await Promise.all([
      supabase.from('game_players').select('*').eq('id', s.player_id).single(),
      supabase.from('games').select('*').eq('id', s.game_id).single(),
    ])

    if (playerData) setPlayer(playerData as GamePlayer)
    if (gameData) setGame(gameData as Game)

    // Charge les coéquipiers (même équipe)
    if (playerData?.team) {
      const { data: team } = await supabase
        .from('game_players')
        .select('*')
        .eq('game_id', s.game_id)
        .eq('team', playerData.team)
        .neq('id', s.player_id)
      if (team) setTeammates(team as GamePlayer[])
    }

    setLoading(false)
  }

  function leaveGame() {
    // Met le joueur hors ligne
    if (session?.player_id) {
      supabase.from('game_players')
        .update({ is_connected: false, gps_sharing_active: false })
        .eq('id', session.player_id)
        .then(() => {})
    }
    sessionStorage.removeItem('mirax_player')
    setSession(null)
    setPlayer(null)
    setGame(null)
  }

  return { session, player, game, teammates, loading, leaveGame, reload: () => session && loadPlayerData(session) }
}

// Hook GPS pour les joueurs
export function usePlayerGPS(playerId: string | undefined, gameId: string | undefined, intervalSeconds: number = 15) {
  const [gpsActive, setGpsActive] = useState(false)
  const [lastPosition, setLastPosition] = useState<GeolocationPosition | null>(null)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [prevPosition, setPrevPosition] = useState<GpsPosition | null>(null)

  function startGPS() {
    if (!navigator.geolocation) {
      setGpsError('GPS non disponible sur cet appareil')
      return
    }

    if (!playerId || !gameId) return

    setGpsActive(true)
    setGpsError(null)

    // Active le partage GPS dans la DB
    supabase.from('game_players').update({ gps_sharing_active: true }).eq('id', playerId)

    sendPosition()
  }

  function stopGPS() {
    setGpsActive(false)
    if (playerId) {
      supabase.from('game_players').update({ gps_sharing_active: false }).eq('id', playerId)
    }
  }

  async function sendPosition() {
    if (!navigator.geolocation || !playerId || !gameId) return

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLastPosition(pos)
        setGpsError(null)

        const newPosData = {
          game_id: gameId,
          player_id: playerId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy_meters: pos.coords.accuracy,
          altitude: pos.coords.altitude,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          recorded_at: new Date().toISOString(),
        }

        // Vérifie si la position est suspecte
        const suspicion = isPositionSuspicious(prevPosition, newPosData)

        await supabase.from('gps_positions').insert({
          ...newPosData,
          is_suspicious: suspicion.suspicious,
          suspicion_reason: suspicion.reason ?? null,
        })

        // Met à jour last_seen du joueur
        await supabase.from('game_players').update({ last_seen: new Date().toISOString() }).eq('id', playerId)

        setPrevPosition(newPosData as GpsPosition)
      },
      (err) => {
        const messages: Record<number, string> = {
          1: 'Accès GPS refusé. Autorisez la localisation dans les paramètres de votre navigateur.',
          2: 'Signal GPS indisponible. Déplacez-vous vers un espace dégagé.',
          3: 'Délai GPS dépassé. Réessayez.',
        }
        setGpsError(messages[err.code] ?? 'Erreur GPS inconnue')
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: intervalSeconds * 1000,
      }
    )
  }

  // Intervalle d'actualisation
  useEffect(() => {
    if (!gpsActive) return
    const interval = setInterval(sendPosition, intervalSeconds * 1000)
    return () => clearInterval(interval)
  }, [gpsActive, intervalSeconds, playerId, gameId])

  return { gpsActive, lastPosition, gpsError, startGPS, stopGPS }
}
