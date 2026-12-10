import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { miraxToast } from '@/components/ui/Toast'
import { Eye, EyeOff, Crosshair } from 'lucide-react'

const schema = z.object({
  email: z.string().email('Adresse email invalide'),
  password: z.string().min(6, 'Mot de passe trop court'),
})

type FormData = z.infer<typeof schema>

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  async function onSubmit(data: FormData) {
    setLoading(true)
    const { error } = await signIn(data.email, data.password)
    setLoading(false)

    if (error) {
      miraxToast('error', 'Email ou mot de passe incorrect', 'Connexion échouée')
    } else {
      navigate('/gm')
    }
  }

  return (
    <div className="min-h-screen bg-mirax-bg flex flex-col items-center justify-center p-4">
      {/* Background décoratif */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent-blue/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-tracker/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
              <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#0a0a0f" stroke="#3b82f6" strokeWidth="1.5"/>
              <line x1="32" y1="14" x2="32" y2="50" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="14" y1="32" x2="50" y2="32" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
              <circle cx="32" cy="32" r="6" fill="none" stroke="#3b82f6" strokeWidth="2"/>
              <circle cx="32" cy="32" r="2" fill="#3b82f6"/>
              <path d="M32,14 L32,20" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/>
              <path d="M50,32 L44,32" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/>
              <path d="M32,50 L32,44" stroke="#166534" strokeWidth="2" strokeLinecap="round"/>
              <path d="M14,32 L20,32" stroke="#166534" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-widest text-white">MIRAX</h1>
          <p className="text-sm text-gray-500 mt-1">Jeux de traque en temps réel</p>
        </div>

        {/* Formulaire */}
        <div className="bg-mirax-card border border-mirax-border rounded-xl p-6 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-5">Connexion maître du jeu</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input
              label="Adresse email"
              type="email"
              autoComplete="email"
              placeholder="vous@exemple.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="relative">
              <Input
                label="Mot de passe"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-7 text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              <Crosshair className="w-4 h-4" />
              Se connecter
            </Button>
          </form>

          <div className="mt-5 pt-5 border-t border-mirax-border text-center space-y-2">
            <p className="text-sm text-gray-500">
              Pas encore de compte ?{' '}
              <Link to="/register" className="text-accent-blue hover:text-blue-400 font-medium">
                Créer un compte
              </Link>
            </p>
            <p className="text-sm text-gray-500">
              Vous êtes joueur ?{' '}
              <Link to="/join" className="text-green-500 hover:text-green-400 font-medium">
                Rejoindre une partie
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-gray-600 mt-6">
          Espace administrateur :{' '}
          <Link to="/admin/login" className="text-gray-500 hover:text-gray-400">
            Accès restreint
          </Link>
        </p>
      </div>
    </div>
  )
}
