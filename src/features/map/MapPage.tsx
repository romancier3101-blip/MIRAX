import { useEffect, useState, useRef, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, Polygon, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useGame } from '@/contexts/GameContext'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Zone, GpsPosition, GamePlayer } from '@/types'
import { formatTime, haversineDistance } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { miraxToast } from '@/components/ui/Toast'
import { Layers, RefreshCw, Eye, EyeOff, AlertTriangle } from 'lucide-react'

// Crée un marqueur personnalisé pour un joueur
function createPlayerIcon(team: 'trackers' | 'hunted' | null, isConnected: boolean, isStale: boolean) {
  const color = team === 'trackers' ? '#dc2626' : team === 'hunted' ? '#166534' : '#6b7280'
  const opacity = isStale ? 0.5 : 1
  const border = isConnected ? color : '#6b7280'

  return L.divIcon({
    className: '',
    html: `<div style="
      width:28px; height:28px; border-radius:50%;
      background:${color}; border:3px solid ${border};
      opacity:${opacity}; display:flex; align-items:center;
      justify-content:center; color:white; font-size:10px; font-weight:700;
      box-shadow:0 0 ${isConnected && !isStale ? '8px' : '0'} ${color}66;
    ">${team === 'trackers' ? 'T' : team === 'hunted' ? 'R' : '?'}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

const ZONE_COLORS: Record<string, string> = {
  forbidden: '#dc2626',
  search:    '#3b82f6',
  danger:    '#f59e0b',
  safety:    '#166534',
}

export function MapPage() {
  const { activeGame, players } = useGame()
  const { profile } = useAuth()
  const [positions, setPositions] = useState<Record<string, GpsPosition>>({})
  const [zones, setZones] = useState<Zone[]>([])
  const [showTeamLabels, setShowTeamLabels] = useState({ trackers: true, hunted: true })
  const [showZones, setShowZones] = useState(true)
  const [lastRefresh, setLastRefresh] = useState(new Date())
  const mapRef = useRef<L.Map | null>(null)

  // Charge les dernières positions GPS
  const loadPositions = useCallback(async () => {
    if (!activeGame) return
    const { data } = await supabase
      .from('gps_positions')
      .select('*')
      .eq('game_id', activeGame.id)
      .order('recorded_at', { ascending: false })

    if (data) {
      // Garde uniquement la dernière position par joueur
      const latest: Record<string, GpsPosition> = {}
      data.forEach((p: GpsPosition) => {
        if (!latest[p.player_id]) latest[p.player_id] = p
      })
      setPositions(latest)
      setLastRefresh(new Date())
    }
  }, [activeGame])

  useEffect(() => {
    if (!activeGame) return
    loadPositions()

    // Charge les zones
    supabase
      .from('zones')
      .select('*')
      .eq('game_id', activeGame.id)
      .eq('is_active', true)
      .then(({ data }) => { if (data) setZones(data as Zone[]) })

    // Écoute les nouvelles positions en temps réel
    const channel = supabase
      .channel(`gps-${activeGame.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'gps_positions',
        filter: `game_id=eq.${activeGame.id}`,
      }, (payload) => {
        const pos = payload.new as GpsPosition
        setPositions(prev => ({ ...prev, [pos.player_id]: pos }))
        setLastRefresh(new Date())
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [activeGame?.id])

  // Centre la carte sur la zone de jeu
  useEffect(() => {
    if (activeGame?.center_lat && activeGame?.center_lng && mapRef.current) {
      mapRef.current.setView([activeGame.center_lat, activeGame.center_lng], 14)
    }
  }, [activeGame])

  const isPositionStale = (pos: GpsPosition) => {
    const ageMs = Date.now() - new Date(pos.recorded_at).getTime()
    return ageMs > (activeGame?.gps_update_interval_seconds ?? 15) * 3 * 1000
  }

  if (!activeGame) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <Layers className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">Aucune partie active</p>
          <p className="text-sm mt-1">Lancez une partie pour accéder à la carte</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full">
      {/* Carte principale */}
      <div className="flex-1 relative">
        <MapContainer
          center={[activeGame.center_lat ?? 48.8566, activeGame.center_lng ?? 2.3522]}
          zoom={14}
          className="w-full h-full"
          ref={mapRef}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />

          {/* Zone de jeu */}
          {activeGame.center_lat && activeGame.center_lng && activeGame.radius_meters && (
            <Circle
              center={[activeGame.center_lat, activeGame.center_lng]}
              radius={activeGame.radius_meters}
              pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.05, weight: 2, dashArray: '8 4' }}
            />
          )}

          {/* Zones */}
          {showZones && zones.map(zone => {
            const color = ZONE_COLORS[zone.zone_type] ?? '#6b7280'
            if (zone.geometry.type === 'Circle' && zone.geometry.center) {
              return (
                <Circle
                  key={zone.id}
                  center={zone.geometry.center}
                  radius={zone.geometry.radius ?? 100}
                  pathOptions={{ color, fillColor: color, fillOpacity: 0.15, weight: 2 }}
                >
                  <Popup>
                    <div className="text-sm">
                      <strong>{zone.name}</strong>
                      {zone.description && <p className="mt-1 text-xs">{zone.description}</p>}
                    </div>
                  </Popup>
                </Circle>
              )
            }
            return null
          })}

          {/* Marqueurs joueurs */}
          {players.map(player => {
            if (!positions[player.id]) return null
            const pos = positions[player.id]
            const stale = isPositionStale(pos)

            if (player.team === 'trackers' && !showTeamLabels.trackers) return null
            if (player.team === 'hunted' && !showTeamLabels.hunted) return null

            return (
              <Marker
                key={player.id}
                position={[pos.lat, pos.lng]}
                icon={createPlayerIcon(player.team, player.is_connected, stale)}
              >
                <Popup>
                  <div className="min-w-[160px]">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`w-2 h-2 rounded-full ${player.team === 'trackers' ? 'bg-red-500' : 'bg-green-700'}`} />
                      <strong className="text-sm">{player.nickname}</strong>
                    </div>
                    <div className="text-xs space-y-1 text-gray-600">
                      <p>Équipe : {player.team === 'trackers' ? 'Traqueurs' : 'Recherchés'}</p>
                      <p>Dernière position : {formatTime(pos.recorded_at)}</p>
                      {pos.accuracy_meters && <p>Précision : ±{Math.round(pos.accuracy_meters)}m</p>}
                      {pos.speed !== null && pos.speed !== undefined && (
                        <p>Vitesse : {Math.round((pos.speed ?? 0) * 3.6)} km/h</p>
                      )}
                      {stale && <p className="text-orange-500 font-medium">⚠ Position ancienne</p>}
                      {pos.is_suspicious && <p className="text-red-500 font-medium">⚠ Position suspecte</p>}
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        {/* Overlay controls */}
        <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
          <div className="bg-mirax-card border border-mirax-border rounded-xl p-3 space-y-2 shadow-xl">
            <p className="text-xs font-medium text-gray-400">Affichage</p>
            <button
              onClick={() => setShowTeamLabels(p => ({ ...p, trackers: !p.trackers }))}
              className={`w-full flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg transition-colors ${showTeamLabels.trackers ? 'bg-tracker/20 text-tracker-light' : 'bg-mirax-surface text-gray-500'}`}
            >
              <span className="w-2 h-2 rounded-full bg-tracker" />
              Traqueurs
            </button>
            <button
              onClick={() => setShowTeamLabels(p => ({ ...p, hunted: !p.hunted }))}
              className={`w-full flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg transition-colors ${showTeamLabels.hunted ? 'bg-hunted/20 text-hunted-light' : 'bg-mirax-surface text-gray-500'}`}
            >
              <span className="w-2 h-2 rounded-full bg-hunted" />
              Recherchés
            </button>
            <button
              onClick={() => setShowZones(!showZones)}
              className={`w-full flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg transition-colors ${showZones ? 'bg-accent-blue/20 text-accent-blue' : 'bg-mirax-surface text-gray-500'}`}
            >
              {showZones ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Zones
            </button>
            <button
              onClick={loadPositions}
              className="w-full flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg bg-mirax-surface text-gray-400 hover:text-white transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Actualiser
            </button>
          </div>
          <div className="bg-mirax-card border border-mirax-border rounded-lg px-3 py-2 text-xs text-gray-500 text-center">
            Mis à jour {formatTime(lastRefresh)}
          </div>
        </div>

        {/* Légende bas */}
        <div className="absolute bottom-6 left-4 z-[1000] bg-mirax-card border border-mirax-border rounded-xl p-3 text-xs space-y-1">
          <p className="font-medium text-gray-400 mb-2">Légende zones</p>
          {Object.entries({ forbidden: 'Interdite', search: 'Recherche', danger: 'Danger', safety: 'Sécurité' }).map(([k, v]) => (
            <div key={k} className="flex items-center gap-2">
              <span className="w-3 h-1.5 rounded-full" style={{ background: ZONE_COLORS[k] }} />
              <span className="text-gray-400">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Panneau latéral — statut GPS */}
      <div className="w-64 bg-mirax-surface border-l border-mirax-border flex flex-col overflow-hidden">
        <div className="p-3 border-b border-mirax-border">
          <h3 className="text-sm font-semibold text-white">État GPS joueurs</h3>
          <p className="text-xs text-gray-500 mt-0.5">{Object.keys(positions).length}/{players.length} position(s)</p>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {players.map(player => {
            const pos = positions[player.id]
            const stale = pos ? isPositionStale(pos) : false
            return (
              <div key={player.id} className={`p-2 rounded-lg text-xs ${
                player.team === 'trackers' ? 'bg-tracker/10 border border-tracker/20' : 'bg-hunted/10 border border-hunted/20'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-white">{player.nickname}</span>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    player.gps_sharing_active && !stale ? 'bg-green-400 animate-pulse' :
                    player.gps_sharing_active ? 'bg-yellow-400' :
                    'bg-gray-600'
                  }`} />
                </div>
                {pos ? (
                  <p className="text-gray-400">
                    {stale ? (
                      <span className="text-yellow-500">Position ancienne ({formatTime(pos.recorded_at)})</span>
                    ) : (
                      <span>MAJ {formatTime(pos.recorded_at)}</span>
                    )}
                  </p>
                ) : (
                  <p className={player.gps_consent ? 'text-yellow-500' : 'text-gray-500'}>
                    {player.gps_consent ? 'En attente de signal' : 'GPS désactivé'}
                  </p>
                )}
                {pos?.is_suspicious && (
                  <p className="text-red-400 flex items-center gap-1 mt-0.5">
                    <AlertTriangle className="w-3 h-3" /> Suspect
                  </p>
                )}
              </div>
            )
          })}
          {players.length === 0 && (
            <p className="text-center text-gray-600 py-4 text-xs">Aucun joueur</p>
          )}
        </div>
      </div>
    </div>
  )
}
