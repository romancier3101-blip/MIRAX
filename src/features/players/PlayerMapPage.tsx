import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet'
import L from 'leaflet'
import { supabase } from '@/lib/supabase'
import { GpsPosition, GamePlayer, Zone } from '@/types'
import { formatTime } from '@/lib/utils'
import { usePlayerSession } from '@/hooks/usePlayerSession'

const ZONE_COLORS: Record<string, string> = {
  forbidden: '#dc2626',
  search:    '#3b82f6',
  danger:    '#f59e0b',
  safety:    '#166534',
}

function createTeammateIcon(team: string) {
  const color = team === 'trackers' ? '#dc2626' : '#166534'
  return L.divIcon({
    className: '',
    html: `<div style="width:24px;height:24px;border-radius:50%;background:${color};border:3px solid white;display:flex;align-items:center;justify-content:center;color:white;font-size:9px;font-weight:700;box-shadow:0 0 8px ${color}66">${team === 'trackers' ? 'T' : 'R'}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })
}

export function PlayerMapPage() {
  const { player, game, teammates } = useOutletContext<ReturnType<typeof usePlayerSession>>()
  const [positions, setPositions] = useState<Record<string, GpsPosition>>({})
  const [zones, setZones] = useState<Zone[]>([])

  useEffect(() => {
    if (!game) return

    // Charge les zones visibles par ce joueur
    supabase.from('zones').select('*')
      .eq('game_id', game.id)
      .eq('is_active', true)
      .containedBy('visible_to', player?.team ? [player.team, 'all'] : ['all'])
      .then(({ data }) => { if (data) setZones(data as Zone[]) })

    // Écoute les positions des coéquipiers
    const channel = supabase.channel(`player-map-${game.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gps_positions', filter: `game_id=eq.${game.id}` },
        (payload) => {
          const pos = payload.new as GpsPosition
          const isTeammate = teammates.some(t => t.id === pos.player_id)
          if (isTeammate) {
            setPositions(prev => ({ ...prev, [pos.player_id]: pos }))
          }
        })
      .subscribe()

    // Charge les dernières positions
    if (teammates.length > 0) {
      supabase.from('gps_positions')
        .select('*')
        .eq('game_id', game.id)
        .in('player_id', teammates.map(t => t.id))
        .order('recorded_at', { ascending: false })
        .limit(teammates.length * 5)
        .then(({ data }) => {
          if (!data) return
          const latest: Record<string, GpsPosition> = {}
          data.forEach((p: GpsPosition) => {
            if (!latest[p.player_id]) latest[p.player_id] = p
          })
          setPositions(latest)
        })
    }

    return () => { supabase.removeChannel(channel) }
  }, [game?.id, teammates.length])

  if (!game) return null

  return (
    <div className="h-full relative">
      <MapContainer
        center={[game.center_lat ?? 48.8566, game.center_lng ?? 2.3522]}
        zoom={15}
        className="w-full h-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap'
        />

        {/* Zone de jeu */}
        {game.center_lat && game.center_lng && game.radius_meters && (
          <Circle
            center={[game.center_lat, game.center_lng]}
            radius={game.radius_meters}
            pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.05, weight: 2, dashArray: '8 4' }}
          />
        )}

        {/* Zones */}
        {zones.map(zone => {
          const color = ZONE_COLORS[zone.zone_type] ?? '#6b7280'
          if (zone.geometry.type === 'Circle' && zone.geometry.center) {
            return (
              <Circle key={zone.id} center={zone.geometry.center} radius={zone.geometry.radius ?? 100}
                pathOptions={{ color, fillColor: color, fillOpacity: 0.15, weight: 2 }}>
                <Popup>{zone.name}</Popup>
              </Circle>
            )
          }
          return null
        })}

        {/* Coéquipiers */}
        {teammates.map(tm => {
          const pos = positions[tm.id]
          if (!pos) return null
          return (
            <Marker key={tm.id} position={[pos.lat, pos.lng]} icon={createTeammateIcon(tm.team ?? '')}>
              <Popup>
                <strong>{tm.nickname}</strong>
                <br />
                <small>MAJ {formatTime(pos.recorded_at)}</small>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>

      {/* Légende */}
      <div className="absolute bottom-4 left-4 z-[1000] bg-mirax-card border border-mirax-border rounded-xl p-3 text-xs">
        <p className="text-gray-400 font-medium mb-2">Zones</p>
        {[['forbidden','Interdite'],['search','Recherche'],['danger','Danger'],['safety','Sécurité']].map(([k,v]) => (
          <div key={k} className="flex items-center gap-2 mt-1">
            <span className="w-3 h-1.5 rounded-full" style={{ background: ZONE_COLORS[k] }} />
            <span className="text-gray-500">{v}</span>
          </div>
        ))}
        <p className="text-gray-600 mt-2 text-[10px]">Seuls vos coéquipiers sont visibles</p>
      </div>
    </div>
  )
}
