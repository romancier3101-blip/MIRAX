import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Profile } from '@/types'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/Modal'
import { miraxToast } from '@/components/ui/Toast'
import { formatDate } from '@/lib/utils'
import { Ban, CheckCircle } from 'lucide-react'

export function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([])
  const [suspendTarget, setSuspendTarget] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('*').order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setUsers(data as Profile[]) })
  }, [])

  async function toggleSuspend(user: Profile) {
    setLoading(true)
    const { error } = await supabase.from('profiles')
      .update({ is_suspended: !user.is_suspended })
      .eq('id', user.id)
    setLoading(false)

    if (error) {
      miraxToast('error', 'Impossible de modifier le compte')
    } else {
      miraxToast('success', `Compte ${user.is_suspended ? 'réactivé' : 'suspendu'}`)
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_suspended: !u.is_suspended } : u))
      setSuspendTarget(null)
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-6">Utilisateurs</h1>
      <div className="bg-mirax-card border border-mirax-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-mirax-border">
            <tr className="text-left text-gray-500">
              <th className="px-4 py-3 font-medium">Utilisateur</th>
              <th className="px-4 py-3 font-medium">Rôle</th>
              <th className="px-4 py-3 font-medium">Statut</th>
              <th className="px-4 py-3 font-medium">Inscrit le</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id} className="border-b border-mirax-border last:border-0 hover:bg-mirax-hover transition-colors">
                <td className="px-4 py-3">
                  <p className="text-white font-medium">{user.display_name}</p>
                  <p className="text-gray-500 text-xs">@{user.username}</p>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={user.role === 'admin' ? 'danger' : 'default'}>{user.role}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={user.is_suspended ? 'danger' : user.is_active ? 'success' : 'muted'} dot>
                    {user.is_suspended ? 'Suspendu' : user.is_active ? 'Actif' : 'Inactif'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-gray-500">{formatDate(user.created_at)}</td>
                <td className="px-4 py-3">
                  {user.role !== 'admin' && (
                    <Button
                      size="sm"
                      variant={user.is_suspended ? 'secondary' : 'danger'}
                      onClick={() => setSuspendTarget(user)}
                    >
                      {user.is_suspended
                        ? <><CheckCircle className="w-3 h-3" /> Réactiver</>
                        : <><Ban className="w-3 h-3" /> Suspendre</>
                      }
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && <p className="text-center text-gray-500 py-8">Aucun utilisateur</p>}
      </div>

      <ConfirmModal
        open={!!suspendTarget}
        onClose={() => setSuspendTarget(null)}
        onConfirm={() => suspendTarget && toggleSuspend(suspendTarget)}
        title={suspendTarget?.is_suspended ? 'Réactiver le compte' : 'Suspendre le compte'}
        message={`${suspendTarget?.is_suspended ? 'Réactiver' : 'Suspendre'} le compte de "${suspendTarget?.display_name}" ?`}
        confirmLabel={suspendTarget?.is_suspended ? 'Réactiver' : 'Suspendre'}
        variant={suspendTarget?.is_suspended ? 'primary' : 'danger'}
        loading={loading}
      />
    </div>
  )
}
