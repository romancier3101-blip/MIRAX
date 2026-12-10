import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { miraxToast } from '@/components/ui/Toast'
import { GamepadIcon, Shield } from 'lucide-react'

const schema = z.object({
  code: z.string().length(6, 'Le code doit faire exactement 6 chiffres').regex(/^\d{6}$/, 'Chiffres uniquement'),
  nickname: z.string().min(2, 'Minimum 2 caractères').max(20, 'Maximum 20 caractères')
    .regex(/^[a-zA-Z0-9_\- ]+$/, 'Caractères non autorisés'),
})

type FormData = z.infer<typeof schema>

export function JoinGamePage() {
  const { code: urlCode } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [gpsConsent, setGpsConsent] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { code: urlCode ?? '' },
  })

  async function onSubmit(data: FormData) {
    setLoading(true)

    // Vérifie que la partie existe et est ouverte
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('id, name, status, max_players')
      .eq('code', data.code)
      .single()

    if (gameError || !game) {
      miraxToast('error', 'Code de partie incorrect ou partie inexistante')
      setLoading(false)
      return
    }

    if (!['waiting', 'active'].includes(game.status)) {
      miraxToast('error', 'Cette partie n\'accepte plus de joueurs')
      setLoading(false)
      return
    }

    // Vérifie la capacité
    const { count } = await supabase
      .from('game_players')
      .select('*', { count: 'exact', head: true })
      .eq('game_id', game.id)

    if ((count ?? 0) >= game.max_players) {
      miraxToast('error', 'La partie est complète')
      setLoading(false)
      return
    }

    // Génère un token de session anonyme
    const sessionToken = crypto.randomUUID()

    // Crée le joueur
    const { data: player, error: playerError } = await supabase
      .from('game_players')
      .insert({
        game_id: game.id,
        nickname: data.nickname.trim(),
        status: 'waiting',
        gps_consent: gpsConsent,
        gps_sharing_active: false,
        is_connected: true,
        session_token: sessionToken,
        last_seen: new Date().toISOString(),
      })
      .select()
      .single()

    if (playerError) {
      if (playerError.message.includes('unique')) {
        miraxToast('error', 'Ce pseudonyme est déjà utilisé dans cette partie')
      } else {
        miraxToast('error', 'Impossible de rejoindre la partie')
      }
      setLoading(false)
      return
    }

    // Stocke en sessionStorage (pas localStorage — efface à la fermeture du navigateur)
    sessionStorage.setItem('mirax_player', JSON.stringify({
      player_id: player.id,
      game_id: game.id,
      game_name: game.name,
      nickname: data.nickname.trim(),
      session_token: sessionToken,
      gps_consent: gpsConsent,
    }))

    miraxToast('success', `Bienvenue dans "${game.name}" !`)
    navigate('/play')
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-mirax-bg flex flex-col items-center justify-center p-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-hunted/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="56" height="56" className="mb-4">
            <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#0a0a0f" stroke="#166534" strokeWidth="1.5"/>
            <line x1="32" y1="14" x2="32" y2="50" stroke="#166534" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="14" y1="32" x2="50" y2="32" stroke="#166534" strokeWidth="1.5" strokeLinecap="round"/>
            <circle cx="32" cy="32" r="6" fill="none" stroke="#166534" strokeWidth="2"/>
            <circle cx="32" cy="32" r="2" fill="#166534"/>
          </svg>
          <h1 className="text-3xl font-bold tracking-widest text-white">MIRAX</h1>
          <p className="text-sm text-gray-500 mt-1">Rejoindre une partie</p>
        </div>

        <div className="bg-mirax-card border border-mirax-border rounded-xl p-6 shadow-2xl">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input
              label="Code de la partie"
              placeholder="000000"
              maxLength={6}
              error={errors.code?.message}
              hint="6 chiffres fournis par le maître du jeu"
              className="text-center text-2xl font-mono tracking-widest"
              {...register('code')}
            />

            <Input
              label="Votre pseudonyme"
              placeholder="Ex : Fantôme42"
              error={errors.nickname?.message}
              hint="2 à 20 caractères, lettres et chiffres"
              {...register('nickname')}
            />

            {/* Consentement GPS */}
            <div className="p-4 bg-mirax-surface rounded-xl border border-mirax-border">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="gps_consent"
                  checked={gpsConsent}
                  onChange={e => setGpsConsent(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-green-500 flex-shrink-0"
                />
                <label htmlFor="gps_consent" className="text-sm">
                  <span className="text-white font-medium">Partager ma position GPS</span>
                  <p className="text-gray-500 text-xs mt-1">
                    Votre position sera visible uniquement par le maître du jeu et les membres de votre équipe pendant la partie.
                    Vous pouvez arrêter le partage à tout moment. Les données sont supprimées à la fin de la partie.
                  </p>
                </label>
              </div>
            </div>

            <Button type="submit" size="lg" loading={loading} variant="hunted" className="w-full">
              <GamepadIcon className="w-4 h-4" />
              Rejoindre la partie
            </Button>
          </form>

          {/* Règles de sécurité */}
          <div className="mt-5 pt-5 border-t border-mirax-border">
            <div className="flex items-start gap-2 text-xs text-gray-500">
              <Shield className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-600" />
              <p>En rejoignant, vous acceptez de respecter les règles de sécurité : pas de contact physique obligatoire, respect du code de la route, droit d'arrêter à tout moment.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
