import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Lightbulb, MapPin, Circle, MessageSquare, Ruler } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Clue } from '@/types'
import { usePlayerSession } from '@/hooks/usePlayerSession'
import { formatTime } from '@/lib/utils'
import { Badge } from '@/components/ui/Badge'

const CLUE_ICONS: Record<string, React.ReactNode> = {
  text:                 <MessageSquare className="w-4 h-4" />,
  map_point:            <MapPin className="w-4 h-4" />,
  zone:                 <Circle className="w-4 h-4" />,
  distance:             <Ruler className="w-4 h-4" />,
  approximate_position: <MapPin className="w-4 h-4" />,
}

export function PlayerCluesPage() {
  const { player, session } = useOutletContext<ReturnType<typeof usePlayerSession>>()
  const [clues, setClues] = useState<Clue[]>([])

  useEffect(() => {
    if (!session || !player) return

    const loadClues = () => {
      let query = supabase.from('clues').select('*').eq('game_id', session.game_id).order('sent_at', { ascending: false })
      // Filtre : indices envoyés à mon équipe ou à moi personnellement
      if (player.team) {
        query = query.or(`target_team.eq.${player.team},target_team.eq.both,target_player_id.eq.${session.player_id}`)
      } else {
        query = query.eq('target_player_id', session.player_id)
      }
      query.then(({ data }) => { if (data) setClues(data as Clue[]) })
    }

    loadClues()

    const channel = supabase.channel(`pclues-${session.game_id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'clues', filter: `game_id=eq.${session.game_id}` },
        () => loadClues())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [session?.game_id, player?.id, player?.team])

  if (!player) return null

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <Lightbulb className="w-5 h-5 text-yellow-400" />
        <h2 className="font-bold text-white text-lg">Indices</h2>
        <Badge variant="default">{clues.length}</Badge>
      </div>

      {clues.length === 0 ? (
        <div className="text-center py-12 text-gray-600">
          <Lightbulb className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Aucun indice pour le moment</p>
          <p className="text-xs mt-1">Le maître du jeu peut vous envoyer des indices</p>
        </div>
      ) : (
        clues.map(clue => (
          <div key={clue.id} className="bg-mirax-card border border-yellow-500/20 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-yellow-400">{CLUE_ICONS[clue.clue_type]}</span>
              <span className="font-semibold text-white text-sm">{clue.title}</span>
              {clue.is_ai_generated && <Badge variant="info">IA</Badge>}
            </div>
            <p className="text-sm text-gray-300">{clue.content}</p>
            {clue.distance_meters && (
              <p className="text-xs text-yellow-400/70 mt-2">Distance approximative : ~{clue.distance_meters}m</p>
            )}
            {clue.lat && clue.lng && (
              <p className="text-xs text-blue-400/70 mt-1">
                <MapPin className="w-3 h-3 inline mr-1" />
                Position : {clue.lat.toFixed(4)}, {clue.lng.toFixed(4)}
              </p>
            )}
            <p className="text-xs text-gray-600 mt-2">{formatTime(clue.sent_at)}</p>
          </div>
        ))
      )}
    </div>
  )
}
