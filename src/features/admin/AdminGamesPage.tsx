import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Game } from '@/types'
import { formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/Badge'

export function AdminGamesPage() {
  const [games, setGames] = useState<Game[]>([])

  useEffect(() => {
    supabase.from('games').select('*, gamemaster:profiles(display_name)').order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setGames(data as Game[]) })
  }, [])

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-6">Toutes les parties</h1>
      <div className="bg-mirax-card border border-mirax-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-mirax-border">
            <tr className="text-left text-gray-500">
              <th className="px-4 py-3 font-medium">Nom</th>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Maître du jeu</th>
              <th className="px-4 py-3 font-medium">Statut</th>
              <th className="px-4 py-3 font-medium">Créée le</th>
            </tr>
          </thead>
          <tbody>
            {games.map(g => (
              <tr key={g.id} className="border-b border-mirax-border last:border-0 hover:bg-mirax-hover transition-colors">
                <td className="px-4 py-3 text-white font-medium">{g.name}</td>
                <td className="px-4 py-3 font-mono text-gray-400">#{g.code}</td>
                <td className="px-4 py-3 text-gray-400">{(g as any).gamemaster?.display_name ?? '—'}</td>
                <td className="px-4 py-3">
                  <Badge variant={g.status === 'active' ? 'success' : g.status === 'finished' ? 'muted' : 'default'} dot>
                    {g.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-gray-500">{formatDate(g.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {games.length === 0 && (
          <p className="text-center text-gray-500 py-8">Aucune partie</p>
        )}
      </div>
    </div>
  )
}
