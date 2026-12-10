import { useState } from 'react'
import { Brain, Sparkles, CheckCircle, XCircle, Lightbulb, Zap, FileText, AlertTriangle } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, logAction } from '@/lib/supabase'
import { AISuggestion } from '@/types'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { miraxToast } from '@/components/ui/Toast'

type AIRequestType = 'scenario' | 'clue' | 'event' | 'balance'

const REQUEST_TYPES: { type: AIRequestType; label: string; description: string; icon: React.ReactNode }[] = [
  { type: 'scenario', label: 'Scénario complet',   description: 'Génère un scénario de jeu adapté à votre partie', icon: <FileText className="w-5 h-5" /> },
  { type: 'clue',     label: 'Générer des indices', description: 'Indices adaptés à la zone et au nombre de joueurs', icon: <Lightbulb className="w-5 h-5" /> },
  { type: 'event',    label: 'Idées d\'événements', description: 'Événements surprises pour relancer la partie', icon: <Zap className="w-5 h-5" /> },
  { type: 'balance',  label: 'Équilibrer la partie', description: 'Propositions pour rendre la partie plus équitable', icon: <Brain className="w-5 h-5" /> },
]

export function AIAssistPage() {
  const { activeGame, players } = useGame()
  const { profile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([])
  const [accepted, setAccepted] = useState<Set<number>>(new Set())
  const [rejected, setRejected] = useState<Set<number>>(new Set())
  const [extraContext, setExtraContext] = useState('')
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null)

  async function requestSuggestions(type: AIRequestType) {
    if (!activeGame) {
      miraxToast('warning', 'Lancez une partie pour utiliser l\'assistant IA')
      return
    }

    setLoading(true)
    setSuggestions([])
    setAccepted(new Set())
    setRejected(new Set())

    const context = {
      game_name: activeGame.name,
      duration_minutes: activeGame.duration_minutes,
      player_count: players.length,
      tracker_count: players.filter(p => p.team === 'trackers').length,
      hunted_count: players.filter(p => p.team === 'hunted').length,
      victory_condition: activeGame.victory_condition,
      extra_context: extraContext,
      request_type: type,
    }

    try {
      // Appel à la Supabase Edge Function (côté serveur — clé API jamais exposée)
      const { data, error } = await supabase.functions.invoke('ai-assist', {
        body: context,
      })

      if (error) throw new Error(error.message)

      setAiAvailable(true)
      setSuggestions(data.suggestions ?? [])
    } catch (err) {
      setAiAvailable(false)
      miraxToast('error', 'L\'assistant IA est temporairement indisponible. Réessayez plus tard.', 'IA indisponible')
    } finally {
      setLoading(false)
    }
  }

  async function applySuggestion(suggestion: AISuggestion, index: number) {
    if (!activeGame || !profile) return

    // RÈGLE FONDAMENTALE : l'IA ne contrôle jamais directement la partie.
    // La validation humaine est obligatoire ici.
    // Cette fonction est uniquement appelée après confirmation du MJ.

    if (suggestion.type === 'clue') {
      await supabase.from('clues').insert({
        game_id: activeGame.id,
        created_by: profile.id,
        clue_type: 'text',
        title: suggestion.title,
        content: suggestion.content,
        target_team: 'trackers',
        is_ai_generated: true,
        ai_validated_by: profile.id,
      })
      await logAction({ game_id: activeGame.id, actor_profile_id: profile.id, action_type: 'ai_clue_applied', action_detail: { title: suggestion.title } })
      miraxToast('success', `Indice IA "${suggestion.title}" ajouté`)
    } else if (suggestion.type === 'event') {
      await supabase.from('game_events').insert({
        game_id: activeGame.id,
        created_by: profile.id,
        event_type: 'special_notification',
        title: suggestion.title,
        description: suggestion.content,
        target: 'all',
        is_ai_suggested: true,
        ai_validated_by: profile.id,
        triggered_at: new Date().toISOString(),
      })
      await logAction({ game_id: activeGame.id, actor_profile_id: profile.id, action_type: 'ai_event_applied', action_detail: { title: suggestion.title } })
      miraxToast('success', `Événement IA "${suggestion.title}" déclenché`)
    } else {
      miraxToast('info', 'Suggestion notée. Appliquez les changements manuellement.')
    }

    setAccepted(prev => new Set([...prev, index]))
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
          <Brain className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Assistant IA</h1>
          <p className="text-sm text-gray-500">Propositons uniquement — vous validez toujours avant l'application</p>
        </div>
        {aiAvailable !== null && (
          <Badge variant={aiAvailable ? 'success' : 'danger'} dot className="ml-auto">
            {aiAvailable ? 'IA disponible' : 'IA indisponible'}
          </Badge>
        )}
      </div>

      {/* Avertissement sécurité */}
      <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex gap-3">
        <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-yellow-300">L'IA propose, vous décidez</p>
          <p className="text-yellow-400/70 mt-0.5">Toute suggestion IA doit être validée par vous avant d'être appliquée. L'IA ne contrôle jamais directement la partie.</p>
        </div>
      </div>

      {/* Contexte supplémentaire */}
      <Card title="Contexte de la partie">
        <div>
          <label className="text-sm font-medium text-gray-300">Informations supplémentaires (optionnel)</label>
          <textarea
            value={extraContext}
            onChange={e => setExtraContext(e.target.value)}
            rows={2}
            className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            placeholder="Ex : La partie se déroule dans un parc, il fait nuit, les joueurs sont débutants..."
          />
        </div>
        {activeGame && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div className="bg-mirax-surface p-2 rounded-lg">
              <p className="text-gray-500">Partie</p>
              <p className="text-white mt-0.5">{activeGame.name}</p>
            </div>
            <div className="bg-mirax-surface p-2 rounded-lg">
              <p className="text-gray-500">Joueurs</p>
              <p className="text-white mt-0.5">{players.length} ({players.filter(p=>p.team==='trackers').length}T / {players.filter(p=>p.team==='hunted').length}R)</p>
            </div>
            <div className="bg-mirax-surface p-2 rounded-lg">
              <p className="text-gray-500">Durée</p>
              <p className="text-white mt-0.5">{activeGame.duration_minutes}min</p>
            </div>
          </div>
        )}
      </Card>

      {/* Types de requêtes */}
      <div className="grid grid-cols-2 gap-3">
        {REQUEST_TYPES.map(rt => (
          <button
            key={rt.type}
            onClick={() => requestSuggestions(rt.type)}
            disabled={loading}
            className="p-4 bg-mirax-card border border-mirax-border rounded-xl hover:border-purple-500/40 hover:bg-purple-500/5 transition-all text-left group disabled:opacity-50"
          >
            <div className="text-purple-400 mb-2 group-hover:scale-110 transition-transform">{rt.icon}</div>
            <p className="font-medium text-white text-sm">{rt.label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{rt.description}</p>
          </button>
        ))}
      </div>

      {loading && (
        <div className="text-center py-8">
          <Sparkles className="w-8 h-8 text-purple-400 mx-auto animate-pulse mb-3" />
          <p className="text-gray-400 text-sm">L'IA génère des propositions...</p>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <Card title={`${suggestions.length} proposition${suggestions.length > 1 ? 's' : ''} de l'IA`}>
          <div className="space-y-3">
            {suggestions.map((s, i) => (
              <div key={i} className={`p-4 rounded-xl border transition-all ${
                accepted.has(i) ? 'border-green-500/30 bg-green-500/5' :
                rejected.has(i) ? 'border-red-500/20 bg-red-500/5 opacity-50' :
                'border-mirax-border bg-mirax-surface'
              }`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="info">{s.type === 'clue' ? 'Indice' : s.type === 'event' ? 'Événement' : 'Scénario'}</Badge>
                      <span className="font-medium text-white text-sm">{s.title}</span>
                    </div>
                    <p className="text-sm text-gray-400">{s.content}</p>
                  </div>
                  {!accepted.has(i) && !rejected.has(i) && (
                    <div className="flex gap-2 flex-shrink-0">
                      <Button size="icon" variant="ghost" className="text-green-400 hover:text-green-300" onClick={() => applySuggestion(s, i)} title="Appliquer">
                        <CheckCircle className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => setRejected(prev => new Set([...prev, i]))} title="Rejeter">
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                  {accepted.has(i) && <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
