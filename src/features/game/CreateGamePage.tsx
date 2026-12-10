import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, logAction } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'
import { miraxToast } from '@/components/ui/Toast'
import { MapPin, Clock, Users, Trophy, Settings2 } from 'lucide-react'

const schema = z.object({
  name: z.string().min(3, 'Minimum 3 caractères').max(100),
  description: z.string().max(500).optional(),
  duration_minutes: z.coerce.number().min(5, 'Minimum 5 minutes').max(480, 'Maximum 8h'),
  max_players: z.coerce.number().min(2).max(200),
  max_trackers: z.coerce.number().min(1),
  max_hunted: z.coerce.number().min(1),
  center_lat: z.coerce.number().min(-90).max(90).optional().or(z.literal('')),
  center_lng: z.coerce.number().min(-180).max(180).optional().or(z.literal('')),
  radius_meters: z.coerce.number().min(100).max(50000).optional(),
  victory_condition: z.enum(['survival', 'elimination', 'custom']),
  victory_description: z.string().max(500).optional(),
  gps_update_interval_seconds: z.coerce.number().min(5).max(300),
  allow_team_chat: z.boolean(),
})

type FormData = z.infer<typeof schema>

export function CreateGamePage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)

  const { register, handleSubmit, formState: { errors }, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      duration_minutes: 60,
      max_players: 10,
      max_trackers: 3,
      max_hunted: 7,
      radius_meters: 2000,
      victory_condition: 'survival',
      gps_update_interval_seconds: 15,
      allow_team_chat: true,
    }
  })

  const steps = [
    { label: 'Infos générales', icon: Settings2 },
    { label: 'Zone & GPS',       icon: MapPin },
    { label: 'Joueurs',          icon: Users },
    { label: 'Victoire',         icon: Trophy },
  ]

  async function onSubmit(data: FormData) {
    if (!profile) return
    setLoading(true)

    // Génère un code unique côté client
    let codeData: string | null = null
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000))
      const { count } = await supabase
        .from('games')
        .select('*', { count: 'exact', head: true })
        .eq('code', candidate)
      if (count === 0) { codeData = candidate; break }
    }
    if (!codeData) {
      miraxToast('error', 'Erreur lors de la génération du code', 'Erreur')
      setLoading(false)
      return
    }

    const { data: game, error } = await supabase.from('games').insert({
      code: codeData,
      name: data.name,
      description: data.description || null,
      gamemaster_id: profile.id,
      status: 'draft',
      duration_minutes: data.duration_minutes,
      max_players: data.max_players,
      max_trackers: data.max_trackers,
      max_hunted: data.max_hunted,
      center_lat: data.center_lat || null,
      center_lng: data.center_lng || null,
      radius_meters: data.radius_meters || null,
      victory_condition: data.victory_condition,
      victory_description: data.victory_description || null,
      gps_update_interval_seconds: data.gps_update_interval_seconds,
      allow_team_chat: data.allow_team_chat,
    }).select().single()

    if (error || !game) {
      miraxToast('error', error?.message || 'Erreur lors de la création', 'Erreur')
      setLoading(false)
      return
    }

    await logAction({
      game_id: game.id,
      actor_profile_id: profile.id,
      action_type: 'game_created',
      action_detail: { name: data.name, code: codeData },
    })

    miraxToast('success', `Partie créée avec le code #${codeData}`, `"${data.name}" créée`)
    navigate(`/gm/games/${game.id}`)
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Créer une partie</h1>
        <p className="text-gray-500 text-sm mt-1">Configurez votre prochaine partie MIRAX</p>
      </div>

      {/* Étapes */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2">
        {steps.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setStep(i)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
              i === step
                ? 'bg-accent-blue/20 text-accent-blue border border-accent-blue/30'
                : i < step
                ? 'text-green-400 border border-green-500/20 bg-green-500/5'
                : 'text-gray-500 border border-mirax-border'
            }`}
          >
            <s.icon className="w-4 h-4" />
            {s.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Étape 0 : Infos générales */}
        {step === 0 && (
          <Card title="Informations générales">
            <div className="space-y-4">
              <Input
                label="Nom de la partie *"
                placeholder="Ex : Traque nocturne à Paris"
                error={errors.name?.message}
                {...register('name')}
              />
              <div>
                <label className="text-sm font-medium text-gray-300">Description</label>
                <textarea
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-accent-blue text-sm resize-none"
                  rows={3}
                  placeholder="Décrivez le contexte de votre partie..."
                  {...register('description')}
                />
              </div>
              <Input
                label="Durée (minutes) *"
                type="number"
                error={errors.duration_minutes?.message}
                {...register('duration_minutes')}
              />
            </div>
          </Card>
        )}

        {/* Étape 1 : Zone & GPS */}
        {step === 1 && (
          <Card title="Zone de jeu & GPS">
            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                Définissez le centre de la zone de jeu et son rayon. Ces informations seront visibles sur la carte.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Latitude du centre"
                  type="number"
                  step="any"
                  placeholder="48.8566"
                  {...register('center_lat')}
                />
                <Input
                  label="Longitude du centre"
                  type="number"
                  step="any"
                  placeholder="2.3522"
                  {...register('center_lng')}
                />
              </div>
              <Input
                label="Rayon de jeu (mètres)"
                type="number"
                placeholder="2000"
                hint="Zone circulaire visible sur la carte"
                {...register('radius_meters')}
              />
              <Input
                label="Intervalle GPS (secondes)"
                type="number"
                hint="Minimum recommandé : 10 secondes"
                error={errors.gps_update_interval_seconds?.message}
                {...register('gps_update_interval_seconds')}
              />
            </div>
          </Card>
        )}

        {/* Étape 2 : Joueurs */}
        {step === 2 && (
          <Card title="Configuration des équipes">
            <div className="space-y-4">
              <Input
                label="Nombre maximum de joueurs"
                type="number"
                error={errors.max_players?.message}
                {...register('max_players')}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Input
                    label="Max Traqueurs (rouge)"
                    type="number"
                    error={errors.max_trackers?.message}
                    {...register('max_trackers')}
                  />
                </div>
                <div>
                  <Input
                    label="Max Recherchés (vert)"
                    type="number"
                    error={errors.max_hunted?.message}
                    {...register('max_hunted')}
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-mirax-surface rounded-lg">
                <input
                  type="checkbox"
                  id="allow_team_chat"
                  className="w-4 h-4 accent-blue-500"
                  {...register('allow_team_chat')}
                />
                <label htmlFor="allow_team_chat" className="text-sm text-gray-300">
                  Autoriser le chat d'équipe entre joueurs
                </label>
              </div>
            </div>
          </Card>
        )}

        {/* Étape 3 : Victoire */}
        {step === 3 && (
          <Card title="Conditions de victoire">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-300">Mode de victoire</label>
                <select
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent-blue"
                  {...register('victory_condition')}
                >
                  <option value="survival">Survie — Les Recherchés gagnent en restant libres pendant toute la durée</option>
                  <option value="elimination">Élimination — Les Traqueurs gagnent en éliminant tous les Recherchés</option>
                  <option value="custom">Personnalisé — Définissez vos propres règles</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300">Description des règles (optionnel)</label>
                <textarea
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-surface text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-accent-blue text-sm resize-none"
                  rows={4}
                  placeholder="Décrivez les règles spéciales, les conditions de victoire personnalisées..."
                  {...register('victory_description')}
                />
              </div>
            </div>
          </Card>
        )}

        {/* Navigation étapes */}
        <div className="flex gap-3 mt-6">
          {step > 0 && (
            <Button type="button" variant="secondary" onClick={() => setStep(step - 1)}>
              Précédent
            </Button>
          )}
          {step < steps.length - 1 ? (
            <Button type="button" onClick={() => setStep(step + 1)} className="flex-1">
              Suivant
            </Button>
          ) : (
            <Button type="submit" loading={loading} className="flex-1">
              Créer la partie
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
