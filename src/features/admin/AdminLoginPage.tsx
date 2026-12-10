import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { miraxToast } from '@/components/ui/Toast'
import { Shield, Lock } from 'lucide-react'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error || !data.user) {
      miraxToast('error', 'Identifiants incorrects', 'Accès refusé')
      setLoading(false)
      return
    }

    // Vérifie que c'est bien un admin
    const { data: adminCheck } = await supabase
      .from('admin_users')
      .select('id')
      .eq('id', data.user.id)
      .single()

    if (!adminCheck) {
      await supabase.auth.signOut()
      miraxToast('error', 'Ce compte n\'a pas accès à l\'espace administrateur', 'Accès refusé')
      setLoading(false)
      return
    }

    // Log la connexion admin
    await supabase.from('server_logs').insert({
      level: 'security',
      message: `Connexion admin réussie`,
      details: { user_id: data.user.id, email: data.user.email },
    })

    // Met à jour last_login
    await supabase.from('admin_users').update({ last_login: new Date().toISOString(), login_attempts: 0 }).eq('id', data.user.id)

    navigate('/admin')
  }

  return (
    <div className="min-h-screen bg-mirax-bg flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-red-900/30 border border-red-700/50 flex items-center justify-center mb-4">
            <Shield className="w-7 h-7 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Administration MIRAX</h1>
          <p className="text-sm text-gray-500 mt-1">Accès restreint — authentification requise</p>
        </div>

        <div className="bg-mirax-card border border-red-700/30 rounded-xl p-6 shadow-2xl">
          <div className="flex items-center gap-2 mb-5 p-3 bg-red-900/20 rounded-lg">
            <Lock className="w-4 h-4 text-red-400" />
            <p className="text-xs text-red-300">Zone sécurisée — toutes les connexions sont journalisées</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email administrateur"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
            />
            <Input
              label="Mot de passe"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
            />
            <Button type="submit" variant="danger" size="lg" loading={loading} className="w-full mt-2">
              <Shield className="w-4 h-4" />
              Accéder à l'administration
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
