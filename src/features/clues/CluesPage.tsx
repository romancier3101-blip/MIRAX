import { useState, useEffect } from 'react'
import { Lightbulb, MapPin, Circle, MessageSquare, Ruler, Send } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, logAction } from '@/lib/supabase'
import { Clue, ClueType } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { miraxToast } from '@/components/ui/Toast'
import { formatTime } from '@/lib/utils'

const CLUE_TYPES: { type: ClueType; label: string; icon: React.ReactNode }[] = [
  { type: 'text',               label: 'Message texte',    icon: <MessageSquare className="w-4 h-4" /> },
  { type: 'map_point',          label: 'Point sur la carte', icon: <MapPin className="w-4 h-4" /> },
  { type: 'zone',               label: 'Zone à explorer',  icon: <Circle className="w-4 h-4" /> },
  { type: 'distance',           label: 'Distance indicative', icon: <Ruler className="w-4 h-4" /> },
  { type: 'approximate_position', label: 'Position approximative', icon: <MapPin className="w-4 h-4" /> },
]

export function CluesPage() {
  const { activeGame, players } = useGame()
  const { profile } = useAuth()
  const [clues, setClues] = useState<Clue[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    clue_type: 'text' as ClueType,
    title: '',
    content: '',
    target_team: 'trackers' as 'trackers' | 'hunted' | 'both',
    target_player_id: '',
    lat: '', lng: '', radius_meters: '', distance_meters: '',
  })
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!activeGame) return
    supabase.from('clues').select('*').eq('game_id', activeGame.id).order('sent_at', { ascending: false }).limit(50)
      .then(({ data }) => { if (data) setClues(data as Clue[]) })
  }, [activeGame?.id])

  async function sendClue() {
    if (!activeGame || !profile || !form.title.trim() || !form.content.trim()) return
    setSending(true)

    const { error } = await supabase.from('clues').insert({
      game_id: activeGame.id,
      created_by: profile.id,
      clue_type: form.clue_type,
      title: form.title,
      content: form.content,
      target_team: form.target_player_id ? null : form.target_team,
      target_player_id: form.target_player_id || null,
      lat: form.lat ? parseFloat(form.lat) : null,
      lng: form.lng ? parseFloat(form.lng) : null,
      radius_meters: form.radius_meters ? parseInt(form.radius_meters) : null,
      distance_meters: form.distance_meters ? parseInt(form.distance_meters) : null,
      is_ai_generated: false,
    })

    setSending(false)

    if (error) {
      miraxToast('error', 'Impossible d\'envoyer l\'indice')
      return
    }

    await logAction({ game_id: activeGame.id, actor_profile_id: profile.id, action_type: 'clue_sent', action_detail: { type: form.clue_type, title: form.title } })
    miraxToast('success', `Indice "${form.title}" envoyé`)
    setShowCreate(false)

    // Recharge les indices
    supabase.from('clues').select('*').eq('game_id', activeGame.id).order('sent_at', { ascending: false }).limit(50)
      .then(({ data }) => { if (data) setClues(data as Clue[]) })
  }

  if (!activeGame) {
    return <div className="flex items-center justify-center h-full text-gray-500"><p>Aucune partie active</p></div>
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Indices</h1>
          <p className="text-sm text-gray-500 mt-1">{clues.length} indice{clues.length !== 1 ? 's' : ''} envoyé{clues.length !== 1 ? 's' : ''}</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Lightbulb className="w-4 h-4" />
          Envoyer un indice
        </Button>
      </div>

      <Card title="Historique des indices">
        {clues.length === 0 ? (
          <p className="text-center text-gray-500 text-sm py-4">Aucun indice envoyé</p>
        ) : (
          <div className="space-y-2">
            {clues.map(clue => {
              const ct = CLUE_TYPES.find(c => c.type === clue.clue_type)
              const targetPlayer = players.find(p => p.id === clue.target_player_id)
              return (
                <div key={clue.id} className="p-3 bg-mirax-surface rounded-lg flex items-start gap-3">
                  <span className="text-yellow-400 mt-0.5">{ct?.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-white text-sm">{clue.title}</span>
                      {clue.is_ai_generated && <Badge variant="info">IA</Badge>}
                    </div>
                    <p className="text-sm text-gray-400">{clue.content}</p>
                    {clue.distance_meters && <p className="text-xs text-gray-500 mt-1">Distance : ~{clue.distance_meters}m</p>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <Badge variant={clue.target_team === 'trackers' ? 'tracker' : clue.target_team === 'hunted' ? 'hunted' : 'default'}>
                      {targetPlayer ? targetPlayer.nickname :
                       clue.target_team === 'trackers' ? 'Traqueurs' :
                       clue.target_team === 'hunted' ? 'Recherchés' : 'Tous'}
                    </Badge>
                    <p className="text-xs text-gray-600 mt-1">{formatTime(clue.sent_at)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Envoyer un indice" size="md">
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-300">Type d'indice</label>
            <select
              value={form.clue_type}
              onChange={e => setForm(f => ({ ...f, clue_type: e.target.value as ClueType }))}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
            >
              {CLUE_TYPES.map(ct => <option key={ct.type} value={ct.type}>{ct.label}</option>)}
            </select>
          </div>

          <Input label="Titre *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Ex : Ils se dirigent vers le nord" />

          <div>
            <label className="text-sm font-medium text-gray-300">Contenu *</label>
            <textarea
              value={form.content}
              onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
              rows={3}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue resize-none"
              placeholder="Description détaillée de l'indice..."
            />
          </div>

          {(form.clue_type === 'map_point' || form.clue_type === 'approximate_position') && (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Latitude" type="number" step="any" value={form.lat} onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} placeholder="48.8566" />
              <Input label="Longitude" type="number" step="any" value={form.lng} onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} placeholder="2.3522" />
            </div>
          )}

          {form.clue_type === 'distance' && (
            <Input label="Distance (mètres)" type="number" value={form.distance_meters} onChange={e => setForm(f => ({ ...f, distance_meters: e.target.value }))} placeholder="500" />
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-300">Destinataire</label>
              <select
                value={form.target_player_id || form.target_team}
                onChange={e => {
                  const val = e.target.value
                  if (['trackers','hunted','both'].includes(val)) {
                    setForm(f => ({ ...f, target_team: val as 'trackers'|'hunted'|'both', target_player_id: '' }))
                  } else {
                    setForm(f => ({ ...f, target_player_id: val }))
                  }
                }}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
              >
                <option value="trackers">Traqueurs</option>
                <option value="hunted">Recherchés</option>
                <option value="both">Les deux équipes</option>
                <optgroup label="Joueur spécifique">
                  {players.map(p => <option key={p.id} value={p.id}>{p.nickname}</option>)}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>Annuler</Button>
            <Button onClick={sendClue} loading={sending} disabled={!form.title.trim() || !form.content.trim()} className="flex-1">
              <Send className="w-4 h-4" /> Envoyer l'indice
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
