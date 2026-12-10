import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { miraxToast } from '@/components/ui/Toast'

const schema = z.object({
  username: z.string()
    .min(3, 'Minimum 3 caractères')
    .max(20, 'Maximum 20 caractères')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Lettres, chiffres, _ et - uniquement'),
  display_name: z.string().min(2, 'Minimum 2 caractères').max(50, 'Maximum 50 caractères'),
  email: z.string().email('Adresse email invalide'),
  password: z.string().min(8, 'Minimum 8 caractères'),
  confirm_password: z.string(),
}).refine(d => d.password === d.confirm_password, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirm_password'],
})

type FormData = z.infer<typeof schema>

export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  async function onSubmit(data: FormData) {
    setLoading(true)
    const { error } = await signUp(data.email, data.password, data.username, data.display_name)
    setLoading(false)

    if (error) {
      if (error.message.includes('already registered')) {
        miraxToast('error', 'Cet email est déjà utilisé', 'Inscription échouée')
      } else {
        miraxToast('error', error.message, 'Inscription échouée')
      }
    } else {
      miraxToast('success', 'Vérifiez votre email pour confirmer votre compte', 'Compte créé !')
      navigate('/login')
    }
  }

  return (
    <div className="min-h-screen bg-mirax-bg flex flex-col items-center justify-center p-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 right-1/3 w-96 h-96 bg-accent-blue/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <h1 className="text-3xl font-bold tracking-widest text-white">MIRAX</h1>
          <p className="text-sm text-gray-500 mt-1">Créer un compte maître du jeu</p>
        </div>

        <div className="bg-mirax-card border border-mirax-border rounded-xl p-6 shadow-2xl">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input
              label="Nom d'utilisateur"
              placeholder="mon_pseudo"
              error={errors.username?.message}
              hint="Lettres, chiffres, _ et - uniquement"
              {...register('username')}
            />
            <Input
              label="Nom affiché"
              placeholder="Mon Prénom"
              error={errors.display_name?.message}
              {...register('display_name')}
            />
            <Input
              label="Adresse email"
              type="email"
              autoComplete="email"
              placeholder="vous@exemple.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Mot de passe"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 caractères"
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="Confirmer le mot de passe"
              type="password"
              autoComplete="new-password"
              placeholder="Répéter le mot de passe"
              error={errors.confirm_password?.message}
              {...register('confirm_password')}
            />

            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              Créer mon compte
            </Button>
          </form>

          <div className="mt-5 pt-5 border-t border-mirax-border text-center">
            <p className="text-sm text-gray-500">
              Déjà un compte ?{' '}
              <Link to="/login" className="text-accent-blue hover:text-blue-400 font-medium">
                Se connecter
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
