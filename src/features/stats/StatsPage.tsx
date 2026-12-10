import { useEffect, useState } from 'react'
import { BarChart3, Download, Trophy, Clock, Users, Zap } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { supabase } from '@/lib/supabase'
import { GameReport } from '@/types'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { formatDate, formatDuration, formatDistance } from '@/lib/utils'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import Papa from 'papaparse'

export function StatsPage() {
  const { activeGame, players } = useGame()
  const [report, setReport] = useState<GameReport | null>(null)

  useEffect(() => {
    if (!activeGame) return
    supabase.from('game_reports').select('*').eq('game_id', activeGame.id).single()
      .then(({ data }) => { if (data) setReport(data as GameReport) })
  }, [activeGame?.id])

  function exportPDF() {
    if (!activeGame) return
    const doc = new jsPDF()
    doc.setFontSize(20)
    doc.text('MIRAX — Rapport de partie', 14, 20)
    doc.setFontSize(12)
    doc.text(`${activeGame.name} (#${activeGame.code})`, 14, 30)
    doc.text(`Date : ${formatDate(activeGame.created_at)}`, 14, 38)

    if (report) {
      doc.text(`Vainqueur : ${report.winner_team ?? '—'}`, 14, 48)
      doc.text(`Durée : ${report.duration_actual_minutes ?? '—'} minutes`, 14, 56)
    }

    autoTable(doc, {
      startY: 70,
      head: [['Joueur', 'Équipe', 'Statut']],
      body: players.map(p => [p.nickname, p.team ?? '—', p.status]),
      styles: { fillColor: [26, 26, 38] },
    })

    doc.save(`mirax-rapport-${activeGame.code}.pdf`)
  }

  function exportCSV() {
    if (!players.length) return
    const csv = Papa.unparse(players.map(p => ({
      Pseudonyme: p.nickname,
      Équipe: p.team ?? '—',
      Statut: p.status,
      Connecté: p.is_connected ? 'Oui' : 'Non',
      GPS: p.gps_sharing_active ? 'Actif' : 'Inactif',
      Rejoint: p.joined_at,
    })))
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mirax-joueurs-${activeGame?.code ?? 'export'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!activeGame) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Aucune partie active</p>
        </div>
      </div>
    )
  }

  const playing = players.filter(p => p.status === 'playing').length
  const eliminated = players.filter(p => p.status === 'eliminated').length
  const trackers = players.filter(p => p.team === 'trackers').length
  const hunted = players.filter(p => p.team === 'hunted').length
  const connected = players.filter(p => p.is_connected).length

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Statistiques</h1>
          <p className="text-sm text-gray-500 mt-1">{activeGame.name} — #{activeGame.code}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={exportCSV}>
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={exportPDF}>
            <Download className="w-4 h-4" /> PDF
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Joueurs en jeu"    value={playing}    icon={<Users className="w-5 h-5" />} variant="blue" />
        <StatCard label="Éliminés"          value={eliminated} icon={<Zap className="w-5 h-5" />} variant="tracker" />
        <StatCard label="Connectés"         value={connected}  icon={<Users className="w-5 h-5" />} variant="default" />
        <StatCard label="Traqueurs"         value={trackers}   icon={<Users className="w-5 h-5" />} variant="tracker" />
        <StatCard label="Recherchés"        value={hunted}     icon={<Users className="w-5 h-5" />} variant="hunted" />
        <StatCard label="Total joueurs"     value={players.length} icon={<Users className="w-5 h-5" />} />
      </div>

      {/* Tableau joueurs */}
      <Card title="Joueurs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-mirax-border">
                <th className="pb-2 font-medium">Pseudonyme</th>
                <th className="pb-2 font-medium">Équipe</th>
                <th className="pb-2 font-medium">Statut</th>
                <th className="pb-2 font-medium">Connexion</th>
                <th className="pb-2 font-medium">GPS</th>
              </tr>
            </thead>
            <tbody>
              {players.map(p => (
                <tr key={p.id} className="border-b border-mirax-border last:border-0">
                  <td className="py-2 text-white font-medium">{p.nickname}</td>
                  <td className="py-2">
                    <Badge variant={p.team === 'trackers' ? 'tracker' : p.team === 'hunted' ? 'hunted' : 'default'}>
                      {p.team ?? '—'}
                    </Badge>
                  </td>
                  <td className="py-2">
                    <Badge variant={p.status === 'playing' ? 'success' : p.status === 'eliminated' ? 'danger' : 'muted'} dot>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="py-2">
                    <span className={`text-xs ${p.is_connected ? 'text-green-400' : 'text-gray-500'}`}>
                      {p.is_connected ? 'Connecté' : 'Hors ligne'}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className={`text-xs ${p.gps_sharing_active ? 'text-green-400' : 'text-gray-500'}`}>
                      {p.gps_sharing_active ? 'Actif' : p.gps_consent ? 'Autorisé' : 'Désactivé'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Rapport de fin */}
      {report && (
        <Card title="Rapport de fin de partie">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="bg-mirax-surface p-3 rounded-lg">
              <p className="text-xs text-gray-500">Vainqueur</p>
              <p className="text-white font-semibold mt-1">
                {report.winner_team === 'trackers' ? '🔴 Traqueurs' :
                 report.winner_team === 'hunted' ? '🟢 Recherchés' :
                 report.winner_team === 'draw' ? '🤝 Égalité' : '—'}
              </p>
            </div>
            <div className="bg-mirax-surface p-3 rounded-lg">
              <p className="text-xs text-gray-500">Durée réelle</p>
              <p className="text-white font-semibold mt-1">
                {report.duration_actual_minutes ? formatDuration(report.duration_actual_minutes) : '—'}
              </p>
            </div>
          </div>
          {report.victory_reason && <p className="text-sm text-gray-400">{report.victory_reason}</p>}
        </Card>
      )}
    </div>
  )
}
