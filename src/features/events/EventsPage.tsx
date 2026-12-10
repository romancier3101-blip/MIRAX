import { useState, useEffect } from 'react'
import { Zap, Bell, AlertTriangle, Trophy, Timer, Settings, Radio } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, logAction } from '@/lib/supabase'
import { GameEvent, EventType } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { miraxToast } from '@/components/ui/Toast'
import { formatTime } from '@/lib/utils'

const EVENT_TYPES: { type: EventType; label: string; icon: React.ReactNode; color: string }[] = [
  { type: 'general_alert',      label: 'Alerte générale',    icon: <Bell className="w-5 h-5" />,          color: 'text-yellow-400' },
  { type: 'surprise',           label: 'Événement surprise', icon: <Zap className="w-5 h-5" />,           color: 'text-purple-400' },
  { type: 'zone_reduction',     label: 'Réduction de zone',  icon: <AlertTriangle className="w-5 h-5" />, color: 'text-orange-400' },
  { type: 'team_bonus',         label: 'Bonus d\'équipe',    icon: <Trophy className="w-5 h-5" />,        color: 'text-green-400' },
  { type: 'countdown',          label: 'Compte à rebours',   icon: <Timer className="w-5 h-5" />,         color: 'text-red-400' },
  { type: 'rule_change',        label: 'Modification règles',icon: <Settings className="w-5 h-5" />,      color: 'text-blue-400' },
  { type: 'special_notification',label: 'Notification spéciale', icon: <Radio className="w-5 h-5" />,    color: 'text-cyan-400' },
]

export function EventsPage() {
  const { activeGame } = useGame()
  const { profile } = useAuth()
  const [events, setEvents] = useState<GameEvent[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    event_type: 'general_alert' as EventType,
    title: '',
    description: '',
    target: 'all' as 'all' | 'trackers' | 'hunted',
    duration_seconds: '',
  })
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!activeGame) return
    supabase.from('game_events')
      .select('*')
      .eq('game_id', activeGame.id)
      .order('triggered_at', { ascending: false })
      .limit(50)
      .then(({ data }) => { if (data) setEvents(data as GameEvent[]) })

    const channel = supabase.channel(`events-${activeGame.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_events', filter: `game_id=eq.${activeGame.id}` },
        (payload) => setEvents(prev => [payload.new as GameEvent, ...prev]))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [activeGame?.id])

  async function triggerEvent() {
    if (!activeGame || !profile || !form.title.trim()) return
    setSending(true)

    const { data, error } = await supabase.from('game_events').insert({
      game_id: activeGame.id,
      created_by: profile.id,
      event_type: form.event_type,
      title: form.title,
      description: form.description || null,
      target: form.target,
      duration_seconds: form.duration_seconds ? parseInt(form.duration_seconds) : null,
      is_active: true,
      is_ai_suggested: false,
      triggered_at: new Date().toISOString(),
      expires_at: form.duration_seconds
        ? new Date(Date.now() + parseInt(form.duration_seconds) * 1000).toISOString()
        : null,
    }).select().single()

    setSending(false)

    if (error || !data) {
      miraxToast('error', 'Impossible de déclencher l\'événement')
      return
    }

    await logAction({ game_id: activeGame.id, actor_profile_id: profile.id, action_type: 'event_triggered', action_detail: { event_type: form.event_type, title: form.title } })
    miraxToast('success', `Événement "${form.title}" déclenché`)
    setShowCreate(false)
    setForm({ event_type: 'general_alert', title: '', description: '', target: 'all', duration_seconds: '' })
  }

  if (!activeGame) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>Aucune partie active</p>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Événements dynamiques</h1>
          <p className="text-sm text-gray-500 mt-1">Déclenchez des événements qui s'affichent en temps réel sur les téléphones</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Zap className="w-4 h-4" />
          Déclencher un événement
        </Button>
      </div>

      {/* Types d'événements */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {EVENT_TYPES.map(et => (
          <button
            key={et.type}
            onClick={() => { setForm(f => ({ ...f, event_type: et.type })); setShowCreate(true) }}
            className="p-4 bg-mirax-card border border-mirax-border rounded-xl hover:border-gray-500 transition-all text-left group"
          >
            <div className={`${et.color} mb-2 group-hover:scale-110 transition-transform`}>{et.icon}</div>
            <p className="text-sm font-medium text-white">{et.label}</p>
          </button>
        ))}
      </div>

      {/* Historique */}
      <Card title="Événements déclenchés">
        {events.length === 0 ? (
          <p className="text-center text-gray-500 text-sm py-4">Aucun événement pour le moment</p>
        ) : (
          <div className="space-y-2">
            {events.map(event => {
              const et = EVENT_TYPES.find(e => e.type === event.event_type)
              return (
                <div key={event.id} className="flex items-center gap-3 p-3 bg-mirax-surface rounded-lg">
                  <span className={et?.color ?? 'text-gray-400'}>{et?.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white">{event.title}</p>
                    {event.description && <p className="text-xs text-gray-500 truncate">{event.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span>{event.target === 'all' ? 'Tous' : event.target === 'trackers' ? 'Traqueurs' : 'Recherchés'}</span>
                    <span>{formatTime(event.triggered_at)}</span>
                    {event.is_ai_suggested && <span className="text-purple-400">IA</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* Modal création */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Déclencher un événement" size="md">
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-300">Type d'événement</label>
            <select
              value={form.event_type}
              onChange={e => setForm(f => ({ ...f, event_type: e.target.value as EventType }))}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
            >
              {EVENT_TYPES.map(et => <option key={et.type} value={et.type}>{et.label}</option>)}
            </select>
          </div>
          <Input
            label="Titre *"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Ex : Zone réduite ! Revenez vers le centre"
          />
          <div>
            <label className="text-sm font-medium text-gray-300">Description (optionnel)</label>
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={2}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue resize-none"
              placeholder="Détails supplémentaires..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-300">Destinataires</label>
              <select
                value={form.target}
                onChange={e => setForm(f => ({ ...f, target: e.target.value as 'all' | 'trackers' | 'hunted' }))}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
              >
                <option value="all">Tous les joueurs</option>
                <option value="trackers">Traqueurs uniquement</option>
                <option value="hunted">Recherchés uniquement</option>
              </select>
            </div>
            <Input
              label="Durée (secondes)"
              type="number"
              placeholder="Ex : 60"
              value={form.duration_seconds}
              onChange={e => setForm(f => ({ ...f, duration_seconds: e.target.value }))}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>Annuler</Button>
            <Button onClick={triggerEvent} loading={sending} disabled={!form.title.trim()} className="flex-1">
              <Zap className="w-4 h-4" />
              Déclencher maintenant
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
